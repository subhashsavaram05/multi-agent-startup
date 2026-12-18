import { GoogleGenAI } from "@google/genai";
import type { ZodType } from "zod";
import { config, type AgentRouteKey } from "../config.ts";

const geminiClients = new Map<string, GoogleGenAI>();

function getGeminiClient(apiKey: string): GoogleGenAI {
  if (!apiKey) {
    throw new GeminiServiceError(
      "GEMINI_API_KEY is not configured in server environment variables. Please configure it in .env.",
      400,
      false
    );
  }
  let client = geminiClients.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    geminiClients.set(apiKey, client);
  }
  return client;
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
  let trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    const firstNewline = trimmed.indexOf("\n");
    const lastFence = trimmed.lastIndexOf("```");
    if (firstNewline !== -1 && lastFence > firstNewline) {
      trimmed = trimmed.slice(firstNewline + 1, lastFence).trim();
    }
  }
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      trimmed = trimmed.slice(firstBrace, lastBrace + 1);
    }
  }
  return trimmed;
}

function classifyProviderError(err: unknown, providerName = "Gemini"): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("api key not valid") || lower.includes("401")) {
    return new GeminiServiceError(
      `The configured ${providerName} API key is invalid or unauthorized.`,
      401,
      true
    );
  }
  if (lower.includes("permission_denied") || lower.includes("403")) {
    return new GeminiServiceError(
      `Permission denied by ${providerName} API. Verify your key permissions.`,
      403,
      true
    );
  }
  if (
    lower.includes("resource_exhausted") ||
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("too_many_requests")
  ) {
    return new GeminiServiceError(
      `${providerName} API rate limit or quota reached (429).`,
      429,
      true
    );
  }
  if (lower.includes("timeout") || lower.includes("timed out") || lower.includes("aborted")) {
    return new GeminiServiceError(
      `${providerName} API request timed out while processing the analysis.`,
      504,
      true
    );
  }
  if (
    lower.includes("503") ||
    lower.includes("502") ||
    lower.includes("500") ||
    lower.includes("fetch failed") ||
    lower.includes("high demand")
  ) {
    return new GeminiServiceError(`Transient ${providerName} API error: ${message}`, 503, true);
  }
  return new GeminiServiceError(`${providerName} API request failed: ${message}`, 500, false);
}

type ProviderTarget =
  | { provider: "gemini"; apiKey: string; label: string }
  | { provider: "nvidia"; apiKey: string; model: string; label: string };

function buildProviderRoute(routeKey?: AgentRouteKey): ProviderTarget[] {
  const g1 = config.geminiKey1
    ? { provider: "gemini" as const, apiKey: config.geminiKey1, label: "Gemini-Key-1" }
    : null;
  const g2 = config.geminiKey2
    ? { provider: "gemini" as const, apiKey: config.geminiKey2, label: "Gemini-Key-2" }
    : null;
  const g3 = config.geminiKey3
    ? { provider: "gemini" as const, apiKey: config.geminiKey3, label: "Gemini-Key-3" }
    : null;
  const nv = config.nvidiaApiKey
    ? {
        provider: "nvidia" as const,
        apiKey: config.nvidiaApiKey,
        model: config.nvidiaModel,
        label: "NVIDIA-Key-4",
      }
    : null;

  let ordered: Array<ProviderTarget | null>;
  switch (routeKey) {
    case "market_research":
      ordered = [g1, g2, g3, nv];
      break;
    case "customer_research":
      ordered = [g2, g3, g1, nv];
      break;
    case "product_operations":
      ordered = [g3, g1, g2, nv];
      break;
    case "sales_marketing":
      ordered = [nv, g1, g2, g3];
      break;
    case "financial_risk":
      ordered = [g1, nv, g2, g3];
      break;
    case "coordinator_audit":
      ordered = [g2, g3, g1, nv];
      break;
    case "coordinator_synthesis":
      ordered = [g3, g1, g2, nv];
      break;
    default:
      ordered = [g1, g2, g3, nv];
      break;
  }

  const seen = new Set<string>();
  const result: ProviderTarget[] = [];
  for (const target of ordered) {
    if (!target) continue;
    const dedupKey = `${target.provider}:${target.apiKey}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    result.push(target);
  }
  return result;
}

const rateLimitedUntilByKey = new Map<string, number>();

async function callGeminiTarget(options: {
  apiKey: string;
  model: string;
  agentLabel: string;
  systemInstruction: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  thinkingLevel?: "low" | "medium" | "high";
  attemptTimeoutMs: number;
}): Promise<string> {
  const ai = getGeminiClient(options.apiKey);
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(
        new GeminiServiceError(
          `${options.agentLabel} timed out after ${options.attemptTimeoutMs}ms`,
          504,
          true
        )
      );
    }, options.attemptTimeoutMs);
  });

  const isLiteModel = options.model.includes("flash-lite");
  const interactionPromise = ai.interactions.create({
    model: options.model,
    input: options.prompt,
    system_instruction: options.systemInstruction,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: options.jsonSchema,
    },
    ...(!isLiteModel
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
  return rawText;
}

async function callNvidiaTarget(options: {
  apiKey: string;
  model: string;
  agentLabel: string;
  systemInstruction: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  attemptTimeoutMs: number;
}): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.attemptTimeoutMs);

  try {
    const schemaInstruction = `${options.systemInstruction}

OUTPUT FORMAT REQUIREMENT:
Return ONLY a valid JSON object matching this exact JSON Schema (no markdown fences, no commentary, all required fields populated with exact types and enum values):
${JSON.stringify(options.jsonSchema)}`;

    const extraFields = options.model.startsWith("qwen/")
      ? { chat_template_kwargs: { enable_thinking: false } }
      : {};

    const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: options.model,
        ...extraFields,
        messages: [
          { role: "system", content: schemaInstruction },
          { role: "user", content: options.prompt },
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_tokens: 8192,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new GeminiServiceError(
        `NVIDIA API HTTP ${response.status}: ${errText.slice(0, 300)}`,
        response.status,
        response.status === 429 || response.status >= 500
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText || !rawText.trim()) {
      throw new GeminiServiceError(
        `${options.agentLabel} (NVIDIA) returned an empty response.`,
        502,
        true
      );
    }
    return rawText;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function generateStructuredJson<T>(options: {
  routeKey?: AgentRouteKey;
  agentLabel: string;
  systemInstruction: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: ZodType<T>;
  thinkingLevel?: "low" | "medium" | "high";
  maxRetries?: number;
  timeoutMs?: number;
}): Promise<T> {
  const targets = buildProviderRoute(options.routeKey);
  if (targets.length === 0) {
    throw new GeminiServiceError(
      "No AI API keys are configured in server environment variables. Configure GEMINI_API_KEY or NVIDIA_API_KEY in .env.",
      400,
      false
    );
  }

  const now = Date.now();
  const readyTargets = targets.filter(
    (t) => (rateLimitedUntilByKey.get(`${t.provider}:${t.apiKey}`) ?? 0) <= now
  );
  const orderedTargets =
    readyTargets.length > 0
      ? [...readyTargets, ...targets.filter((t) => !readyTargets.includes(t))]
      : targets;

  const attemptTimeoutMs = Math.max(
    10_000,
    Math.min(config.requestTimeoutMs, options.timeoutMs ?? 45_000)
  );
  let lastError: Error | null = null;
  const maxSchemaRetriesPerTarget = options.maxRetries ?? 1;

  for (const target of orderedTargets) {
    const modelsForTarget =
      target.provider === "nvidia"
        ? [target.model]
        : Array.from(new Set([config.geminiModel, "gemini-3.1-flash-lite", "gemini-2.5-flash-lite"]));

    for (const activeModel of modelsForTarget) {
      let currentPrompt = options.prompt;
      let moveToNextTarget = false;

      for (let attempt = 0; attempt <= maxSchemaRetriesPerTarget; attempt++) {
        const t0 = Date.now();
        try {
          const rawText =
            target.provider === "nvidia"
              ? await callNvidiaTarget({
                  apiKey: target.apiKey,
                  model: activeModel,
                  agentLabel: options.agentLabel,
                  systemInstruction: options.systemInstruction,
                  prompt: currentPrompt,
                  jsonSchema: options.jsonSchema,
                  attemptTimeoutMs,
                })
              : await callGeminiTarget({
                  apiKey: target.apiKey,
                  model: activeModel,
                  agentLabel: options.agentLabel,
                  systemInstruction: options.systemInstruction,
                  prompt: currentPrompt,
                  jsonSchema: options.jsonSchema,
                  thinkingLevel: options.thinkingLevel,
                  attemptTimeoutMs,
                });

          const cleaned = extractJsonText(rawText);
          let parsedJson: unknown;
          try {
            parsedJson = JSON.parse(cleaned);
          } catch (parseErr) {
            const msg = parseErr instanceof Error ? parseErr.message : "Invalid JSON syntax";
            lastError = new GeminiServiceError(
              `${options.agentLabel} (${target.label}) produced invalid JSON: ${msg}`,
              502,
              true
            );
            console.warn(
              `[AI] ${options.agentLabel} -> ${target.label} (${activeModel}) invalid JSON in ${Date.now() - t0}ms`
            );
            currentPrompt = `${options.prompt}\n\nIMPORTANT CORRECTION: Your previous response could not be parsed as valid JSON (${msg}). Return ONLY valid JSON matching the exact schema.`;
            if (attempt < maxSchemaRetriesPerTarget) {
              await sleep(500);
              continue;
            }
            break;
          }

          const validated = options.zodSchema.safeParse(parsedJson);
          if (!validated.success) {
            const issues = validated.error.issues
              .slice(0, 6)
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; ");
            lastError = new GeminiServiceError(
              `${options.agentLabel} (${target.label}) output failed schema validation: ${issues}`,
              502,
              true
            );
            console.warn(
              `[AI] ${options.agentLabel} -> ${target.label} (${activeModel}) schema mismatch: ${issues}`
            );
            currentPrompt = `${options.prompt}\n\nIMPORTANT CORRECTION: Your previous JSON response failed schema validation on these fields: ${issues}. Fix those fields and return complete, valid JSON.`;
            if (attempt < maxSchemaRetriesPerTarget) {
              await sleep(500);
              continue;
            }
            break;
          }

          console.log(
            `[AI] ${options.agentLabel} -> ${target.label} (${activeModel}) OK in ${Date.now() - t0}ms`
          );
          return validated.data;
        } catch (err) {
          const providerName = target.provider === "nvidia" ? "NVIDIA" : "Gemini";
          const classified = classifyProviderError(err, providerName);
          lastError = classified;
          console.warn(
            `[AI] ${options.agentLabel} -> ${target.label} (${activeModel}) ERR (${classified.statusCode}) in ${Date.now() - t0}ms: ${classified.message}`
          );

          if (classified.statusCode === 429) {
            rateLimitedUntilByKey.set(`${target.provider}:${target.apiKey}`, Date.now() + 60_000);
            moveToNextTarget = true;
            break;
          }

          if (classified.statusCode === 401 || classified.statusCode === 403 || !classified.retryable) {
            moveToNextTarget = true;
            break;
          }

          // For 503/504, advance to the next model on this target (or next target if none left)
          break;
        }
      }

      if (moveToNextTarget) break;
    }
  }

  throw (
    lastError ??
    new GeminiServiceError(`${options.agentLabel} failed across all configured API keys.`, 500, false)
  );
}
