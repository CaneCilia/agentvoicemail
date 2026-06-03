const { getReminders, saveReminder } = require("../firebase/firestore");
const { db } = require("../firebase/config");

async function checkReminders(client) {
  try {
    const now = new Date().toISOString();
    const snapshot = await db.collection("reminders")
      .where("status", "==", "pending")
      .where("due_date", "<=", now)
      .get();

    if (snapshot.empty) return;

    for (const doc of snapshot.docs) {
      const data = doc.data();
      const userId = data.userId;
      
      try {
        const user = await client.users.fetch(userId);
        await user.send(`🔔 **REMINDER:** ${data.task}`);
        
        // Update status to completed
        await db.collection("reminders").doc(doc.id).update({
          status: "completed",
          notifiedAt: new Date().toISOString()
        });
        
        console.log(`Notified user ${userId} for task: ${data.task}`);
      } catch (err) {
        console.error(`Failed to notify user ${userId}:`, err);
      }
    }
  } catch (error) {
    console.error("Error checking reminders:", error);
  }
}

function startReminderService(client) {
  // Check every minute
  setInterval(() => checkReminders(client), 60000);
}

module.exports = { startReminderService };
