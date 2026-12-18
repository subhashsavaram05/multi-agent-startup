import fs from "node:fs";
import path from "node:path";
import express from "express";
import { config } from "./server/config.ts";
import {
  AnalyzeStartupRequestSchema,
  RefineStartupRequestSchema,
} from "./server/schemas/startup.ts";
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
} from "./server/services/analysisService.ts";
import { generateStartupPdf } from "./server/services/pdfService.ts";

async function createServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "nextgents-backend",
      model: config.geminiModel,
      nvidiaModel: config.nvidiaApiKey ? config.nvidiaModel : null,
      geminiConfigured: config.hasAnyAiKey,
      configuredKeys: config.geminiKeys.length + (config.nvidiaApiKey ? 1 : 0),
      timestamp: new Date().toISOString(),
    });
  });

  // Startup Analysis & Agent routes
  app.get("/api/startups", (_req, res) => {
    const items = getRecentStartups();
    res.json({ startups: items });
  });

  app.post("/api/startup/analyze", (req, res) => {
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

    const created = startStartupAnalysis(parsed.data);
    res.status(202).json({
      startupId: created.id,
      status: created.status,
      coordinatorStage: created.coordinatorStage,
      coordinatorStatus: created.coordinatorStatus,
    });
  });

  app.get("/api/startup/:startupId", (req, res) => {
    const details = getStartupDetails(req.params.startupId);
    if (!details) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json(details);
  });

  app.get("/api/startup/:startupId/agents", (req, res) => {
    const agents = getStartupAgents(req.params.startupId);
    if (!agents) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json({ startupId: req.params.startupId, agents });
  });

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

  // Iterative refinement impact preview (zero-LLM, deterministic)
  app.post("/api/startup/:startupId/refine/preview", (req, res) => {
    const parsed = RefineStartupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid refinement payload.",
        issues: parsed.error.issues,
      });
      return;
    }
    const result = previewStartupRefinement(req.params.startupId, parsed.data);
    if (result.status !== 200) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  // Apply iterative refinement (regenerates only affected agents + Coordinator)
  app.post("/api/startup/:startupId/refine", (req, res) => {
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
    const result = startStartupRefinement(req.params.startupId, parsed.data);
    if (result.status !== 202) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(202).json(result.data);
  });

  // Version history endpoints
  app.get("/api/startup/:startupId/versions", (req, res) => {
    const versions = getStartupVersions(req.params.startupId);
    if (!versions) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json({ startupId: req.params.startupId, versions });
  });

  app.get("/api/startup/:startupId/versions/:versionNumber", (req, res) => {
    const parsedNum = Number(req.params.versionNumber);
    if (!Number.isInteger(parsedNum) || parsedNum < 1) {
      res.status(400).json({ error: "Version number must be a positive integer." });
      return;
    }
    const snapshot = getStartupVersion(req.params.startupId, parsedNum);
    if (!snapshot) {
      res.status(404).json({ error: "Version snapshot not found." });
      return;
    }
    res.json(snapshot);
  });

  // Markdown report retrieval & download
  app.get("/api/startup/:startupId/markdown/:reportKey", (req, res) => {
    const result = getMarkdownReport(req.params.startupId, req.params.reportKey);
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
  });

  app.delete("/api/startup/:startupId", (req, res) => {
    const deleted = removeStartup(req.params.startupId);
    if (!deleted) {
      res.status(404).json({ error: "Startup analysis not found." });
      return;
    }
    res.json({ deleted: true });
  });

  // Render complete HTML-to-PDF report via Playwright Chromium
  app.get("/api/startup/:startupId/pdf", async (req, res) => {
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
