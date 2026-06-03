const fs = require("fs");
const path = require("path");
const { DeepgramClient } = require("@deepgram/sdk");

const deepgram = new DeepgramClient(process.env.DEEPGRAM_API_KEY);

async function transcribeAudio(filePath) {
  try {
    const audioBuffer = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    let mimeType = "audio/ogg"; // Default for .ogg files

    if (ext === ".mp3") mimeType = "audio/mpeg";
    else if (ext === ".wav") mimeType = "audio/wav";
    else if (ext === ".m4a") mimeType = "audio/mp4";
    else if (ext === ".flac") mimeType = "audio/flac";

    console.log(`\n🎙️  [Deepgram] Processing ${path.basename(filePath)} (${mimeType})...`);

    // Transcribe with Deepgram Nova-2 model
    const response = await deepgram.listen.v1.media.transcribeFile(
      audioBuffer,
      {
        model: "nova-2",
        smart_format: true,
      }
    );

    // Extract transcript from response
    if (!response.results?.channels?.[0]?.alternatives?.[0]?.transcript) {
      throw new Error("No transcription returned from Deepgram");
    }

    const transcript = response.results.channels[0].alternatives[0].transcript.trim();

    if (!transcript || transcript.length === 0) {
      throw new Error("Transcription is empty");
    }

    console.log(`✅ [Deepgram] Transcription successful`);
    console.log(`📝 Text: "${transcript.substring(0, 100)}..."`);

    return transcript;
  } catch (error) {
    console.error("\n❌ [Deepgram] Transcription error:", error.message);
    throw new Error(`Deepgram transcription failed: ${error.message}`);
  }
}

module.exports = { transcribeAudio };
