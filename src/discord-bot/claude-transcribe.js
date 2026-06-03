const Anthropic = require("@anthropic-ai/sdk");
const fs = require("fs");
const path = require("path");

const client = new Anthropic({
  apiKey: process.env.Z_API_KEY,
  baseURL: "https://api.z.ai/api/anthropic",
});

async function transcribeAudioWithClaude(filePath) {
  try {
    // Read the audio file
    const audioBuffer = fs.readFileSync(filePath);
    
    // Convert to base64
    const base64Audio = audioBuffer.toString("base64");

    // Get file extension to determine media type
    const ext = path.extname(filePath).toLowerCase();
    let mediaType = "audio/ogg"; // Default for .ogg files

    if (ext === ".mp3") mediaType = "audio/mp3";
    else if (ext === ".wav") mediaType = "audio/wav";
    else if (ext === ".m4a") mediaType = "audio/m4a";
    else if (ext === ".flac") mediaType = "audio/flac";

    console.log(`[Claude Transcription] Processing ${path.basename(filePath)} (${mediaType})...`);

    // Send to Claude with vision capabilities
    const message = await client.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType,
                data: base64Audio,
              },
            },
            {
              type: "text",
              text: "Please transcribe this audio file into text. Return ONLY the transcribed text, nothing else.",
            },
          ],
        },
      ],
    });

    const transcript = message.content[0].text.trim();

    if (!transcript || transcript.trim().length === 0) {
      throw new Error("No speech detected. Please speak clearly into the microphone.");
    }

    console.log(`[Claude Transcription] ✅ Success`);
    console.log(`[Claude Transcription] Duration: ~${audioBuffer.length / 48000}s (approx)`);

    return transcript;
  } catch (error) {
    console.error("[Claude Transcription] ❌ Error:", error.message);
    throw new Error(`Transcription failed: ${error.message}`);
  }
}

module.exports = { transcribeAudioWithClaude };
