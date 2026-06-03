const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function extractReminderInfo(text) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    const prompt = `
      Extract a reminder task and a specific date/time from the following text: "${text}".
      Return ONLY a JSON object with two fields:
      - "task": The description of the task.
      - "due_date": The ISO 8601 formatted date and time.
      If no specific time is mentioned, assume it's for 9:00 AM of the mentioned day or tomorrow if no day is mentioned.
      If the text is not a reminder, return {"error": "not a reminder"}.
      Today's date is ${new Date().toISOString()}.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const jsonString = response.text().replace(/```json/g, "").replace(/```/g, "").trim();
    
    return JSON.parse(jsonString);
  } catch (error) {
    console.error("Gemini Error:", error);
    return { error: "AI processing failed" };
  }
}

module.exports = { extractReminderInfo };
