import React from "react";

function ReminderCard({ reminder }) {
  // Determine if it has a valid date string or a text date
  const isNaNDate = isNaN(Date.parse(reminder.due_date));
  const dateStr = reminder.due_date && !isNaNDate
    ? new Date(reminder.due_date).toLocaleString()
    : `${reminder.date || ""} ${reminder.time || ""}`.trim();

  // Status styling
  let statusColor = "bg-yellow-100 text-yellow-800 border-yellow-200";
  let statusLabel = "Pending";

  if (reminder.status === "completed") {
    statusColor = "bg-green-100 text-green-800 border-green-200";
    statusLabel = "Completed";
  } else if (reminder.status === "cancelled") {
    statusColor = "bg-red-100 text-red-800 border-red-200";
    statusLabel = "Cancelled";
  } else if (reminder.status === "no_schedule") {
    statusColor = "bg-gray-100 text-gray-800 border-gray-200";
    statusLabel = "No Schedule";
  }

  // Source badges
  const sourceLabel = reminder.source === "discord_bot" ? "Discord Bot" : "Web Client";
  const sourceColor = reminder.source === "discord_bot"
    ? "bg-indigo-50 text-indigo-600 border-indigo-100"
    : "bg-blue-50 text-blue-600 border-blue-100";

  return (
    <div className="border border-slate-100 rounded-2xl p-6 bg-white/80 backdrop-blur-md shadow-lg shadow-slate-100/50 hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300 flex flex-col justify-between h-full group">
      <div>
        {/* Header */}
        <div className="flex justify-between items-start gap-4 mb-4">
          <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${statusColor} transition-all duration-300`}>
            {statusLabel}
          </span>
          <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${sourceColor}`}>
            {sourceLabel}
          </span>
        </div>

        {/* Task Name */}
        <h3 className={`text-lg font-bold text-slate-800 mb-2 leading-snug group-hover:text-blue-600 transition-colors duration-300 ${reminder.status === 'no_schedule' ? 'italic text-slate-400 font-medium' : ''}`}>
          {reminder.task}
        </h3>

        {/* Due Date & Time */}
        <div className="flex items-center gap-2 mb-4 text-sm text-slate-500 bg-slate-50/50 p-2.5 rounded-xl border border-slate-50">
          <span className="text-base">📅</span>
          <span className="font-medium text-slate-600">
            {dateStr || "No time specified"}
          </span>
        </div>

        {/* From & To Badges */}
        {(reminder.from || reminder.to) && (
          <div className="flex flex-wrap gap-3 mb-4 text-xs text-slate-600 bg-slate-50/30 p-2.5 rounded-xl border border-slate-100">
            {reminder.from && (
              <div className="flex items-center gap-1">
                <span className="font-bold text-slate-400">From:</span>
                <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700 font-medium">{reminder.from}</span>
              </div>
            )}
            {reminder.to && (
              <div className="flex items-center gap-1">
                <span className="font-bold text-slate-400">To:</span>
                <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold">{reminder.to}</span>
              </div>
            )}
          </div>
        )}

        {/* Original Transcript */}
        {reminder.transcription && (
          <div className="mb-4 bg-slate-50/50 border border-slate-100 rounded-xl p-3.5 text-xs text-slate-600 italic relative">
            <span className="absolute -top-2 left-3 px-1.5 bg-white text-[10px] text-slate-400 font-bold uppercase tracking-wider border border-slate-50 rounded">
              Voice Transcript
            </span>
            <p className="mt-1 leading-relaxed">"{reminder.transcription}"</p>
          </div>
        )}

        {/* Audio URL Player */}
        {reminder.audioUrl && (
          <div className="mt-4 bg-slate-50 p-2 rounded-xl border border-slate-100">
            <audio controls className="w-full h-8">
              <source src={reminder.audioUrl} type="audio/mpeg" />
              Your browser does not support the audio element.
            </audio>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="mt-6 pt-4 border-t border-slate-50 flex justify-between items-center text-xs text-slate-400">
        <span>Set by: {reminder.username || reminder.userName || "Guest"}</span>
        <span>
          {reminder.createdAt
            ? new Date(reminder.createdAt).toLocaleDateString()
            : "Recently"}
        </span>
      </div>
    </div>
  );
}

export default ReminderCard;
