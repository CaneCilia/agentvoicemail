const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { transcribeAudio } = require("../../backend/services/whisperService");
const { extractSchedule } = require("../../backend/services/extractorService");
const { saveReminder } = require("../firebase/firestore");
const {
  saveVoiceMessage,
  getVoiceMessage,
  markVoiceMessageProcessed,
  getRecentVoiceMessages,
} = require("../firebase/voiceMessages");

const router = express.Router();

// ── Multer config ─────────────────────────────────────────────────────────────
const UPLOAD_DIR = path.join(__dirname, "../../backend/uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const unique = `audio_${Date.now()}${path.extname(file.originalname)}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: (_req, file, cb) => {
    const allowed = /ogg|mp3|wav|m4a|flac|webm|mpeg/;
    const ext = path.extname(file.originalname).toLowerCase().replace(".", "");
    if (allowed.test(ext) || allowed.test(file.mimetype)) cb(null, true);
    else cb(new Error("Unsupported audio format"));
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/voice/process
//
// Two-phase pipeline:
//   PHASE 1 — STT + Store
//     a. Receive audio file
//     b. Transcribe via Deepgram (STT + entity detection)
//     c. Persist transcript + entities in `voice_messages` Firestore collection
//
//   PHASE 2 — Fetch + Analyze
//     d. Fetch the stored voice_message from Firestore
//     e. Run schedule extractor on transcript + entities
//     f. If schedule found → save to `reminders`, link back to voice_message
//     g. Respond with formatted result
// ─────────────────────────────────────────────────────────────────────────────
router.post("/process", upload.single("audio"), async (req, res) => {
  const filePath = req.file?.path;

  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ error: "No audio file uploaded. Use field name 'audio'." });
    }

    const meta = {
      audioFilename: req.file.originalname,
      userId:   req.body?.userId   || null,
      username: req.body?.username || null,
      guildId:  req.body?.guildId  || null,
      source:   req.body?.source   || "voice_api",
    };

    console.log(`\n📥 [Voice] Received: ${req.file.originalname} (${req.file.size} bytes)`);

    // ── PHASE 1: STT via Deepgram → auto-stored in Firebase ───────────────
    console.log("\n[Step 1] Perform an STT transcription of the audio file...");
    const { transcript, entities, voiceMessageId } = await transcribeAudio(filePath, meta);
    console.log(`[Step 1] STT Transcription complete. Transcript: "${transcript}"`);
    console.log(`[Step 1] Stored raw transcript in voice_messages collection with ID: ${voiceMessageId}`);

    // ── PHASE 2a: Fetch stored message from Firestore ──────────────────────
    console.log("[Step 1] Fetching stored voice message from Firestore to analyze...");
    const stored = await getVoiceMessage(voiceMessageId);

    // ── PHASE 2b: Extract schedule from stored transcript + entities ────────
    console.log("[Step 1] Analyzing the content of the text for entities (time, date, location, etc.)...");
    const { found, eventName, date, time, from, to, result } = extractSchedule(
      stored.transcript,
      stored.entities
    );
    console.log(`[Step 1] Schedule detection result: found=${found}, eventName="${eventName}", date="${date}", time="${time}"`);

    // ── PHASE 2c: Save reminder to Firestore (always, but with different status) ──
    let reminderId = null;
    try {
      if (found) {
        console.log("[Step 1] Entities/schedule found. Extracting and storing in reminders collection as 'pending'...");
        reminderId = await saveReminder({
          task:          eventName,
          date:          date,
          time:          time,
          from:          from || meta.username || null,
          to:            to || null,
          due_date:      null,
          status:        "pending",
          transcription: stored.transcript,
          source:        meta.source,
          userId:        meta.userId,
          username:      meta.username,
          guildId:       meta.guildId,
        });
      } else {
        console.log("[Step 1] No entities found. Storing in reminders collection as 'no_schedule'...");
        reminderId = await saveReminder({
          task:          "No schedules found",
          date:          "N/A",
          time:          "N/A",
          due_date:      null,
          status:        "no_schedule",
          transcription: stored.transcript,
          source:        meta.source,
          userId:        meta.userId,
          username:      meta.username,
          guildId:       meta.guildId,
        });
      }
      console.log(`[Step 1] Successfully stored reminder in Firestore with ID: ${reminderId}`);
    } catch (saveErr) {
      console.warn(`[Step 1] ⚠️ Failed to save reminder: ${saveErr.message}`);
    }

    // ── PHASE 2d: Update voice_message with extraction result ───────────────
    await markVoiceMessageProcessed(
      voiceMessageId,
      found ? "processed" : "no_schedule",
      reminderId
    );

    console.log(`[Step 1] Updated voice message ${voiceMessageId} status to: ${found ? "processed" : "no_schedule"}`);

    // ── Respond ────────────────────────────────────────────────────────────
    return res.json({
      transcript,
      result,
      saved:          true,
      reminderId,
      voiceMessageId,
      ...(found && { eventName, time }),
    });

  } catch (err) {
    console.error("❌ [Voice] Pipeline error:", err.message);
    return res.status(500).json({ error: err.message });
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlink(filePath, (e) => {
        if (e) console.warn("⚠️  Could not delete temp file:", e.message);
      });
    }
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/voice/analyze/:voiceMessageId
//
// Re-run extraction on an already-stored voice_message (without re-uploading).
// Useful for re-processing or correcting a previously stored transcript.
// ─────────────────────────────────────────────────────────────────────────────
router.post("/analyze/:voiceMessageId", async (req, res) => {
  try {
    const { voiceMessageId } = req.params;

    const stored = await getVoiceMessage(voiceMessageId);

    const { found, eventName, date, time, from, to, result } = extractSchedule(
      stored.transcript,
      stored.entities
    );

    let reminderId = stored.reminderId || null;

    if (found && !reminderId) {
      try {
        reminderId = await saveReminder({
          task: eventName,
          date: date,
          time: time,
          from: from || stored.username || null,
          to: to || null,
          due_date: null,
          status: "pending",
          transcription: stored.transcript,
          source: stored.source || "voice_api",
          userId: stored.userId,
          username: stored.username,
          guildId: stored.guildId,
        });
      } catch (e) {
        console.warn("⚠️  Could not save reminder:", e.message);
      }
    }

    await markVoiceMessageProcessed(
      voiceMessageId,
      found ? "processed" : "no_schedule",
      reminderId
    );

    return res.json({
      transcript: stored.transcript,
      result,
      saved: !!reminderId,
      reminderId: reminderId || null,
      voiceMessageId,
      ...(found && { eventName, time }),
    });

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/voice/messages
//
// Returns recent voice_messages from Firestore (latest 20).
// ─────────────────────────────────────────────────────────────────────────────
router.get("/messages", async (_req, res) => {
  try {
    const messages = await getRecentVoiceMessages(20);
    return res.json(messages);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/voice/transcribe-only
//
// STT only — stores transcript in Firestore, skips extraction.
// ─────────────────────────────────────────────────────────────────────────────
router.post("/transcribe-only", upload.single("audio"), async (req, res) => {
  const filePath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ error: "No audio file uploaded." });
    }

    const { transcript, entities } = await transcribeAudio(filePath);

    const voiceMessageId = await saveVoiceMessage({
      transcript,
      entities,
      audioFilename: req.file.originalname,
      source: "transcribe_only",
    });

    return res.json({ transcript, entities, voiceMessageId });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlink(filePath, () => {});
    }
  }
});

module.exports = router;
