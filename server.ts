import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { config } from "./server/config.ts";
import { AnalyzeStartupRequestSchema } from "./server/schemas/startup.ts";
import {
  getRecentStartupsForUser,
  getStartupAgentsForUser,
  getStartupDetailsForUser,
  getStartupReportForUser,
  removeStartupForUser,
  startStartupAnalysis,
} from "./server/services/analysisService.ts";
import {
  AuthError,
  authenticateBearerHeader,
  checkAuthRateLimit,
  loginWithPassword,
  registerUser,
  revokeBearerHeader,
  type PublicUser,
} from "./server/services/authService.ts";

const SignupRequestSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter your full name (at least 2 characters).")
    .max(80, "Full name must be 80 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(160, "Email address is too long."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password must be 128 characters or fewer."),
  role: z.string().trim().max(60).optional().default(""),
});

const LoginRequestSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  password: z.string().min(1, "Please enter your password.").max(128),
});

interface AuthenticatedLocals {
  user: PublicUser;
}

function getAuthenticatedUser(res: Response): PublicUser {
  return (res.locals as AuthenticatedLocals).user;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = authenticateBearerHeader(req.header("authorization"));
  if (!user) {
    res.status(401).json({ error: "Please log in to access your NextGents workspace." });
    return;
  }
  (res.locals as AuthenticatedLocals).user = user;
  next();
}

function enforceAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const clientKey = `${req.ip || "unknown"}:${req.path}`;
  if (!checkAuthRateLimit(clientKey)) {
    res.status(429).json({
      error: "Too many authentication attempts. Please wait a few minutes and try again.",
    });
    return;
  }
  next();
}

async function createServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  // Public health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "nextgents-backend",
      model: config.geminiModel,
      geminiConfigured: Boolean(config.geminiApiKey),
      timestamp: new Date().toISOString(),
    });
  });

  // --- Authentication routes ---
  app.post("/api/auth/signup", enforceAuthRateLimit, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const parsed = SignupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Please check your signup details.",
      });
      return;
    }

    try {
      const result = registerUser(parsed.data);
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: "Unable to create account right now. Please try again." });
    }
  });

  app.post("/api/auth/login", enforceAuthRateLimit, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const parsed = LoginRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Please enter your email and password.",
      });
      return;
    }

    try {
      const result = loginWithPassword(parsed.data);
      res.json(result);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: "Unable to log in right now. Please try again." });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    revokeBearerHeader(req.header("authorization"));
    res.json({ ok: true });
  });

  app.get("/api/auth/me", requireAuth, (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({ user: getAuthenticatedUser(res) });
  });

  // --- Protected Startup Analysis routes (scoped per authenticated user) ---
  app.get("/api/startups", requireAuth, (_req, res) => {
    const user = getAuthenticatedUser(res);
    const items = getRecentStartupsForUser(user.id);
    res.json({ startups: items });
  });

  app.post("/api/startup/analyze", requireAuth, (req, res) => {
    if (!config.geminiApiKey) {
      res.status(400).json({
        error:
          "GEMINI_API_KEY is not configured in server environment variables. Set it in Settings > Secrets to run live multi-agent analysis.",
      });
      return;
    }

    const parsed = AnalyzeStartupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid startup idea submission.",
        issues: parsed.error.issues,
      });
      return;
    }

    const user = getAuthenticatedUser(res);
    const created = startStartupAnalysis(user.id, parsed.data);
    res.status(202).json({
      startupId: created.id,
      status: created.status,
      coordinatorStage: created.coordinatorStage,
      coordinatorStatus: created.coordinatorStatus,
    });
  });

  app.get("/api/startup/:startupId", requireAuth, (req, res) => {
    const user = getAuthenticatedUser(res);
    const details = getStartupDetailsForUser(req.params.startupId, user.id);
    if (!details) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json(details);
  });

  app.get("/api/startup/:startupId/agents", requireAuth, (req, res) => {
    const user = getAuthenticatedUser(res);
    const agents = getStartupAgentsForUser(req.params.startupId, user.id);
    if (!agents) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json({ startupId: req.params.startupId, agents });
  });

  app.get("/api/startup/:startupId/report", requireAuth, (req, res) => {
    const user = getAuthenticatedUser(res);
    const result = getStartupReportForUser(req.params.startupId, user.id);
    if (!result) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    if (!result.report) {
      res.status(202).json({
        startupId: req.params.startupId,
        status: result.startup.status,
        coordinatorStage: result.startup.coordinatorStage,
        coordinatorStatus: result.startup.coordinatorStatus,
        report: null,
      });
      return;
    }
    res.json({
      startupId: req.params.startupId,
      status: result.startup.status,
      report: result.report,
    });
  });

  app.delete("/api/startup/:startupId", requireAuth, (req, res) => {
    const user = getAuthenticatedUser(res);
    const deleted = removeStartupForUser(req.params.startupId, user.id);
    if (!deleted) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json({ deleted: true });
  });

  // Mount Vite middleware in development or serve built dist/ in production
  if (config.nodeEnv !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(config.port, "0.0.0.0", () => {
    console.log(`NextGents server listening on http://0.0.0.0:${config.port}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start NextGents server:", err);
  process.exit(1);
});
