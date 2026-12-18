import { GoogleGenAI } from "@google/genai";
import type { ZodType } from "zod";
import { config } from "../config.ts";

let clientInstance: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!config.geminiApiKey) {
    throw new GeminiServiceError(
      "GEMINI_API_KEY is not configured in server environment variables. Please configure it in Settings > Secrets.",
      400,
      false
    );
  }
  if (!clientInstance) {
    clientInstance = new GoogleGenAI({
      apiKey: config.geminiApiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return clientInstance;
}

export class GeminiServiceError extends Error {
  statusCode: number;
  retryable: boolean;

  constructor(message: string, statusCode = 500, retryable = false) {
    super(message);
    this.name = "GeminiServiceError";
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    const firstNewline = trimmed.indexOf("\n");
    const lastFence = trimmed.lastIndexOf("```");
    if (firstNewline !== -1 && lastFence > firstNewline) {
      return trimmed.slice(firstNewline + 1, lastFence).trim();
    }
  }
  return trimmed;
}

function classifyGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("api key not valid")) {
    return new GeminiServiceError(
      "The configured GEMINI_API_KEY is invalid. Please check your key in Settings > Secrets.",
      400,
      false
    );
  }
  if (lower.includes("permission_denied") || lower.includes("403")) {
    return new GeminiServiceError(
      "Permission denied by Gemini API. Verify your GEMINI_API_KEY permissions in Settings > Secrets.",
      403,
      false
    );
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("rate limit") || lower.includes("too_many_requests")) {
    const isDailyQuota =
      lower.includes("per day") ||
      lower.includes("daily") ||
      lower.includes("free tier");
    return new GeminiServiceError(
      isDailyQuota
        ? `Gemini API quota limit reached (${message}). Upgrade to a billing-enabled API key in Settings > Secrets or switch GEMINI_MODEL to increase daily quota.`
        : "Gemini API rate limit reached (429). Retrying briefly before failing.",
      429,
      !isDailyQuota
    );
  }
  if (lower.includes("timeout") || lower.includes("timed out") || lower.includes("aborted")) {
    return new GeminiServiceError(
      "Gemini API request timed out while processing the analysis.",
      504,
      true
    );
  }
  if (lower.includes("503") || lower.includes("502") || lower.includes("500") || lower.includes("fetch failed")) {
    return new GeminiServiceError(`Transient Gemini API error: ${message}`, 503, true);
  }
  return new GeminiServiceError(`Gemini API request failed: ${message}`, 500, false);
}

let fallbackToLiteUntil = 0;

export async function generateStructuredJson<T>(options: {
  agentLabel: string;
  systemInstruction: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: ZodType<T>;
  thinkingLevel?: "low" | "medium" | "high";
  maxRetries?: number;
  timeoutMs?: number;
}): Promise<T> {
  const ai = getClient();
  const maxRetries = options.maxRetries ?? 2;
  const effectiveTimeoutMs = Math.max(
    10_000,
    Math.min(config.requestTimeoutMs, options.timeoutMs ?? config.requestTimeoutMs)
  );
  let lastError: Error | null = null;
  let currentPrompt = options.prompt;
  let activeModel =
    Date.now() < fallbackToLiteUntil ? "gemini-3.5-flash-lite" : config.geminiModel;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(
            new GeminiServiceError(
              `${options.agentLabel} timed out after ${effectiveTimeoutMs}ms`,
              504,
              true
            )
          );
        }, effectiveTimeoutMs);
      });

      const interactionPromise = ai.interactions.create({
        model: activeModel,
        input: currentPrompt,
        system_instruction: options.systemInstruction,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: options.jsonSchema,
        },
        ...(activeModel !== "gemini-3.5-flash-lite"
          ? {
              generation_config: {
                thinking_level: options.thinkingLevel ?? "medium",
              },
            }
          : {}),
        stream: false,
        store: false,
      });

      const interaction = await Promise.race([interactionPromise, timeoutPromise]);
      const rawText = interaction.output_text;

      if (!rawText || !rawText.trim()) {
        throw new GeminiServiceError(`${options.agentLabel} returned an empty response.`, 502, true);
      }

      const cleaned = extractJsonText(rawText);
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(cleaned);
      } catch (parseErr) {
        const msg = parseErr instanceof Error ? parseErr.message : "Invalid JSON syntax";
        lastError = new GeminiServiceError(`${options.agentLabel} produced invalid JSON: ${msg}`, 502, true);
        currentPrompt = `${options.prompt}\n\nIMPORTANT CORRECTION: Your previous response could not be parsed as valid JSON (${msg}). Return ONLY valid JSON matching the exact schema.`;
        if (attempt < maxRetries) {
          await sleep(1000 * (attempt + 1));
          continue;
        }
        throw lastError;
      }

      const validated = options.zodSchema.safeParse(parsedJson);
      if (!validated.success) {
        const issues = validated.error.issues
          .slice(0, 6)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ");
        lastError = new GeminiServiceError(
          `${options.agentLabel} output failed schema validation: ${issues}`,
          502,
          true
        );
        currentPrompt = `${options.prompt}\n\nIMPORTANT CORRECTION: Your previous JSON response failed schema validation on these fields: ${issues}. Fix those fields and return complete, valid JSON.`;
        if (attempt < maxRetries) {
          await sleep(1000 * (attempt + 1));
          continue;
        }
        throw lastError;
      }

      return validated.data;
    } catch (err) {
      const classified = classifyGeminiError(err);
      lastError = classified;
      if (classified.statusCode === 429 && activeModel !== "gemini-3.5-flash-lite") {
        activeModel = "gemini-3.5-flash-lite";
        fallbackToLiteUntil = Date.now() + 10 * 60_000;
        continue;
      }
      if (!classified.retryable || attempt >= maxRetries) {
        throw classified;
      }
      const backoffMs = 1500 * Math.pow(2, attempt);
      await sleep(backoffMs);
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }
  }

  throw lastError ?? new GeminiServiceError(`${options.agentLabel} failed after retries.`, 500, false);
}
