const Anthropic = require("@anthropic-ai/sdk");

const client = new Anthropic({
  apiKey: process.env.Z_API_KEY,
  baseURL: "https://api.z.ai/api/anthropic",
});

async function extractReminderWithClaude(text) {
  const today = new Date();
  const message = await client.messages.create({
    model: "claude-3-5-sonnet-20241022",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `Extract reminder information from the following text. Return ONLY valid JSON with no additional text or markdown formatting.

Input text:
"${text}"

Return JSON in this exact format:
{
  "task": "the task or reminder description",
  "date": "date in YYYY-MM-DD format",
  "time": "time in HH:MM format (24-hour)",
  "due_date": "ISO 8601 formatted date and time",
  "status": "pending"
}

IMPORTANT:
- Today's date and time is ${today.toISOString()}.
- Use this today's date to calculate the relative "due_date", "date", and "time".
- If no specific time is mentioned, assume it's for 09:00 AM of the mentioned day (or tomorrow if no day is mentioned).
- Return ONLY the JSON object, no markdown code blocks, no extra text.`,
      },
    ],
  });

  try {
    const responseText = message.content[0].text.trim();
    
    // Clean up the response in case there are markdown code blocks
    const cleanedResponse = responseText
      .replace(/^```json\s*/, "")
      .replace(/^```\s*/, "")
      .replace(/\s*```$/, "");

    const parsed = JSON.parse(cleanedResponse);

    // Validate required fields
    if (!parsed.task || !parsed.date || !parsed.time || !parsed.due_date) {
      throw new Error("Missing required fields in extracted reminder");
    }

    return {
      task: parsed.task,
      date: parsed.date,
      time: parsed.time,
      due_date: parsed.due_date,
      status: parsed.status || "pending",
    };
  } catch (error) {
    console.error("Claude extraction error:", error);
    console.error("Raw response:", message.content[0].text);
    throw new Error(`Failed to parse reminder from Claude: ${error.message}`);
  }
}

module.exports = { extractReminderWithClaude };
