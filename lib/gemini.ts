import { GoogleGenAI } from "@google/genai";
import { CAPTION_PROMPT } from "@/lib/caption-prompt";
import { captionResponseSchema, type CaptionResponse } from "@/lib/schemas";

const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
] as const;

const MAX_ATTEMPTS_PER_MODEL = 2;
const BASE_RETRY_DELAY_MS = 800;

const MIME_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export function inferImageMimeType(
  imagePath: string,
  blobType?: string
): string {
  if (blobType && blobType.startsWith("image/")) {
    return blobType;
  }

  const ext = imagePath.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[ext] ?? "image/png";
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fencedMatch ? fencedMatch[1].trim() : trimmed;
}

function isRetryableGeminiError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const status = "status" in error ? error.status : undefined;
  const code = "code" in error ? error.code : undefined;

  if (status === 503 || code === 503 || status === 429 || code === 429) {
    return true;
  }

  const message =
    error instanceof Error
      ? error.message
      : "message" in error && typeof error.message === "string"
        ? error.message
        : "";

  return /\b503\b|\b429\b|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand|temporarily unavailable/i.test(
    message
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  imageBuffer: Buffer,
  mimeType: string
): Promise<string> {
  const base64Image = imageBuffer.toString("base64");
  let lastError: unknown = null;

  for (const model of GEMINI_MODELS) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                { text: CAPTION_PROMPT },
                {
                  inlineData: {
                    mimeType,
                    data: base64Image,
                  },
                },
              ],
            },
          ],
          config: {
            responseMimeType: "application/json",
          },
        });

        const rawText = response.text;
        if (!rawText) {
          throw new Error(`Gemini (${model}) returned an empty response.`);
        }

        return rawText;
      } catch (error) {
        lastError = error;

        if (!isRetryableGeminiError(error)) {
          throw error;
        }

        if (attempt < MAX_ATTEMPTS_PER_MODEL) {
          const jitter = Math.floor(Math.random() * 250);
          await sleep(BASE_RETRY_DELAY_MS * attempt + jitter);
        }
      }
    }
  }

  const message =
    lastError instanceof Error
      ? lastError.message
      : "Gemini service is temporarily unavailable.";
  throw new Error(
    `Gemini vision analysis failed after retries and model fallback: ${message}`
  );
}

export async function analyzeDesignImage(
  imageBuffer: Buffer,
  mimeType: string
): Promise<CaptionResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing environment variable: GEMINI_API_KEY");
  }

  const ai = new GoogleGenAI({ apiKey });
  const rawText = await generateWithRetryAndFallback(ai, imageBuffer, mimeType);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawText));
  } catch {
    throw new Error("Gemini returned invalid JSON.");
  }

  const validated = captionResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    const details = validated.error.issues
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Gemini response failed validation: ${details}`);
  }

  return validated.data;
}
