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

export const config = {
  port: Number(process.env.PORT || 3000),
  geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
  geminiApiKey2: (process.env.GEMINI_API_KEY_2 || "").trim(),
  geminiApiKey3: (process.env.GEMINI_API_KEY_3 || "").trim(),
  nvidiaApiKey: (process.env.NVIDIA_API_KEY || "").trim(),
  nvidiaModel: (process.env.NVIDIA_MODEL || "nvidia/nemotron-3.5-lightning-30b-a3b").trim(),
  geminiModel: resolvedModel,
  databaseUrl: (process.env.DATABASE_URL || "").trim(),
  corsOrigin: (process.env.CORS_ORIGIN || "*").trim(),
  frontendDistDir: (process.env.FRONTEND_DIST_DIR || "").trim(),
  nodeEnv: process.env.NODE_ENV || "development",
  requestTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 110_000),
  workflowTimeoutMs: Number(process.env.WORKFLOW_TIMEOUT_MS || 600_000),
} as const;
