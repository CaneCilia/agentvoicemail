const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../backend/.env") });
const { Client, GatewayIntentBits, ChannelType, Partials } = require("discord.js");
const { joinVoiceChannel, createAudioPlayer, NoSubscriberBehavior, EndBehaviorType, VoiceConnectionStatus } = require("@discordjs/voice");
const { processVoiceStream, processVoiceFile } = require("./whisper");
const { extractReminderWithClaude } = require("./claude");
const { saveReminder } = require("../firebase/firestore");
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
  const { text, audioUrl } = inputData;
  console.log(`Processing voice input: ${text}`);
  if (!text || text.trim().length < 5) return;

  try {
    const reminder = await extractReminderWithClaude(text);

    const id = await saveReminder({
      ...reminder,
      audioUrl: audioUrl || null,
      userId: userId,
      userName: message.member?.displayName || message.author.globalName || message.author.username,
      createdAt: new Date().toISOString(),
      status: "pending"
    });

    message.reply(`✅ Reminder set: **${reminder.task}** for **${new Date(reminder.due_date).toLocaleString()}**`);
  } catch (err) {
    console.error("Reminder extraction/saving failed:", err.message);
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
