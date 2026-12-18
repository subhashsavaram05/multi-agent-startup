import fs from "node:fs";
import path from "node:path";
import express from "express";
import { config } from "./server/config.ts";
import { AnalyzeStartupRequestSchema } from "./server/schemas/startup.ts";
import {
  getRecentStartups,
  getStartupAgents,
  getStartupDetails,
  getStartupReport,
  removeStartup,
  startStartupAnalysis,
} from "./server/services/analysisService.ts";

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "nextgents-backend",
      model: config.geminiModel,
      geminiConfigured: Boolean(config.geminiApiKey),
      timestamp: new Date().toISOString(),
    });
  });

  // List recent startup analyses stored in SQLite
  app.get("/api/startups", (_req, res) => {
    const items = getRecentStartups();
    res.json({ startups: items });
  });

  // Start a new multi-agent startup analysis
  app.post("/api/startup/analyze", (req, res) => {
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

    const created = startStartupAnalysis(parsed.data);
    res.status(202).json({
      startupId: created.id,
      status: created.status,
      coordinatorStage: created.coordinatorStage,
      coordinatorStatus: created.coordinatorStatus,
    });
  });

  // Full startup record + agent runs + final report if ready
  app.get("/api/startup/:startupId", (req, res) => {
    const details = getStartupDetails(req.params.startupId);
    if (!details) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json(details);
  });

  // Individual agent statuses & outputs
  app.get("/api/startup/:startupId/agents", (req, res) => {
    const agents = getStartupAgents(req.params.startupId);
    if (!agents) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json({ startupId: req.params.startupId, agents });
  });

  // Consolidated Coordinator report
  app.get("/api/startup/:startupId/report", (req, res) => {
    const result = getStartupReport(req.params.startupId);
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

  // Delete a saved analysis
  app.delete("/api/startup/:startupId", (req, res) => {
    const deleted = removeStartup(req.params.startupId);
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
