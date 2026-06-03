/**
 * extractorService.js
 *
 * Uses Deepgram entity detection results + keyword heuristics on the transcript
 * to identify scheduling-related content (reminders, meetings, appointments, events).
 *
 * No extra AI API key required — everything comes from the Deepgram response.
 */

// Keywords that signal scheduling intent
const SCHEDULE_KEYWORDS = [
  "remind",
  "reminder",
  "meeting",
  "meet",
  "appointment",
  "appoint",
  "schedule",
  "scheduled",
  "event",
  "conference",
  "call",
  "standup",
  "stand-up",
  "sync",
  "session",
  "class",
  "lecture",
  "interview",
  "review",
  "deadline",
  "due",
  "visit",
  "checkup",
  "check-up",
  "dentist",
  "doctor",
  "birthday",
  "anniversary",
  "lunch",
  "dinner",
  "breakfast",
  "party",
  "flight",
  "trip",
  "travel",
  "presentation",
  "demo",
  "webinar",
  "workshop",
  "training",
  "ceremony",
  "wedding",
];

// Deepgram entity types that carry time/date information
const TIME_ENTITY_TYPES = ["DATE", "TIME", "DATE_TIME", "DURATION"];

/**
 * Extracts scheduling information from a Deepgram transcription result.
 *
 * @param {string} transcript - Raw transcript text from Deepgram.
 * @param {Array}  entities   - Entity array from Deepgram (alternative.entities).
 * @returns {{ found: boolean, eventName: string|null, time: string|null, result: string }}
 */
function extractSchedule(transcript, entities = []) {
  const lower = transcript.toLowerCase();

  // ── Step 1: Check for scheduling intent via keyword scan ──────────────────
  const hasScheduleIntent = SCHEDULE_KEYWORDS.some((kw) =>
    lower.includes(kw)
  );

  if (!hasScheduleIntent) {
    console.log("🔍 [Extractor] No scheduling keywords found.");
    return {
      found: false,
      eventName: null,
      date: null,
      time: null,
      from: null,
      to: null,
      extractedTime: null,
      result: "No schedules found",
    };
  }

  // ── Step 2: Harvest time/date entities from Deepgram ─────────────────────
  const timeEntities = entities.filter((e) =>
    TIME_ENTITY_TYPES.includes(e.type?.toUpperCase())
  );

  console.log(
    `🔍 [Extractor] Found ${timeEntities.length} time/date entities from Deepgram`
  );

  // ── Step 3: Build the "Time" string ──────────────────────────────────────
  let extractedTime = null;

  if (timeEntities.length > 0) {
    // Combine all time/date entity values into a readable string
    extractedTime = timeEntities
      .map((e) => e.value || e.text || "")
      .filter(Boolean)
      .join(", ");
  } else {
    // Fallback: regex scan on the raw transcript for common time patterns
    extractedTime = extractTimeByRegex(transcript);
  }

  if (!extractedTime) {
    // Intent detected but no time found — still mark as not a schedulable event
    console.log(
      "🔍 [Extractor] Intent detected but no time reference found."
    );
    return {
      found: false,
      eventName: null,
      date: null,
      time: null,
      from: null,
      to: null,
      extractedTime: null,
      result: "No schedules found",
    };
  }

  // ── Step 4: Derive the event name ─────────────────────────────────────────
  const eventName = deriveEventName(transcript, lower, timeEntities);

  // Extract individual date and time components
  let dateVal = null;
  let timeVal = null;

  const dateEntity = entities.find((e) => e.type?.toUpperCase() === "DATE");
  const timeEntity = entities.find((e) => e.type?.toUpperCase() === "TIME");
  const dateTimeEntity = entities.find((e) => e.type?.toUpperCase() === "DATE_TIME");

  if (dateEntity) dateVal = dateEntity.value || dateEntity.text;
  if (timeEntity) timeVal = timeEntity.value || timeEntity.text;

  if (dateTimeEntity) {
    const val = dateTimeEntity.value || dateTimeEntity.text;
    if (!dateVal) dateVal = val;
    if (!timeVal) timeVal = val;
  }

  // Fallback to regex scans for date
  if (!dateVal) {
    const datePatterns = [
      /\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
      /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b/i,
      /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i,
      /\bnext\s+(?:week|month|monday|tuesday|wednesday|thursday|friday)\b/i,
      /\b\d{4}-\d{2}-\d{2}\b/,
      /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
    ];
    for (const pattern of datePatterns) {
      const match = transcript.match(pattern);
      if (match) {
        dateVal = match[0].trim();
        break;
      }
    }
  }

  // Fallback to regex scans for time
  if (!timeVal) {
    const timePatterns = [
      /\b\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?\b/,
      /\bat\s+\d{1,2}\s*(?:AM|PM|am|pm)\b/,
      /\b\d{1,2}\s*(?:AM|PM|am|pm)\b/,
    ];
    for (const pattern of timePatterns) {
      const match = transcript.match(pattern);
      if (match) {
        timeVal = match[0].trim();
        break;
      }
    }
  }

  // Fallback if neither date nor time is resolved
  if (!dateVal && !timeVal) {
    dateVal = extractedTime;
    timeVal = extractedTime;
  } else {
    if (!dateVal) dateVal = "Today";
    if (!timeVal) timeVal = "9:00 AM";
  }

  // Extract optional from/to entities from transcript
  let fromVal = null;
  let toVal = null;

  const toMatch = transcript.match(/(?:remind|tell|send\s+reminder\s+to|reminder\s+for)\s+([a-zA-Z0-9_@]+)(?:\s+to\b|\b)/i);
  if (toMatch) {
    const candidate = toMatch[1].trim();
    const lowerCandidate = candidate.toLowerCase();
    if (lowerCandidate !== "me" && lowerCandidate !== "us" && lowerCandidate !== "myself") {
      toVal = capitalize(candidate);
    }
  }

  const fromMatch = transcript.match(/(?:from|sent\s+by)\s+([a-zA-Z0-9_@]+)/i);
  if (fromMatch) {
    fromVal = capitalize(fromMatch[1].trim());
  }

  // ── Step 5: Format output ─────────────────────────────────────────────────
  let result = `Task Name: ${eventName}\nDate: ${dateVal}\nTime : ${timeVal}`;
  if (fromVal) {
    result += `\nFrom: ${fromVal}`;
  }
  if (toVal) {
    result += `\nTo: ${toVal}`;
  }

  console.log(`✅ [Extractor] Extracted → ${result.replace(/\n/g, " | ")}`);

  return {
    found: true,
    eventName,
    date: dateVal,
    time: timeVal,
    from: fromVal,
    to: toVal,
    extractedTime,
    result,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Regex-based fallback to extract time/date strings when Deepgram entities
 * are unavailable.
 */
function extractTimeByRegex(transcript) {
  const patterns = [
    // e.g. "3:30 PM", "09:00 AM"
    /\b\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?\b/,
    // e.g. "at 3 PM", "at 9 am"
    /\bat\s+\d{1,2}\s*(?:AM|PM|am|pm)\b/,
    // Relative days
    /\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    // e.g. "June 5", "5th June", "June 5th"
    /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b/i,
    /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i,
    // e.g. "next week", "next month"
    /\bnext\s+(?:week|month|monday|tuesday|wednesday|thursday|friday)\b/i,
    // ISO-like dates e.g. 2026-06-05
    /\b\d{4}-\d{2}-\d{2}\b/,
    // MM/DD or DD/MM
    /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
  ];

  for (const pattern of patterns) {
    const match = transcript.match(pattern);
    if (match) return match[0].trim();
  }

  return null;
}

/**
 * Attempts to derive a meaningful event name from the transcript.
 * Strategy:
 *  1. Look for "for <noun phrase>" or "about <noun phrase>" patterns.
 *  2. Look for the matched schedule keyword and take surrounding context.
 *  3. Fall back to the first matched keyword (title-cased).
 */
function deriveEventName(transcript, lower, timeEntities) {
  // Remove time entity text from consideration to avoid it bleeding into name
  let cleanedTranscript = transcript;
  for (const e of timeEntities) {
    if (e.value || e.text) {
      cleanedTranscript = cleanedTranscript.replace(e.value || e.text, "");
    }
  }

  // Pattern: "remind me (to|about) X" or "set a reminder for X"
  const forAboutMatch = cleanedTranscript.match(
    /(?:reminder\s+for|remind\s+me\s+(?:to|about)|meeting\s+(?:about|for|with)|appointment\s+(?:for|with)|event\s+(?:for|called))\s+([a-zA-Z0-9 ,'-]{2,40})/i
  );
  if (forAboutMatch) {
    return capitalize(forAboutMatch[1].trim().replace(/[.,!?]+$/, ""));
  }

  // Find the first matched schedule keyword and take a 3-word window after it
  for (const kw of SCHEDULE_KEYWORDS) {
    const idx = lower.indexOf(kw);
    if (idx !== -1) {
      const afterKw = transcript.slice(idx).split(/\s+/).slice(0, 4).join(" ");
      const cleaned = afterKw.replace(/[.,!?]+$/, "").trim();
      if (cleaned.length > 2) return capitalize(cleaned);
    }
  }

  return "Unnamed Event";
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

module.exports = { extractSchedule };
