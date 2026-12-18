import "dotenv/config";

const RETIRED_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-2.0-pro",
  "gemini-2.0-flash-thinking",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-pro",
]);

const rawEnvModel = (process.env.GEMINI_MODEL || "").trim().replace(/^models\//, "");
const resolvedModel =
  !rawEnvModel || RETIRED_MODELS.has(rawEnvModel) ? "gemini-3.5-flash-lite" : rawEnvModel;

const geminiKeyDefault = (process.env.GEMINI_API_KEY || "").trim();
const geminiKey1 = (process.env.GEMINI_API_KEY_1 || geminiKeyDefault).trim();
const geminiKey2 = (process.env.GEMINI_API_KEY_2 || geminiKeyDefault).trim();
const geminiKey3 = (process.env.GEMINI_API_KEY_3 || geminiKeyDefault).trim();
const nvidiaApiKey = (process.env.NVIDIA_API_KEY || "").trim();
const nvidiaModel = (process.env.NVIDIA_MODEL || "qwen/qwen4-35b-a3b").trim();

const uniqueGeminiKeys = Array.from(
  new Set([geminiKey1, geminiKey2, geminiKey3, geminiKeyDefault].filter(Boolean))
);

export type AgentRouteKey =
  | "market_research"
  | "customer_research"
  | "product_operations"
  | "sales_marketing"
  | "financial_risk"
  | "coordinator_audit"
  | "coordinator_synthesis";

export const config = {
  port: Number(process.env.PORT || 3000),
  geminiApiKey: uniqueGeminiKeys[0] || "",
  geminiKeys: uniqueGeminiKeys,
  geminiKey1,
  geminiKey2,
  geminiKey3,
  geminiApiKey2: geminiKey2,
  geminiApiKey3: geminiKey3,
  nvidiaApiKey,
  nvidiaModel,
  hasAnyAiKey: uniqueGeminiKeys.length > 0 || Boolean(nvidiaApiKey),
  geminiModel: resolvedModel,
  databaseUrl: (process.env.DATABASE_URL || "").trim(),
  corsOrigin: (process.env.CORS_ORIGIN || "*").trim(),
  frontendDistDir: (process.env.FRONTEND_DIST_DIR || "").trim(),
  frontendUrl: (process.env.FRONTEND_URL || "").trim(),
  nodeEnv: process.env.NODE_ENV || "development",
  requestTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 110_000),
  workflowTimeoutMs: Number(process.env.WORKFLOW_TIMEOUT_MS || 600_000),
} as const;
