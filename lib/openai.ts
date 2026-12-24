import OpenAI from "openai";

const IMAGE_MODEL = "gpt-image-1";
const IMAGE_SIZE = "1024x1024";

let openai: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!openai) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY is not set in the environment variables.");
    }
    openai = new OpenAI({
      apiKey: apiKey,
      baseURL: process.env.BASE_URL || "https://openrouter.ai/api/v1",
    });
  }
  return openai;
}


