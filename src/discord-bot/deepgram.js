const { Deepgram } = require("@deepgram/sdk");
const fs = require("fs");
const path = require("path");

const deepgram = new Deepgram({
  apiKey: process.env.DEEPGRAM_API_KEY,
});

async function transcribeAudioWithDeepgram(filePath) {
  try {
    // Read the audio file
    const audioBuffer = fs.readFileSync(filePath);

    // Get file extension to determine mime type
    const ext = path.extname(filePath).toLowerCase();
    let mimeType = "audio/ogg"; // Default for .ogg files

    if (ext === ".mp3") mimeType = "audio/mpeg";
    else if (ext === ".wav") mimeType = "audio/wav";
    else if (ext === ".m4a") mimeType = "audio/mp4";
    else if (ext === ".flac") mimeType = "audio/flac";

    console.log(`\n🎙️  [Deepgram] Processing ${path.basename(filePath)} (${mimeType})...`);

    // Transcribe with Deepgram Nova-2 model
    const response = await deepgram.listen.prerecorded.transcribeFile(
      audioBuffer,
      {
        model: "nova-2",
        language: "en",
        smart_format: true,
        sentiment: false, // Set to true for sentiment analysis
        topics: false,    // Set to true for topic extraction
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

module.exports = { transcribeAudioWithDeepgram };
