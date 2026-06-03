/**
 * voiceMessages.js
 *
 * Firestore CRUD for the `voice_messages` collection.
 *
 * Collection schema:
 * {
 *   transcript   : string   — raw STT text from Deepgram
 *   entities     : Array    — Deepgram entity objects (dates, times, etc.)
 *   audioFilename: string   — original filename
 *   status       : "pending" | "processed" | "no_schedule"
 *   createdAt    : ISO string
 *   processedAt  : ISO string | null
 *   reminderId   : string | null  — links to /reminders/{id} when a schedule is found
 *   userId       : string | null
 *   username     : string | null
 *   guildId      : string | null
 *   source       : string  — e.g. "voice_api", "discord_bot"
 * }
 */

const { db } = require("./config");

const COLLECTION = "voice_messages";

/**
 * Stores a raw STT result in Firestore before analysis.
 * Returns the new document ID.
 *
 * @param {object} data
 * @param {string} data.transcript
 * @param {Array}  data.entities
 * @param {string} data.audioFilename
 * @param {string} [data.userId]
 * @param {string} [data.username]
 * @param {string} [data.guildId]
 * @param {string} [data.source]
 * @returns {Promise<string>} docId
 */
async function saveVoiceMessage(data) {
  const doc = {
    transcript: data.transcript,
    entities: data.entities || [],
    audioFilename: data.audioFilename || null,
    status: "pending",           // awaiting extraction
    createdAt: new Date().toISOString(),
    processedAt: null,
    reminderId: null,
    userId: data.userId || null,
    username: data.username || null,
    guildId: data.guildId || null,
    source: data.source || "voice_api",
  };

  const ref = await db.collection(COLLECTION).add(doc);
  console.log(`💾 [VoiceMessages] Stored STT result: ${ref.id}`);
  return ref.id;
}

/**
 * Fetches a voice_message document by ID and returns its data.
 *
 * @param {string} messageId
 * @returns {Promise<{id: string, transcript: string, entities: Array, ...}>}
 */
async function getVoiceMessage(messageId) {
  const snap = await db.collection(COLLECTION).doc(messageId).get();

  if (!snap.exists) {
    throw new Error(`Voice message not found: ${messageId}`);
  }

  return { id: snap.id, ...snap.data() };
}

/**
 * Marks a voice_message as processed after extraction is complete.
 *
 * @param {string} messageId
 * @param {"processed"|"no_schedule"} status
 * @param {string|null} reminderId
 */
async function markVoiceMessageProcessed(messageId, status, reminderId = null) {
  await db.collection(COLLECTION).doc(messageId).update({
    status,
    reminderId,
    processedAt: new Date().toISOString(),
  });
}

/**
 * Returns recent voice_messages, newest first.
 *
 * @param {number} [limit=20]
 */
async function getRecentVoiceMessages(limit = 20) {
  const snap = await db
    .collection(COLLECTION)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();

  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

module.exports = {
  saveVoiceMessage,
  getVoiceMessage,
  markVoiceMessageProcessed,
  getRecentVoiceMessages,
};
