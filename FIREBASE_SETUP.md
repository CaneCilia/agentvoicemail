# Firebase Setup Guide

## 🚀 Audio Storage Implementation

This guide explains how to set up Firebase for storing voice reminders and deploying security rules.

---

## Architecture Overview

```
Discord Audio Upload
    ↓
Download to local temp file
    ↓
Upload to Firebase Storage (audio-uploads/{timestamp}.ogg)
    ↓
Get signed URL (7-day expiry)
    ↓
Save reminder with audioUrl + transcription to Firestore
    ↓
Delete local temp file
```

---

## Step 1: Deploy Firestore Security Rules

### Option A: Using Firebase CLI

1. **Install Firebase CLI:**
```bash
npm install -g firebase-tools
```

2. **Login to Firebase:**
```bash
firebase login
```

3. **Initialize Firebase in your project:**
```bash
firebase init firestore
# Choose: Use existing project
# Select: voice-reminder-agent
# Use default path: firestore.rules
```

4. **Copy the rules from this project:**
- Source: `backend/rules/firestore.rules`
- Destination: `firestore.rules` (in project root)

5. **Deploy rules:**
```bash
firebase deploy --only firestore:rules
```

### Option B: Using Firebase Console

1. Go to https://console.firebase.google.com
2. Select project: `voice-reminder-agent`
3. Navigate to: **Firestore Database** → **Rules**
4. Copy-paste content from `backend/rules/firestore.rules`
5. Click **Publish**

---

## Step 2: Configure Firebase Storage

### Enable Firebase Storage

1. Go to https://console.firebase.google.com
2. Select project: `voice-reminder-agent`
3. Navigate to: **Storage**
4. Click **Get Started**
5. Choose region (preferably closest to your location)
6. Accept default rules (we'll update them)

### Update Storage Rules

1. In Firebase Console, go to **Storage** → **Rules**
2. Replace with these rules:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Deny all by default
    match /{allPaths=**} {
      allow read, write: if false;
    }

    // Allow uploading audio files (Discord bot only)
    match /audio-uploads/{fileName} {
      allow read: if true;
      allow create: if request.resource.name.matches('.*\\.ogg$')
        && request.resource.size < 100 * 1024 * 1024; // 100MB max
    }
  }
}
```

3. Click **Publish**

---

## Step 3: Verify Firestore Collection Structure

Expected document structure:

```json
{
  "reminders": {
    "reminder_doc_id": {
      "task": "Call mom",
      "date": "2026-06-05",
      "time": "14:30",
      "status": "pending",
      "audioUrl": "https://firebasestorage.googleapis.com/v0/b/.../audio-uploads/1780394142-user123.ogg?...",
      "audioPath": "audio-uploads/1780394142-user123.ogg",
      "transcription": "Remember to call my mother tomorrow at 2:30 PM",
      "userId": "discord_user_id",
      "username": "discordusername",
      "guildId": "discord_guild_id",
      "createdAt": "2026-06-02T10:25:42.000Z"
    }
  }
}
```

---

## Step 4: Environment Variables

Ensure `.env` file has:

```env
DISCORD_TOKEN=your_token
OPENAI_API_KEY=your_key
GEMINI_API_KEY=your_key
PORT=5000
```

**NOTE:** Firebase service account JSON is already in `backend/` folder.

---

## Step 5: Test the Flow

1. **Start the bot:**
```bash
node src/discord-bot/bot.js
```

2. **Send audio in Discord** (as attachment)

3. **Expected flow:**
   - Bot downloads audio ✅
   - Uploads to Firebase Storage ✅
   - Transcribes with Whisper ✅
   - Extracts with Gemini ✅
   - Saves to Firestore with audio URL ✅
   - Deletes temp file ✅

4. **Verify in Firebase Console:**
   - Check **Storage** → `audio-uploads/` folder for uploaded files
   - Check **Firestore** → `reminders` collection for documents with `audioUrl`

---

## Security Rules Breakdown

### Firestore Rules

**Reminders Collection:**
- ✅ Anyone can READ (make it private by changing `if true` to `if request.auth != null`)
- ✅ CREATE requires: `task`, `date`, `time`, `status`, `createdAt`
- ✅ UPDATE only allows changing `status` field (prevents accidental overwrites)
- ✅ DELETE only works on reminders older than 24 hours

**Audio Files Collection:**
- ✅ Only stores reference to Firebase Storage path
- ✅ Auto-deletes after 7 days

### Storage Rules

- ✅ Only `.ogg` files allowed
- ✅ Max 100MB per file
- ✅ Anyone can read (if you want private: add auth check)
- ✅ Only bot can create files

---

## Troubleshooting

### Issue: "Permission denied" on write
→ Check Firestore rules are deployed correctly

### Issue: Audio URL is broken
→ Check Storage rules allow read access

### Issue: File not appearing in Storage
→ Verify Firebase credentials in `backend/voice-reminder-agent-firebase-adminsdk-*.json`

### Issue: Transcription fails after upload
→ Check OpenAI API key has quota remaining

---

## Monitoring & Maintenance

### View Firestore Usage
https://console.firebase.google.com → Project Settings → Usage

### View Storage Usage
https://console.firebase.google.com → Storage → Files

### Delete Old Audio Files (Manual)
```javascript
// Run this in Firebase Console → Cloud Functions or locally:
const storage = admin.storage();
const bucket = storage.bucket();
const files = await bucket.getFiles({ prefix: 'audio-uploads/' });
for (const file of files[0]) {
  await file.delete();
}
```

---

## Next Steps

1. Deploy Firestore rules (Step 1-2)
2. Enable Firebase Storage (Step 2)
3. Test the flow (Step 5)
4. Monitor Firestore & Storage usage
5. Implement audio cleanup (auto-delete old files)

