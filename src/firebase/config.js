const admin = require("firebase-admin");

const serviceAccount =
  require("../../backend/voice-reminder-agent-firebase-adminsdk-fbsvc-61ee903b80.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.firebasestorage.app`,
});

const db = admin.firestore();
const storage = admin.storage();

module.exports = { db, storage };