import { useEffect, useState, useRef } from "react";
import ReminderList from "./ReminderList";
import AddReminder from "./AddReminder";

function Dashboard() {
  const [reminders, setReminders] = useState([]);
  const [logs, setLogs] = useState([]);
  const logEndRef = useRef(null);

  // Helper to add log both to state and to browser console
  const addLog = (msg) => {
    const timestamp = new Date().toLocaleTimeString();
    const formattedMsg = `[${timestamp}] ${msg}`;
    setLogs((prev) => [...prev, formattedMsg]);
    console.log(formattedMsg);
  };

  const fetchReminders = () => {
    addLog("[Step 2] Fetch reminders request initiated by frontend");
    addLog("[Step 2] Fetching reminders from API endpoint: GET /api/reminders");

    fetch("http://localhost:5000/api/reminders")
      .then((res) => {
        if (!res.ok) throw new Error("API returned " + res.status);
        return res.json();
      })
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setReminders(list);
        addLog(`[Step 2] ✅ Successfully loaded ${list.length} reminders from Firestore`);
        
        // Check if there is any reminder with status 'pending'
        const pending = list.filter((r) => r.status === "pending");
        addLog(`[Step 2] Status check: Found ${pending.length} pending reminder(s)`);
        
        if (pending.length > 0) {
          pending.forEach((r, idx) => {
            addLog(`  -> [Pending #${idx + 1}] "${r.task}" (due: ${r.date || r.time || 'N/A'})`);
          });
        }
      })
      .catch((err) => {
        addLog(`[Step 2] ❌ Fetch error: ${err.message}`);
        setReminders([]);
      });
  };

  // Scroll to bottom of log widget on new logs
  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  useEffect(() => {
    addLog("[System] Voice Reminder Agent initialized.");
    fetchReminders();
  }, []);

  // Compute status statistics
  const pendingCount = reminders.filter((r) => r.status === "pending").length;
  const completedCount = reminders.filter((r) => r.status === "completed").length;
  const noScheduleCount = reminders.filter((r) => r.status === "no_schedule").length;

  return (
    <div className="min-h-screen bg-slate-50/50 py-8 px-4 sm:px-6 lg:px-8 font-sans antialiased text-slate-800">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <header className="text-center mb-10">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 mb-2 bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Voice Reminder System
          </h1>
          <p className="text-slate-500 text-sm max-w-xl mx-auto">
            Process voice instructions into structured Firestore database reminders with zero configuration.
          </p>
        </header>

        {/* Dashboard Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex flex-col">
            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Total Records</span>
            <span className="text-3xl font-extrabold text-slate-800">{reminders.length}</span>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex flex-col">
            <span className="text-yellow-500 text-xs font-bold uppercase tracking-wider mb-1">Pending Reminders</span>
            <span className="text-3xl font-extrabold text-yellow-600">{pendingCount}</span>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex flex-col">
            <span className="text-green-500 text-xs font-bold uppercase tracking-wider mb-1">Completed</span>
            <span className="text-3xl font-extrabold text-green-600">{completedCount}</span>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex flex-col">
            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">No Schedule (STT Only)</span>
            <span className="text-3xl font-extrabold text-slate-500">{noScheduleCount}</span>
          </div>
        </div>

        {/* Grid Layout: Controls & Logs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
          {/* Left panel: Add Reminder (Forms / Recording) */}
          <div className="lg:col-span-7">
            <AddReminder onReminderAdded={fetchReminders} onAddLog={addLog} />
          </div>

          {/* Right panel: Console Logs Viewer */}
          <div className="lg:col-span-5 flex flex-col h-full">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl flex flex-col h-[340px] overflow-hidden">
              {/* Terminal Header */}
              <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                <div className="flex gap-1.5">
                  <span className="h-3.5 w-3.5 rounded-full bg-red-500/80 inline-block"></span>
                  <span className="h-3.5 w-3.5 rounded-full bg-yellow-500/80 inline-block"></span>
                  <span className="h-3.5 w-3.5 rounded-full bg-green-500/80 inline-block"></span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                  Process Log Monitor
                </span>
                <button
                  onClick={() => setLogs([])}
                  className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider font-mono"
                >
                  Clear
                </button>
              </div>

              {/* Terminal Body */}
              <div className="flex-1 p-4 overflow-y-auto font-mono text-xs text-green-400 leading-relaxed bg-slate-950/40">
                {logs.length === 0 ? (
                  <p className="text-slate-600 italic">No activity logged yet.</p>
                ) : (
                  logs.map((log, idx) => (
                    <div key={idx} className="mb-1 whitespace-pre-wrap">
                      <span className="text-blue-500 font-bold">$ </span>
                      {log}
                    </div>
                  ))
                )}
                <div ref={logEndRef} />
              </div>
            </div>
          </div>
        </div>

        {/* Reminders List */}
        <section className="mb-12">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-slate-800">
              Database Records
            </h2>
            <button
              onClick={fetchReminders}
              className="px-4 py-2 bg-white border border-slate-200 text-slate-600 hover:text-slate-800 hover:border-slate-300 font-semibold text-xs rounded-xl shadow-sm hover:shadow transition-all duration-200 cursor-pointer"
            >
              🔄 Refresh List
            </button>
          </div>
          <ReminderList reminders={reminders} />
        </section>

      </div>
    </div>
  );
}

export default Dashboard;