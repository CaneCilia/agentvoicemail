import { useEffect, useState } from "react";
import ReminderList from "./ReminderList";
import AddReminder from "./AddReminder";

function Dashboard() {
  const [reminders, setReminders] = useState([]);

  const fetchReminders = () => {
    fetch("http://localhost:5000/api/reminders")
      .then((res) => {
        if (!res.ok) throw new Error("API returned " + res.status);
        return res.json();
      })
      .then((data) => {
        setReminders(Array.isArray(data) ? data : []);
      })
      .catch(err => {
        console.error("Fetch error:", err);
        setReminders([]);
      });
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-6 text-center">Voice Reminder Dashboard</h1>
      
      <AddReminder onReminderAdded={fetchReminders} />

      <h2 className="text-xl font-semibold mb-4">Current Reminders</h2>
      <ReminderList reminders={reminders} />
    </div>
  );
}

export default Dashboard;