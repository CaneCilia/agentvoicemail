const { db } = require("./config");

async function saveReminder(data) {
  // Validate required fields
  if (!data.task || !data.date || !data.time) {
    throw new Error("Missing required fields: task, date, time");
  }

  // Ensure status is valid
  if (!["pending", "completed", "cancelled", "no_schedule"].includes(data.status)) {
    data.status = "pending";
  }

  // Prepare document with timestamp
  const reminderDoc = {
    task: data.task,
    date: data.date,
    time: data.time,
    from: data.from || null,
    to: data.to || null,
    due_date: data.due_date || null,
    status: data.status || "pending",
    createdAt: new Date().toISOString(),
    
    // Audio metadata
    audioUrl: data.audioUrl || null,
    audioPath: data.audioPath || null,
    transcription: data.transcription || null,
    
    // User metadata
    userId: data.userId || null,
    username: data.username || null,
    guildId: data.guildId || null,
  };

  const docRef = await db
    .collection("reminders")
    .add(reminderDoc);

  return docRef.id;
}

async function getReminders() {
  const snapshot = await db
    .collection("reminders")
    .orderBy("createdAt", "desc")
    .get();

  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}

async function getReminderById(reminderId) {
  const doc = await db
    .collection("reminders")
    .doc(reminderId)
    .get();

  if (!doc.exists) {
    throw new Error("Reminder not found");
  }

  return {
    id: doc.id,
    ...doc.data()
  };
}

async function updateReminderStatus(reminderId, status) {
  if (!["pending", "completed", "cancelled", "no_schedule"].includes(status)) {
    throw new Error("Invalid status");
  }

  await db
    .collection("reminders")
    .doc(reminderId)
    .update({
      status,
      updatedAt: new Date().toISOString(),
    });
}

async function deleteReminder(reminderId) {
  await db
    .collection("reminders")
    .doc(reminderId)
    .delete();
}

module.exports = {
  saveReminder,
  getReminders,
  getReminderById,
  updateReminderStatus,
  deleteReminder,
};