import { GoogleGenAI } from "@google/genai";
import type { ZodType } from "zod";
import { config, type AgentRouteKey } from "../config.ts";

const clientPool = new Map<string, GoogleGenAI>();

function getAvailableGeminiKeys(): string[] {
  return [config.geminiApiKey, config.geminiApiKey2, config.geminiApiKey3].filter(Boolean);
}

function getClient(apiKey?: string): GoogleGenAI {
  const key = apiKey || config.geminiApiKey;
  if (!key) {
    throw new GeminiServiceError(
      "GEMINI_API_KEY is not configured in server environment variables. Please configure it in Settings > Secrets.",
      400,
      false
    );
  }
  let client = clientPool.get(key);
  if (!client) {
    client = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    clientPool.set(key, client);
  }
  return client;
}

type ProviderTarget =
  | { provider: "gemini"; apiKey: string; keySlot: string }
  | { provider: "nvidia"; apiKey: string; keySlot: string };

function resolveProviderTarget(agentLabel: string): ProviderTarget {
  const label = agentLabel.toLowerCase();
  const key1 = config.geminiApiKey;
  const key2 = config.geminiApiKey2 || key1;
  const key3 = config.geminiApiKey3 || key1;

  if (label.includes("market research")) {
    return { provider: "gemini", apiKey: key1, keySlot: "gemini-key-1" };
  }
  if (label.includes("sales & marketing")) {
    return { provider: "gemini", apiKey: key1, keySlot: "gemini-key-1" };
  }
  if (label.includes("customer research")) {
    return { provider: "gemini", apiKey: key2, keySlot: "gemini-key-2" };
  }
  if (label.includes("product & operations")) {
    return { provider: "gemini", apiKey: key3, keySlot: "gemini-key-3" };
  }
  if (label.includes("financial & risk")) {
    return { provider: "gemini", apiKey: key3, keySlot: "gemini-key-3" };
  }
  // Coordinator & any other labels (runs sequentially on lightest key)
  return { provider: "gemini", apiKey: key2, keySlot: "gemini-key-2" };
}

async function callNvidiaNim(options: {
  apiKey: string;
  agentLabel: string;
  systemInstruction: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
}): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);

  const schemaBlock = JSON.stringify(options.jsonSchema);
  const fullSystem = `${options.systemInstruction}\n\nOUTPUT FORMAT REQUIREMENT:\nReturn ONLY a single valid JSON object (no markdown fences, no commentary) that strictly conforms to this JSON Schema:\n${schemaBlock}`;

  try {
    const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.nvidiaModel,
        messages: [
          { role: "system", content: fullSystem },
          { role: "user", content: options.prompt },
        ],
        temperature: 0.2,
        max_tokens: 8192,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      throw new Error(`NVIDIA API ${response.status}: ${errText}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    return data.choices?.[0]?.message?.content ?? "";
  } finally {
    clearTimeout(timer);
  }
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
  routeKey?: AgentRouteKey;
  systemInstruction: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: ZodType<T>;
  thinkingLevel?: "low" | "medium" | "high";
  maxRetries?: number;
  timeoutMs?: number;
}): Promise<T> {
  let target = resolveProviderTarget(options.agentLabel);
  const triedGeminiKeys = new Set<string>(
    target.provider === "gemini" ? [target.apiKey] : []
  );
  const maxRetries = options.maxRetries ?? 2;
  const effectiveTimeoutMs = Math.max(
    10_000,
    Math.min(config.requestTimeoutMs, options.timeoutMs ?? config.requestTimeoutMs)
  );
  let lastError: Error | null = null;
  let currentPrompt = options.prompt;
  let activeModel =
    Date.now() < fallbackToLiteUntil ? "gemini-3.5-flash-lite" : config.geminiModel;

  const callStartMs = Date.now();
  console.log(`[LLM] ${options.agentLabel} -> ${target.provider} (${target.keySlot})`);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    try {
      let rawText: string | undefined;

      if (target.provider === "nvidia") {
        rawText = await callNvidiaNim({
          apiKey: target.apiKey,
          agentLabel: options.agentLabel,
          systemInstruction: options.systemInstruction,
          prompt: currentPrompt,
          jsonSchema: options.jsonSchema,
        });
      } else {
        const ai = getClient(target.apiKey);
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
        rawText = interaction.output_text;
      }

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

      const elapsedSec = ((Date.now() - callStartMs) / 1000).toFixed(1);
      console.log(
        `[LLM] ${options.agentLabel} completed in ${elapsedSec}s (${target.provider}/${target.keySlot}, attempt ${attempt + 1})`
      );
      return validated.data;
    } catch (err) {
      const classified = classifyGeminiError(err);
      lastError = classified;
      if (classified.statusCode === 429) {
        const nextGeminiKey = getAvailableGeminiKeys().find((k) => !triedGeminiKeys.has(k));
        if (nextGeminiKey) {
          triedGeminiKeys.add(nextGeminiKey);
          target = { provider: "gemini", apiKey: nextGeminiKey, keySlot: "gemini-fallback" };
          console.log(`[LLM] ${options.agentLabel} 429 -> rotating to ${target.keySlot}`);
          continue;
        }
        if (target.provider === "gemini" && config.nvidiaApiKey) {
          target = { provider: "nvidia", apiKey: config.nvidiaApiKey, keySlot: "nvidia-fallback" };
          console.log(`[LLM] ${options.agentLabel} 429 -> falling back to ${target.keySlot}`);
          continue;
        }
        if (activeModel !== "gemini-3.5-flash-lite") {
          activeModel = "gemini-3.5-flash-lite";
          fallbackToLiteUntil = Date.now() + 10 * 60_000;
          continue;
        }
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
