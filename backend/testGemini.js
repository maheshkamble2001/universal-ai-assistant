
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

if (!apiKey) {
  console.error("GEMINI_API_KEY missing in backend/.env");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey });

async function askGemini() {
  try {
    console.log("Model:", model);
    console.log("Gemini AI ला request पाठवत आहे...");

    const response = await ai.models.generateContent({
      model,
      contents: "Node.js म्हणजे काय? थोडक्यात मराठीत सांग."
    });

    console.log("\nGemini चे उत्तर:");
    console.log(response.text || "Response मध्ये text मिळाला नाही.");
  } catch (error) {
    console.error("\nGemini request failed:");
    console.error(error.message);
  }
}

askGemini();
