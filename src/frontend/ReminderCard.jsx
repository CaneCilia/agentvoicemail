function ReminderCard({ reminder }) {
  const date = new Date(reminder.due_date).toLocaleString();
  const statusColor = reminder.status === "completed" ? "text-green-500" : "text-yellow-500";

  return (
    <div className="border p-4 rounded-lg shadow-sm bg-white mb-4">
      <h3 className="text-xl font-bold">{reminder.task}</h3>
      <p className="text-gray-600">{date}</p>
      
      {reminder.audioUrl && (
        <div className="mt-3">
          <audio controls className="w-full h-8">
            <source src={reminder.audioUrl} type="audio/mpeg" />
            Your browser does not support the audio element.
          </audio>
        </div>
      )}

      <div className="mt-2">
        <span className={`font-semibold ${statusColor}`}>
          {reminder.status.toUpperCase()}
        </span>
      </div>
      <p className="text-xs text-gray-400 mt-2">Set by: {reminder.userName}</p>
    </div>
  );
}

export default ReminderCard;
