import { useState } from "react";

function AddReminder({ onReminderAdded }) {
  const [task, setTask] = useState("");
  const [dueDate, setDueDate] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!task || !dueDate) return;

    try {
      const response = await fetch("http://localhost:5000/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task,
          due_date: new Date(dueDate).toISOString(),
          userName: "Web User",
          userId: "web-client"
        }),
      });

      if (response.ok) {
        setTask("");
        setDueDate("");
        onReminderAdded();
      }
    } catch (err) {
      console.error("Failed to add reminder:", err);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mb-8 p-4 border rounded bg-gray-50">
      <h2 className="text-lg font-bold mb-4">Add New Reminder</h2>
      <div className="mb-4">
        <label className="block text-sm font-medium">Task</label>
        <input
          type="text"
          value={task}
          onChange={(e) => setTask(e.target.value)}
          className="w-full p-2 border rounded"
          placeholder="What do you need to do?"
        />
      </div>
      <div className="mb-4">
        <label className="block text-sm font-medium">Due Date & Time</label>
        <input
          type="datetime-local"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="w-full p-2 border rounded"
        />
      </div>
      <button
        type="submit"
        className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
      >
        Save Reminder
      </button>
    </form>
  );
}

export default AddReminder;
