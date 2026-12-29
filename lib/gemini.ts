import { GoogleGenAI } from "@google/genai";
import { CAPTION_PROMPT } from "@/lib/caption-prompt";
import { captionResponseSchema, type CaptionResponse } from "@/lib/schemas";

const GEMINI_MODELS = ["gemini-3.5-flash-lite"] as const;

const MAX_ATTEMPTS_PER_MODEL = 3;
const BASE_RETRY_DELAY_MS = 800;

const CAPTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["analysis", "dribbble", "pinterest", "needs_human_check"],
  properties: {
    analysis: {
      type: "object",
      additionalProperties: false,
      required: [
        "design_type",
        "primary_subject",
        "visual_style",
        "color_palette",
        "visible_ui_elements",
        "summary",
        "confidence",
      ],
      properties: {
        design_type: { type: "string" },
        primary_subject: { type: "string" },
        visual_style: { type: "string" },
        color_palette: { type: "array", items: { type: "string" } },
        visible_ui_elements: { type: "array", items: { type: "string" } },
        summary: { type: "string" },
        confidence: { type: "number", minimum: 0, maximum: 1 },
      },
    },
    dribbble: {
      type: "object",
      additionalProperties: false,
      required: ["title", "description", "tags"],
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
      },
    },
    pinterest: {
      type: "object",
      additionalProperties: false,
      required: ["title", "description", "board", "alt_text"],
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        board: { type: "string" },
        alt_text: { type: "string" },
      },
    },
    needs_human_check: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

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

function escapeRawControlCharsInStrings(jsonText: string): string {
  let result = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < jsonText.length; i++) {
    const ch = jsonText[i];

    if (escaped) {
      result += ch;
      escaped = false;
      continue;
    }

    if (ch === "\\" && inString) {
      result += ch;
      escaped = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      result += ch;
      continue;
    }

    if (inString) {
      if (ch === "\n") {
        result += "\\n";
        continue;
      }
      if (ch === "\r") {
        result += "\\r";
        continue;
      }
      if (ch === "\t") {
        result += "\\t";
        continue;
      }
    }

    result += ch;
  }

  return result;
}

function extractJsonCandidates(rawText: string): string[] {
  const candidates: string[] = [];
  const trimmed = rawText.trim();
  if (trimmed) candidates.push(trimmed);

  // Check any fenced ```json ... ``` block inside the text.
  const fencedRegex = /```(?:json)?\s*([\s\S]*?)\s*```/gi;
  let match: RegExpExecArray | null;
  while ((match = fencedRegex.exec(trimmed)) !== null) {
    if (match[1]?.trim()) candidates.push(match[1].trim());
  }

  // Extract outermost { ... } slice in case prose precedes/follows JSON.
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  return candidates;
}

function parseGeminiJson(rawText: string): unknown {
  const candidates = extractJsonCandidates(rawText);
  let lastError: unknown = null;

  for (const candidate of candidates) {
    const repairs = [
      candidate,
      candidate.replace(/,(\s*[}\]])/g, "$1"),
      escapeRawControlCharsInStrings(candidate).replace(/,(\s*[}\]])/g, "$1"),
    ];

    for (const attempt of repairs) {
      try {
        return JSON.parse(attempt);
      } catch (err) {
        lastError = err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Could not parse JSON from Gemini response.");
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

  return /\b503\b|\b429\b|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand|temporarily unavailable|invalid JSON/i.test(
    message
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateCaptionWithRetry(
  ai: GoogleGenAI,
  imageBuffer: Buffer,
  mimeType: string
): Promise<CaptionResponse> {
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
            responseJsonSchema: CAPTION_JSON_SCHEMA,
            maxOutputTokens: 2048,
          },
        });

        const rawText = response.text;
        const finishReason = response.candidates?.[0]?.finishReason;
        if (!rawText) {
          throw new Error(
            `Gemini (${model}) returned an empty response${finishReason ? ` (finishReason: ${finishReason})` : ""}.`
          );
        }

        let parsedJson: unknown;
        try {
          parsedJson = parseGeminiJson(rawText);
        } catch (parseError) {
          const reason =
            parseError instanceof Error ? parseError.message : "parse error";
          const preview = rawText.replace(/\s+/g, " ").trim().slice(0, 120);
          throw new Error(
            `Gemini returned invalid JSON (${reason}${finishReason ? `, finishReason: ${finishReason}` : ""}${preview ? `, preview: "${preview}"` : ""}).`
          );
        }

        const validated = captionResponseSchema.safeParse(parsedJson);
        if (!validated.success) {
          const details = validated.error.issues
            .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
            .join("; ");
          throw new Error(`Gemini response failed validation: ${details}`);
        }

        return validated.data;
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
  throw new Error(`Gemini vision analysis failed after retries: ${message}`);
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
  return generateCaptionWithRetry(ai, imageBuffer, mimeType);
}
