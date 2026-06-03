const fs = require("fs");
const path = require("path");
const { DeepgramClient } = require("@deepgram/sdk");
const { saveVoiceMessage } = require("../../src/firebase/voiceMessages");

const deepgram = new DeepgramClient(process.env.DEEPGRAM_API_KEY);

/**
 * Transcribes an audio file using Deepgram Nova-2 and immediately
 * stores the resulting transcript + entities in Firestore (voice_messages).
 *
 * @param {string} filePath     - Absolute path to the audio file.
 * @param {object} [meta={}]    - Optional metadata to persist alongside the transcript.
 * @param {string} [meta.audioFilename] - Original filename shown in Firebase.
 * @param {string} [meta.userId]
 * @param {string} [meta.username]
 * @param {string} [meta.guildId]
 * @param {string} [meta.source]        - e.g. "voice_api", "discord_bot"
 *
 * @returns {Promise<{
 *   transcript     : string,
 *   entities       : Array,
 *   words          : Array,
 *   voiceMessageId : string   ← Firestore doc ID of the stored STT result
 * }>}
 */
async function transcribeAudio(filePath, meta = {}) {
  // ── Step 1: Read & identify the audio file ───────────────────────────────
  const audioBuffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();

  let mimeType = "audio/ogg";
  if (ext === ".mp3")  mimeType = "audio/mpeg";
  else if (ext === ".wav")  mimeType = "audio/wav";
  else if (ext === ".m4a")  mimeType = "audio/mp4";
  else if (ext === ".flac") mimeType = "audio/flac";
  else if (ext === ".webm") mimeType = "audio/webm";

  const filename = meta.audioFilename || path.basename(filePath);
  console.log(`\n🎙️  [Deepgram] Processing "${filename}" (${mimeType})...`);

  // ── Step 2: Transcribe via Deepgram Nova-2 (STT + entity detection) ──────
  let response;
  try {
    response = await deepgram.listen.v1.media.transcribeFile(
      audioBuffer,
      {
        model: "nova-2",
        smart_format: true,
        detect_entities: true,  // Extracts DATE, TIME, LOCATION, etc.
        punctuate: true,
        utterances: false,
      }
    );
  } catch (dgErr) {
    console.error("\n❌ [Deepgram] API error:", dgErr.message);
    throw new Error(`Deepgram transcription failed: ${dgErr.message}`);
  }

  const results     = response?.result?.results || response?.results;
  const channel     = results?.channels?.[0];
  const alternative = channel?.alternatives?.[0];

  if (!alternative?.transcript) {
    throw new Error("No transcription returned from Deepgram");
  }

  const transcript = alternative.transcript.trim();
  if (!transcript || transcript.length === 0) {
    throw new Error("Transcription is empty");
  }

  const entities = alternative.entities || [];
  const words    = alternative.words    || [];

  console.log(`✅ [Deepgram] Transcription complete`);
  console.log(`📝 Text   : "${transcript.substring(0, 150)}${transcript.length > 150 ? "..." : ""}"`);
  console.log(`🔍 Entities: ${entities.length} detected`);
  if (entities.length > 0) {
    entities.forEach((e) =>
      console.log(`   → [${e.type}] "${e.value || e.text}" (confidence: ${(e.confidence * 100).toFixed(1)}%)`)
    );
  }

  // ── Step 3: Store transcript + entities in Firebase immediately ───────────
  let voiceMessageId = null;
  try {
    voiceMessageId = await saveVoiceMessage({
      transcript,
      entities,
      audioFilename: filename,
      userId:   meta.userId   || null,
      username: meta.username || null,
      guildId:  meta.guildId  || null,
      source:   meta.source   || "voice_api",
    });
    console.log(`💾 [Firebase] Transcript stored → voice_messages/${voiceMessageId}`);
  } catch (fbErr) {
    // Non-fatal: log and continue — caller still gets the transcript
    console.warn(`⚠️  [Firebase] Failed to store transcript: ${fbErr.message}`);
  }

  return { transcript, entities, words, voiceMessageId };
}

module.exports = { transcribeAudio };
