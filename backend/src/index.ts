import fs from "node:fs";
import path from "node:path";
import express from "express";
import { config } from "./config.ts";
import { initDatabase } from "./database/db.ts";
import {
  AnalyzeStartupRequestSchema,
  RefineStartupRequestSchema,
} from "./schemas/startup.ts";
import {
  getMarkdownReport,
  getRecentStartups,
  getStartupAgents,
  getStartupDetails,
  getStartupReport,
  getStartupVersion,
  getStartupVersions,
  previewStartupRefinement,
  removeStartup,
  startStartupAnalysis,
  startStartupRefinement,
} from "./services/analysisService.ts";
import { generateStartupPdf } from "./services/pdfService.ts";

async function createServer() {
  await initDatabase();
  console.log("Connected to Supabase PostgreSQL and initialized schema.");

  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  // CORS support for separately hosted frontend/backend deployments
  const allowedOrigins = config.corsOrigin
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  app.use((req, res, next) => {
    const reqOrigin = req.headers.origin;
    if (allowedOrigins.includes("*")) {
      res.setHeader("Access-Control-Allow-Origin", "*");
    } else if (reqOrigin && allowedOrigins.includes(reqOrigin)) {
      res.setHeader("Access-Control-Allow-Origin", reqOrigin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  const asyncRoute =
    (handler: (req: express.Request, res: express.Response) => Promise<void>) =>
    (req: express.Request, res: express.Response) => {
      handler(req, res).catch((err) => {
        console.error("Unhandled route error:", err);
        if (!res.headersSent) {
          const code = (err as { code?: string } | null)?.code;
          const isDbNetworkErr =
            code === "ENOTFOUND" ||
            code === "EAI_AGAIN" ||
            code === "ECONNRESET" ||
            code === "ETIMEDOUT" ||
            code === "ECONNREFUSED";
          if (isDbNetworkErr) {
            res.status(503).json({
              error:
                "Database temporarily unreachable due to a network/DNS error. Please check your connection (or use the Supabase IPv4 Session Pooler URI) and retry.",
            });
            return;
          }
          const detail = err instanceof Error ? err.message : "Internal server error.";
          res.status(500).json({ error: detail });
        }
      });
    };

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "nextgents-backend",
      database: "postgresql",
      model: config.geminiModel,
      nvidiaModel: config.nvidiaApiKey ? config.nvidiaModel : null,
      geminiConfigured: config.hasAnyAiKey,
      configuredKeys: config.geminiKeys.length + (config.nvidiaApiKey ? 1 : 0),
      timestamp: new Date().toISOString(),
    });
  });

  // Startup Analysis & Agent routes
  app.get(
    "/api/startups",
    asyncRoute(async (_req, res) => {
      const items = await getRecentStartups();
      res.json({ startups: items });
    })
  );

  app.post(
    "/api/startup/analyze",
    asyncRoute(async (req, res) => {
      if (!config.hasAnyAiKey) {
        res.status(400).json({
          error:
            "No AI API keys are configured in server environment variables. Set GEMINI_API_KEY or NVIDIA_API_KEY in .env to run live multi-agent analysis.",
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

      const created = await startStartupAnalysis(parsed.data);
      res.status(202).json({
        startupId: created.id,
        status: created.status,
        coordinatorStage: created.coordinatorStage,
        coordinatorStatus: created.coordinatorStatus,
      });
    })
  );

  app.get(
    "/api/startup/:startupId",
    asyncRoute(async (req, res) => {
      const details = await getStartupDetails(req.params.startupId);
      if (!details) {
        res.status(404).json({ error: "Startup analysis not found." });
        return;
      }
      res.json(details);
    })
  );

  app.get(
    "/api/startup/:startupId/agents",
    asyncRoute(async (req, res) => {
      const agents = await getStartupAgents(req.params.startupId);
      if (!agents) {
        res.status(404).json({ error: "Startup analysis not found." });
        return;
      }
      res.json({ startupId: req.params.startupId, agents });
    })
  );

  app.get(
    "/api/startup/:startupId/report",
    asyncRoute(async (req, res) => {
      const result = await getStartupReport(req.params.startupId);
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
    })
  );

  // Iterative refinement impact preview (zero-LLM, deterministic)
  app.post(
    "/api/startup/:startupId/refine/preview",
    asyncRoute(async (req, res) => {
      const parsed = RefineStartupRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || "Invalid refinement payload.",
          issues: parsed.error.issues,
        });
        return;
      }
      const result = await previewStartupRefinement(req.params.startupId, parsed.data);
      if (result.status !== 200) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json(result.data);
    })
  );

  // Apply iterative refinement (regenerates only affected agents + Coordinator)
  app.post(
    "/api/startup/:startupId/refine",
    asyncRoute(async (req, res) => {
      if (!config.hasAnyAiKey) {
        res.status(400).json({
          error:
            "No AI API keys are configured in server environment variables. Set GEMINI_API_KEY or NVIDIA_API_KEY in .env to run refinement.",
        });
        return;
      }
      const parsed = RefineStartupRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || "Invalid refinement payload.",
          issues: parsed.error.issues,
        });
        return;
      }
      const result = await startStartupRefinement(req.params.startupId, parsed.data);
      if (result.status !== 202) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(202).json(result.data);
    })
  );

  // Version history endpoints
  app.get(
    "/api/startup/:startupId/versions",
    asyncRoute(async (req, res) => {
      const versions = await getStartupVersions(req.params.startupId);
      if (!versions) {
        res.status(404).json({ error: "Startup analysis not found." });
        return;
      }
      res.json({ startupId: req.params.startupId, versions });
    })
  );

  app.get(
    "/api/startup/:startupId/versions/:versionNumber",
    asyncRoute(async (req, res) => {
      const parsedNum = Number(req.params.versionNumber);
      if (!Number.isInteger(parsedNum) || parsedNum < 1) {
        res.status(400).json({ error: "Version number must be a positive integer." });
        return;
      }
      const snapshot = await getStartupVersion(req.params.startupId, parsedNum);
      if (!snapshot) {
        res.status(404).json({ error: "Version snapshot not found." });
        return;
      }
      res.json(snapshot);
    })
  );

  // Markdown report retrieval & download
  app.get(
    "/api/startup/:startupId/markdown/:reportKey",
    asyncRoute(async (req, res) => {
      const result = await getMarkdownReport(req.params.startupId, req.params.reportKey);
      if (result.status !== 200) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      if (req.query.download === "1") {
        const safeName = result.data.filename.replace(/[^a-z0-9.-]/gi, "");
        res.setHeader("Content-Type", "text/markdown; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
        res.send(result.data.markdown);
        return;
      }
      res.json(result.data);
    })
  );

  app.delete(
    "/api/startup/:startupId",
    asyncRoute(async (req, res) => {
      const deleted = await removeStartup(req.params.startupId);
      if (!deleted) {
        res.status(404).json({ error: "Startup analysis not found." });
        return;
      }
      res.json({ deleted: true });
    })
  );

  // Render complete HTML-to-PDF report via Playwright Chromium
  app.get(
    "/api/startup/:startupId/pdf",
    asyncRoute(async (req, res) => {
      try {
        const { buffer, filename } = await generateStartupPdf(req.params.startupId);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.setHeader("Content-Length", String(buffer.length));
        res.send(buffer);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to generate PDF report.";
        const status = message === "Startup analysis not found." ? 404 : 500;
        console.error("[PDF Export Error]:", message);
        res.status(status).json({ error: message });
      }
    })
  );

  // Optionally serve built frontend assets in production for single-host deployments
  if (config.nodeEnv === "production") {
    const distDir = config.frontendDistDir
      ? path.resolve(config.frontendDistDir)
      : path.resolve(process.cwd(), "../frontend/dist");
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
