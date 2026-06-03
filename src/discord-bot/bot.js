const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../backend/.env") });
const { Client, GatewayIntentBits, ChannelType, Partials } = require("discord.js");
const { joinVoiceChannel, createAudioPlayer, NoSubscriberBehavior, EndBehaviorType, VoiceConnectionStatus } = require("@discordjs/voice");
const { processVoiceStream, processVoiceFile } = require("./whisper");
const { extractSchedule } = require("../../backend/services/extractorService");
const { saveReminder } = require("../firebase/firestore");
const { markVoiceMessageProcessed } = require("../firebase/voiceMessages");
const { startReminderService } = require("../functions/reminderService");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel, Partials.Message]
});

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
  startReminderService(client);
});

async function handleVoiceInput(inputData, userId, message) {
  const { text, entities, voiceMessageId, audioUrl } = inputData;
  console.log(`\n[Bot] Processing voice input: "${text}"`);
  if (!text || text.trim().length < 5) return;

  try {
    const { found, eventName, date, time, from, to, extractedTime, result } = extractSchedule(text, entities || []);
    const userName = message.member?.displayName || message.author.globalName || message.author.username;

    let reminderId = null;

    if (found) {
      const finalFrom = from || userName;
      const finalTo = to || null;

      console.log(`[Bot] Schedule detected: "${eventName}" at "${date} ${time}". Saving to Firestore as pending...`);
      reminderId = await saveReminder({
        task:          eventName,
        date:          date,
        time:          time,
        from:          finalFrom,
        to:            finalTo,
        due_date:      null,
        status:        "pending",
        transcription: text,
        audioUrl:      audioUrl || null,
        userId:        userId,
        username:      userName,
        guildId:       message.guild?.id || null,
        source:        "discord_bot"
      });

      let replyMsg = `✅ **Reminder set:**\n` +
        `Task Name: ${eventName}\n` +
        `Date: ${date}\n` +
        `Time : ${time}`;
      if (finalFrom) {
        replyMsg += `\nFrom: ${finalFrom}`;
      }
      if (finalTo) {
        replyMsg += `\nTo: ${finalTo}`;
      }
      message.reply(replyMsg);
    } else {
      console.log(`[Bot] No schedule detected. Saving to Firestore as no_schedule...`);
      reminderId = await saveReminder({
        task:          "No schedules found",
        date:          "N/A",
        time:          "N/A",
        due_date:      null,
        status:        "no_schedule",
        transcription: text,
        audioUrl:      audioUrl || null,
        userId:        userId,
        username:      userName,
        guildId:       message.guild?.id || null,
        source:        "discord_bot"
      });
      message.reply(`No schedules found`);
    }

    // Update voice message status in Firestore if voiceMessageId exists
    if (voiceMessageId) {
      await markVoiceMessageProcessed(
        voiceMessageId,
        found ? "processed" : "no_schedule",
        reminderId
      );
      console.log(`[Bot] Updated voice message ${voiceMessageId} in Firestore.`);
    }
  } catch (err) {
    console.error("[Bot] Reminder extraction/saving failed:", err.message);
    message.reply(`❌ Failed to set reminder: ${err.message}`);
  }
}

client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  console.log(`[DEBUG] Message from ${message.author.tag} in ${message.guild ? "Guild" : "DM"}`);
  console.log(`[DEBUG] Content: ${message.content || "(empty)"}`);
  console.log(`[DEBUG] Attachments: ${message.attachments.size}`);

  // Handle Native Discord Voice Messages
  const isVoiceMessage = message.flags.has(4096); // 4096 is the bitwise flag for IS_VOICE_MESSAGE
  const voiceAttachment = message.attachments.find(a => a.contentType?.includes('audio') || a.name?.endsWith('.ogg'));

  if (isVoiceMessage || voiceAttachment) {
    console.log("[DEBUG] Identified as voice message");
    const targetAttachment = voiceAttachment || message.attachments.first();
    
    try {
      await message.react('⏳');
      console.log(`[DEBUG] Processing file: ${targetAttachment.url}`);
      
      const inputData = await processVoiceFile(targetAttachment.url, message.author.id);
      console.log(`[DEBUG] Transcription successful: ${inputData.text}`);
      
      await handleVoiceInput(inputData, message.author.id, message);
      await message.react('✅');
      console.log("[DEBUG] Reminder saved successfully");
    } catch (err) {
      console.error("[ERROR] Voice processing failed:", err);
      await message.react('❌');
      message.reply("Sorry, I couldn't process that voice message. Error: " + err.message);
    }
    return;
  }

  if (message.content === "!join") {
    if (message.member.voice.channel) {
      const connection = joinVoiceChannel({
        channelId: message.member.voice.channel.id,
        guildId: message.guild.id,
        adapterCreator: message.guild.voiceAdapterCreator,
        selfDeaf: false,
      });

      message.reply("Joined your voice channel! I'm listening for live reminders.");

      connection.receiver.speaking.on("start", (userId) => {
        const audioStream = connection.receiver.subscribe(userId, {
          end: {
            behavior: EndBehaviorType.AfterSilence,
            duration: 1000,
          },
        });

        processVoiceStream(audioStream, userId)
          .then((inputData) => handleVoiceInput(inputData, userId, message))
          .catch(console.error);
      });
    } else {
      message.reply("You need to join a voice channel first!");
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
