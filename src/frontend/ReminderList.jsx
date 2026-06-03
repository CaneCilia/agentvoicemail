import ReminderCard from "./ReminderCard";

function ReminderList({ reminders }) {
  if (!Array.isArray(reminders) || reminders.length === 0) {
    return <p className="text-gray-500 italic">No reminders found.</p>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
      {reminders.map((reminder) => (
        <ReminderCard key={reminder.id} reminder={reminder} />
      ))}
    </div>
  );
}

export default ReminderList;
