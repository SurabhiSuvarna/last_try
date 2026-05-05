import Groq from "groq-sdk";
import { loadBackendEnv } from "../utils/loadBackendEnv";

loadBackendEnv();

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

function cleanModelOutput(text: string): string {
  return text
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();
}

export async function callLLM(systemPrompt: string, userPrompt: string) {
  const response = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    temperature: 0,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ],
  });

  const rawText = response.choices[0]?.message?.content ?? "";
  const cleaned = cleanModelOutput(rawText);

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("Raw LLM Output:", rawText);
    throw new Error("Invalid JSON returned from Groq");
  }
}

