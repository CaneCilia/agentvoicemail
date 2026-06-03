import { useState, useRef } from "react";

function AddReminder({ onReminderAdded, onAddLog }) {
  // Mode selection: "text" | "voice"
  const [mode, setMode] = useState("text");

  // Text reminder states
  const [task, setTask] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Voice reminder states
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // Manual Form Submission
  const handleTextSubmit = async (e) => {
    e.preventDefault();
    if (!task || !dueDate) return;

    const timestamp = new Date().toISOString();
    onAddLog(`[Step 1] Manually creating text reminder: "${task}"`);

    try {
      const response = await fetch("http://localhost:5000/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task,
          date: new Date(dueDate).toLocaleDateString(),
          time: new Date(dueDate).toLocaleTimeString(),
          due_date: new Date(dueDate).toISOString(),
          from: from || null,
          to: to || null,
          userName: from || "Web User",
          userId: "web-client",
          status: "pending",
          createdAt: timestamp
        }),
      });

      if (response.ok) {
        onAddLog(`[Step 1] ✅ Reminder created successfully in Firestore`);
        setTask("");
        setDueDate("");
        setFrom("");
        setTo("");
        onReminderAdded();
      } else {
        const errData = await response.json();
        onAddLog(`[Step 1] ❌ Failed to create reminder: ${errData.error}`);
      }
    } catch (err) {
      onAddLog(`[Step 1] ❌ API call failed: ${err.message}`);
    }
  };

  // Start Voice Recording
  const startRecording = async () => {
    audioChunksRef.current = [];
    onAddLog("[Step 1] Requesting microphone access...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      onAddLog("[Step 1] Microphone connected. Recording started.");
      
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(audioBlob);
        setAudioBlob(audioBlob);
        setAudioUrl(url);
        onAddLog(`[Step 1] Recording stopped. Audio size: ${(audioBlob.size / 1024).toFixed(1)} KB`);
        
        // Stop all audio tracks in stream
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
    } catch (err) {
      onAddLog(`[Step 1] ❌ Microphone error: ${err.message}`);
    }
  };

  // Stop Voice Recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // File selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploadedFile(file);
      setAudioBlob(null);
      setAudioUrl(null);
      onAddLog(`[Step 1] Audio file selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
    }
  };

  // Process voice/audio upload
  const handleVoiceSubmit = async () => {
    const fileToUpload = audioBlob || uploadedFile;
    if (!fileToUpload) return;

    setIsProcessing(true);
    onAddLog("[Step 1] Initiating Voice-to-Reminder pipeline...");
    onAddLog("[Step 1] Uploading audio stream to Backend...");

    const formData = new FormData();
    if (audioBlob) {
      formData.append("audio", fileToUpload, "voice_recording.webm");
    } else {
      formData.append("audio", fileToUpload);
    }
    formData.append("username", "Web Client");
    formData.append("userId", "web-client");
    formData.append("source", "voice_api");

    try {
      const response = await fetch("http://localhost:5000/api/voice/process", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Server returned code ${response.status}`);
      }

      const data = await response.json();
      onAddLog(`[Step 1] STT Transcription result: "${data.transcript}"`);
      onAddLog(`[Step 1] Schedule extraction output: \n${data.result}`);
      onAddLog(`[Step 1] Database update complete. Status: ${data.saved ? "Saved" : "Not Saved"}`);

      // Clear states
      setAudioBlob(null);
      setAudioUrl(null);
      setUploadedFile(null);
      onReminderAdded();
    } catch (err) {
      onAddLog(`[Step 1] ❌ Pipeline failure: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-white/80 border border-slate-100 rounded-2xl p-6 shadow-xl shadow-slate-100/50 mb-8 backdrop-blur-md">
      {/* Mode Toggles */}
      <div className="flex gap-2 p-1.5 bg-slate-100/80 rounded-xl mb-6 w-fit">
        <button
          onClick={() => setMode("text")}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-200 ${
            mode === "text"
              ? "bg-white text-slate-800 shadow-sm"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Text Mode
        </button>
        <button
          onClick={() => setMode("voice")}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-200 ${
            mode === "voice"
              ? "bg-white text-slate-800 shadow-sm"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Voice Mode
        </button>
      </div>

      {mode === "text" ? (
        /* MANUAL TEXT FORM */
        <form onSubmit={handleTextSubmit}>
          <h2 className="text-base font-bold text-slate-800 mb-4">Create Reminder</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Task/Event Name
              </label>
              <input
                type="text"
                value={task}
                onChange={(e) => setTask(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                placeholder="Submit budget proposal..."
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Due Date & Time
              </label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                From (Optional)
              </label>
              <input
                type="text"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                placeholder="Alice"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                To (Optional)
              </label>
              <input
                type="text"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                placeholder="Bob"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-blue-600 text-white font-semibold text-xs rounded-xl shadow-md shadow-blue-500/20 hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-200 cursor-pointer"
          >
            Save Reminder
          </button>
        </form>
      ) : (
        /* VOICE RECORD / UPLOAD */
        <div>
          <h2 className="text-base font-bold text-slate-800 mb-4">Record or Upload Voice</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* Record Box */}
            <div className="border border-dashed border-slate-200 rounded-2xl p-6 flex flex-col items-center justify-center bg-slate-50/50">
              <div className="relative mb-4">
                {isRecording && (
                  <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500"></span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isProcessing}
                  className={`h-16 w-16 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 ${
                    isRecording
                      ? "bg-red-500 hover:bg-red-600 shadow-red-500/20 scale-105"
                      : "bg-blue-600 hover:bg-blue-700 shadow-blue-600/20"
                  } disabled:opacity-50 text-white text-lg`}
                >
                  {isRecording ? "⏹️" : "🎙️"}
                </button>
              </div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                {isRecording ? "Recording Message..." : "Click to Record Voice"}
              </p>
              <p className="text-[10px] text-slate-400">
                {isRecording ? "Speak clearly into your microphone" : "Microphone input is supported"}
              </p>

              {audioUrl && (
                <div className="mt-4 w-full bg-white p-2 rounded-xl border border-slate-100 shadow-sm">
                  <audio src={audioUrl} controls className="w-full h-8" />
                </div>
              )}
            </div>

            {/* File Upload Box */}
            <div className="flex flex-col gap-4">
              <div className="border border-dashed border-slate-200 rounded-2xl p-6 flex flex-col items-center justify-center bg-slate-50/50">
                <span className="text-2xl mb-2">📁</span>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 cursor-pointer hover:text-blue-600 transition-colors">
                  Upload Audio File
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleFileChange}
                    disabled={isProcessing || isRecording}
                    className="hidden"
                  />
                </label>
                <p className="text-[10px] text-slate-400 text-center">
                  Supports MP3, WAV, OGG, M4A, FLAC, WEBM
                </p>
                {uploadedFile && (
                  <p className="mt-2 text-xs font-medium text-slate-600 bg-white border border-slate-100 px-3 py-1 rounded-full shadow-sm">
                    {uploadedFile.name}
                  </p>
                )}
              </div>

              {/* Upload & Process button */}
              <button
                type="button"
                onClick={handleVoiceSubmit}
                disabled={isProcessing || isRecording || (!audioBlob && !uploadedFile)}
                className="w-full py-3 bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-md hover:bg-slate-900 hover:shadow-lg disabled:opacity-50 disabled:hover:bg-slate-800 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <span className="animate-spin text-sm">🔄</span>
                    Processing STT & Extraction...
                  </>
                ) : (
                  <>
                    🚀 Process Voice Reminder
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AddReminder;
