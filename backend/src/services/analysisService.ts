import { randomUUID } from "node:crypto";
import {
  analyzeRefinementImpact,
  isStartupRunning,
  runCoordinatorWorkflow,
  runRefinementWorkflow,
} from "../coordinator/coordinator.ts";
import {
  createStartupRecord,
  deleteStartupById,
  ensureAgentRunRow,
  getAgentRunsByStartupId,
  getFinalReportByStartupId,
  getFinalReportMarkdownByStartupId,
  getStartupById,
  getStartupVersionSnapshot,
  listStartups,
  listStartupVersions,
  saveStartupVersion,
  updateAgentRun,
  updateStartupState,
} from "../database/db.ts";
import {
  AGENT_KEYS,
  AGENT_LABELS,
  type AgentKey,
  type AnalyzeStartupRequest,
  type CustomerResearchOutput,
  type FinancialRiskOutput,
  type MarketResearchOutput,
  type RefineStartupRequest,
} from "../schemas/startup.ts";
import {
  buildAgentMarkdownReport,
  buildCompetitorGapMarkdown,
  buildFinalCoordinatorMarkdown,
  buildIdeaValidationMarkdown,
  buildMarkdownBundle,
  buildScenarioAnalysisMarkdown,
  slugifyFilename,
} from "./reportMarkdown.ts";
import { normalizeStrategicAgentOutputs } from "./strategicFallbacks.ts";

export async function startStartupAnalysis(request: AnalyzeStartupRequest) {
  const startupId = randomUUID();
  const record = await createStartupRecord({
    id: startupId,
    idea: request.idea,
    industry: request.industry ?? "",
    targetLocation: request.targetLocation ?? "",
    budget: request.budget ?? "",
    targetCustomer: request.targetCustomer ?? "",
    pricing: request.pricing ?? "",
    businessModel: request.businessModel ?? "",
    productsAndServices: request.productsAndServices ?? "",
    selectedAgent: request.selectedAgent ?? "coordinator",
  });

  void runCoordinatorWorkflow(startupId, request);

  return record;
}

export async function getStartupDetails(startupId: string) {
  const startup = await getStartupById(startupId);
  if (!startup) return null;
  const agents = normalizeStrategicAgentOutputs(
    await getAgentRunsByStartupId(startupId),
    startup.briefJson
  );
  const report = await getFinalReportByStartupId(startupId);
  const versions = await listStartupVersions(startupId);
  return { startup, agents, report, versions };
}

export async function getStartupAgents(startupId: string) {
  const startup = await getStartupById(startupId);
  if (!startup) return null;
  return normalizeStrategicAgentOutputs(
    await getAgentRunsByStartupId(startupId),
    startup.briefJson
  );
}

export async function getStartupReport(startupId: string) {
  const startup = await getStartupById(startupId);
  if (!startup) return null;
  const report = await getFinalReportByStartupId(startupId);
  return { startup, report };
}

export async function getRecentStartups() {
  return listStartups(25);
}

export async function removeStartup(startupId: string) {
  return deleteStartupById(startupId);
}

export async function getStartupVersions(startupId: string) {
  const startup = await getStartupById(startupId);
  if (!startup) return null;
  return listStartupVersions(startupId);
}

export async function getStartupVersion(startupId: string, versionNumber: number) {
  const startup = await getStartupById(startupId);
  if (!startup) return null;
  const snapshot = await getStartupVersionSnapshot(startupId, versionNumber);
  if (!snapshot) return null;
  return {
    ...snapshot,
    agents: normalizeStrategicAgentOutputs(snapshot.agents, snapshot.startup.briefJson),
  };
}

export async function previewStartupRefinement(startupId: string, request: RefineStartupRequest) {
  const startup = await getStartupById(startupId);
  if (!startup) return { error: "Startup analysis not found.", status: 404 as const };
  const plan = analyzeRefinementImpact(startup, request);
  return {
    status: 200 as const,
    data: {
      changedFields: plan.changedFields,
      affectedAgents: plan.affectedAgents,
      preservedAgents: plan.preservedAgents,
      reasons: plan.reasons,
      hasChanges: plan.changedFields.length > 0 || plan.changeNotes.length > 0,
    },
  };
}

export async function startStartupRefinement(startupId: string, request: RefineStartupRequest) {
  const startup = await getStartupById(startupId);
  if (!startup) return { error: "Startup analysis not found.", status: 404 as const };
  if (isStartupRunning(startupId) || startup.status === "running" || startup.status === "pending") {
    return {
      error: "An analysis or refinement is already running for this startup. Please wait for it to finish.",
      status: 409 as const,
    };
  }

  const plan = analyzeRefinementImpact(startup, request);
  if (plan.changedFields.length === 0 && !plan.changeNotes) {
    return {
      error: "No changes detected. Modify at least one field or add refinement notes before regenerating.",
      status: 400 as const,
    };
  }
  if (plan.affectedAgents.length === 0) {
    return {
      error: "Select at least one agent to regenerate.",
      status: 400 as const,
    };
  }

  // Ensure the current state is captured as a version snapshot before overwriting
  const existingVersions = await listStartupVersions(startupId);
  const hasCurrentSnapshot = existingVersions.some(
    (v) => v.versionNumber === startup.currentVersion
  );
  if (!hasCurrentSnapshot) {
    const currentAgents = await getAgentRunsByStartupId(startupId);
    const currentReport = await getFinalReportByStartupId(startupId);
    await saveStartupVersion({
      startupId,
      versionNumber: startup.currentVersion,
      changeSummary: startup.currentVersion === 1 ? "Initial analysis" : `Version ${startup.currentVersion}`,
      changedFields: [],
      affectedAgents: currentAgents.filter((a) => a.outputJson !== null).map((a) => a.agentKey),
      preservedAgents: [],
      startup,
      agents: currentAgents,
      report: currentReport,
    });
  }

  const nextVersion = startup.currentVersion + 1;

  // Update startup record with new inputs and running state
  await updateStartupState(startupId, {
    idea: plan.nextValues.idea,
    industry: plan.nextValues.industry,
    targetLocation: plan.nextValues.targetLocation,
    budget: plan.nextValues.budget,
    targetCustomer: plan.nextValues.targetCustomer,
    pricing: plan.nextValues.pricing,
    businessModel: plan.nextValues.businessModel,
    productsAndServices: plan.nextValues.productsAndServices,
    currentVersion: nextVersion,
    status: "running",
    coordinatorStage: "refining",
    coordinatorStatus: `Starting Version ${nextVersion} refinement (${plan.affectedAgents.length} affected, ${plan.preservedAgents.length} preserved)`,
    errorMessage: null,
  });

  // Mark ONLY affected agents as refining; mark unaffected agents as preserved (leaving outputJson intact!)
  for (const key of plan.affectedAgents) {
    await ensureAgentRunRow(startupId, key);
    await updateAgentRun(startupId, key, { status: "refining", errorMessage: null });
  }
  for (const key of plan.preservedAgents) {
    await updateAgentRun(startupId, key, { status: "preserved" });
  }

  void runRefinementWorkflow(startupId, plan, nextVersion);

  return {
    status: 202 as const,
    data: {
      startupId,
      versionNumber: nextVersion,
      changedFields: plan.changedFields,
      affectedAgents: plan.affectedAgents,
      preservedAgents: plan.preservedAgents,
      reasons: plan.reasons,
    },
  };
}

export const ALLOWED_MARKDOWN_KEYS = new Set<string>([
  ...AGENT_KEYS,
  "competitor_gap",
  "scenario_analysis",
  "idea_validation",
  "final_report",
  "bundle",
]);

export async function getMarkdownReport(startupId: string, reportKey: string) {
  if (!ALLOWED_MARKDOWN_KEYS.has(reportKey)) {
    return { error: "Unsupported report key.", status: 400 as const };
  }
  const startup = await getStartupById(startupId);
  if (!startup) return { error: "Startup analysis not found.", status: 404 as const };

  const slug = slugifyFilename(startup.briefJson?.startupTitle || startup.idea.slice(0, 48));
  const versionSuffix = `v${startup.currentVersion}`;
  const agents = normalizeStrategicAgentOutputs(
    await getAgentRunsByStartupId(startupId),
    startup.briefJson
  );
  const report = await getFinalReportByStartupId(startupId);

  if ((AGENT_KEYS as readonly string[]).includes(reportKey)) {
    const key = reportKey as AgentKey;
    const run = agents.find((a) => a.agentKey === key);
    if (!run?.outputJson) {
      return { error: `${AGENT_LABELS[key]} report is not available.`, status: 404 as const };
    }
    const markdown = run.markdownReport || buildAgentMarkdownReport(key, run.outputJson, startup);
    return {
      status: 200 as const,
      data: {
        title: `${AGENT_LABELS[key]} Report`,
        filename: `${slug}-${slugifyFilename(key)}-${versionSuffix}.md`,
        markdown,
      },
    };
  }

  if (reportKey === "competitor_gap") {
    const market = agents.find((a) => a.agentKey === "market_research")?.outputJson as
      | MarketResearchOutput
      | undefined;
    if (!market) {
      return { error: "Market Research output is required for Competitor Gap Analysis.", status: 404 as const };
    }
    return {
      status: 200 as const,
      data: {
        title: "Competitor Gap Analysis Report",
        filename: `${slug}-competitor-gap-${versionSuffix}.md`,
        markdown: buildCompetitorGapMarkdown(market, startup),
      },
    };
  }

  if (reportKey === "scenario_analysis") {
    const finance = agents.find((a) => a.agentKey === "financial_risk")?.outputJson as
      | FinancialRiskOutput
      | undefined;
    if (!finance) {
      return { error: "Financial & Risk output is required for Scenario Analysis.", status: 404 as const };
    }
    return {
      status: 200 as const,
      data: {
        title: "Financial Scenario Analysis Report",
        filename: `${slug}-scenario-analysis-${versionSuffix}.md`,
        markdown: buildScenarioAnalysisMarkdown(finance, startup),
      },
    };
  }

  if (reportKey === "idea_validation") {
    const customer = agents.find((a) => a.agentKey === "customer_research")?.outputJson as
      | CustomerResearchOutput
      | undefined;
    if (!customer) {
      return { error: "Customer Research output is required for Idea Validation.", status: 404 as const };
    }
    return {
      status: 200 as const,
      data: {
        title: "Startup Idea Validation Report",
        filename: `${slug}-idea-validation-${versionSuffix}.md`,
        markdown: buildIdeaValidationMarkdown(customer, startup),
      },
    };
  }

  if (reportKey === "final_report") {
    if (!report) {
      return { error: "Consolidated final report is not available yet.", status: 404 as const };
    }
    const stored = await getFinalReportMarkdownByStartupId(startupId);
    const versions = await listStartupVersions(startupId);
    const markdown = stored || buildFinalCoordinatorMarkdown({ startup, report, versions });
    return {
      status: 200 as const,
      data: {
        title: "Consolidated Startup Intelligence Report",
        filename: `${slug}-final-report-${versionSuffix}.md`,
        markdown,
      },
    };
  }

  const versions = await listStartupVersions(startupId);
  return {
    status: 200 as const,
    data: {
      title: "Complete Startup Intelligence Bundle",
      filename: `${slug}-all-reports-${versionSuffix}.md`,
      markdown: buildMarkdownBundle({ startup, agents, report, versions }),
    },
  };
}
