const express = require("express");
const router = express.Router();

const {
  getReminders,
  getReminderById,
  saveReminder,
  updateReminderStatus,
  deleteReminder,
} = require("../firebase/firestore");

// GET all reminders
router.get("/", async (req, res) => {
  try {
    console.log("\n[Step 2] Fetch reminders request received from frontend");
    console.log("[Step 2] Fetching reminders from Firestore...");
    const reminders = await getReminders();
    console.log(`[Step 2] Successfully fetched ${reminders.length} reminders from Firestore`);
    
    // Check if there is any reminder with status 'pending'
    const pendingReminders = reminders.filter(r => r.status === "pending");
    console.log(`[Step 2] Checking status: Found ${pendingReminders.length} pending reminder(s)`);
    if (pendingReminders.length > 0) {
      pendingReminders.forEach((r, idx) => {
        console.log(`  -> Pending #${idx + 1}: "${r.task}" (due: ${r.date || r.time || 'N/A'})`);
      });
    } else {
      console.log("  -> No pending reminders found.");
    }
    
    res.json(reminders);
  } catch (err) {
    console.error("[Step 2] ❌ Error fetching reminders:", err.message);
    res.status(500).json({
      error: err.message,
    });
  }
});

// GET specific reminder
router.get("/:id", async (req, res) => {
  try {
    const reminder = await getReminderById(req.params.id);
    res.json(reminder);
  } catch (err) {
    res.status(404).json({
      error: err.message,
    });
  }
});

// POST create new reminder
router.post("/", async (req, res) => {
  try {
    // Validate required fields
    if (!req.body.task || !req.body.date || !req.body.time) {
      return res.status(400).json({
        error: "Missing required fields: task, date, time",
      });
    }

    const id = await saveReminder({
      ...req.body,
      createdAt: new Date().toISOString(),
      status: req.body.status || "pending"
    });

    res.status(201).json({
      id,
      message: "Reminder created successfully",
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// PATCH update reminder status
router.patch("/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({
        error: "Status is required",
      });
    }

    await updateReminderStatus(req.params.id, status);
    res.json({
      message: "Reminder status updated",
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// DELETE reminder
router.delete("/:id", async (req, res) => {
  try {
    await deleteReminder(req.params.id);
    res.json({
      message: "Reminder deleted successfully",
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

module.exports = router;