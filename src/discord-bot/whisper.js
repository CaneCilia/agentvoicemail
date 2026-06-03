const fs = require("fs");
const path = require("path");
const { transcribeAudio } = require("../../backend/services/whisperService");
const prism = require("prism-media");
const ffmpeg = require("ffmpeg-static");

const { storage } = require("../firebase/config");

async function uploadToStorage(filePath, fileName) {
  const bucket = storage.bucket();
  const destination = `reminders/${fileName}`;
  
  await bucket.upload(filePath, {
    destination: destination,
    public: true, // Make it accessible for the frontend player
    metadata: {
      contentType: fileName.endsWith('.mp3') ? 'audio/mpeg' : 'audio/ogg',
    }
  });

  // Get the public URL
  return `https://storage.googleapis.com/${bucket.name}/${destination}`;
}

async function processVoiceStream(stream, userId) {
  return new Promise((resolve, reject) => {
    const fileName = `voice-${userId}-${Date.now()}.mp3`;
    const filePath = path.join(__dirname, "../../backend/uploads", fileName);
    
    const fileStream = fs.createWriteStream(filePath);
    const ffmpegProcess = new prism.FFmpeg({
      binary: ffmpeg,
      args: [
        "-analyzeduration", "0",
        "-loglevel", "0",
        "-f", "s16le",
        "-ar", "48000",
        "-ac", "2",
        "-i", "-",
        "-codec:a", "libmp3lame",
        "-f", "mp3",
      ],
      shell: false,
    });

    stream.pipe(ffmpegProcess).pipe(fileStream);

    fileStream.on("finish", async () => {
      try {
        const meta = {
          audioFilename: fileName,
          userId: userId,
          source: "discord_bot"
        };
        const { transcript, entities, voiceMessageId } = await transcribeAudio(filePath, meta);
        const audioUrl = await uploadToStorage(filePath, fileName);
        
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        resolve({ text: transcript, entities, voiceMessageId, audioUrl });
      } catch (err) {
        reject(err);
      }
    });

    fileStream.on("error", reject);
    stream.on("error", reject);
  });
}

const axios = require("axios");

async function processVoiceFile(url, userId) {
  const fileName = `voice-msg-${userId}-${Date.now()}.ogg`;
  const filePath = path.join(__dirname, "../../backend/uploads", fileName);
  
  const response = await axios({
    method: "get",
    url: url,
    responseType: "stream",
  });

  const writer = fs.createWriteStream(filePath);
  response.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on("finish", async () => {
      try {
        const meta = {
          audioFilename: fileName,
          userId: userId,
          source: "discord_bot"
        };
        const { transcript, entities, voiceMessageId } = await transcribeAudio(filePath, meta);
        const audioUrl = await uploadToStorage(filePath, fileName);
        
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        resolve({ text: transcript, entities, voiceMessageId, audioUrl });
      } catch (err) {
        reject(err);
      }
    });
    writer.on("error", reject);
  });
}

module.exports = { processVoiceStream, processVoiceFile };
