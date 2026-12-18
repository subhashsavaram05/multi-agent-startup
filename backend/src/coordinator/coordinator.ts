import { z } from "zod";
import { runCustomerResearchAgent } from "../agents/customerResearch.ts";
import { runFinancialRiskAgent } from "../agents/financialRisk.ts";
import { runMarketResearchAgent } from "../agents/marketResearch.ts";
import { runProductOperationsAgent } from "../agents/productOperations.ts";
import { runSalesMarketingAgent } from "../agents/salesMarketing.ts";
import { config } from "../config.ts";
import {
  getAgentRunsByStartupId,
  getFinalReportByStartupId,
  getStartupById,
  listStartupVersions,
  saveFinalReport,
  saveStartupVersion,
  updateAgentRun,
  updateStartupState,
} from "../database/db.ts";
import {
  AGENT_KEYS,
  AGENT_LABELS,
  CoordinatorReportSchema,
  type AgentKey,
  type AnalyzeStartupRequest,
  type CoordinatorReport,
  type CustomerResearchOutput,
  type FieldDiff,
  type FinancialRiskOutput,
  type MarketResearchOutput,
  type ProductOperationsOutput,
  type RefineStartupRequest,
  type SalesMarketingOutput,
  type StartupBrief,
  type StartupRecord,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";
import {
  buildAgentMarkdownReport,
  buildFinalCoordinatorMarkdown,
} from "../services/reportMarkdown.ts";

const activeRuns = new Set<string>();

export function isStartupRunning(startupId: string): boolean {
  return activeRuns.has(startupId);
}

const AuditResultSchema = z.object({
  hasCriticalGapsOrContradictions: z.boolean(),
  summary: z.string(),
  refinements: z.array(
    z.object({
      agentKey: z.enum([
        "market_research",
        "customer_research",
        "product_operations",
        "sales_marketing",
        "financial_risk",
      ]),
      feedback: z.string(),
    })
  ),
});

const AUDIT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    hasCriticalGapsOrContradictions: { type: "boolean" },
    summary: { type: "string" },
    refinements: {
      type: "array",
      items: {
        type: "object",
        properties: {
          agentKey: {
            type: "string",
            enum: [
              "market_research",
              "customer_research",
              "product_operations",
              "sales_marketing",
              "financial_risk",
            ],
          },
          feedback: { type: "string" },
        },
        required: ["agentKey", "feedback"],
      },
    },
  },
  required: ["hasCriticalGapsOrContradictions", "summary", "refinements"],
};

const VALIDATION_CRITERION_SCHEMA = {
  type: "object",
  properties: {
    score: { type: "number" },
    weightPct: { type: "number" },
    explanation: { type: "string" },
  },
  required: ["score", "weightPct", "explanation"],
};

const COORDINATOR_REPORT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
    startupIdeaOverview: { type: "string" },
    problemAndProposedSolution: { type: "string" },
    marketResearch: { type: "string" },
    tamSamSom: {
      type: "object",
      properties: {
        narrative: { type: "string" },
        tamUsdMillions: { type: "number" },
        samUsdMillions: { type: "number" },
        somUsdMillions: { type: "number" },
        confidenceNote: { type: "string" },
      },
      required: ["narrative", "tamUsdMillions", "samUsdMillions", "somUsdMillions", "confidenceNote"],
    },
    competitorAnalysis: { type: "string" },
    customerPersonas: { type: "string" },
    customerPainPoints: { type: "string" },
    productAndMvpBlueprint: { type: "string" },
    prototypeConcept: { type: "string" },
    technologyAndOperationsPlan: { type: "string" },
    salesAndMarketingStrategy: { type: "string" },
    revenueModel: { type: "string" },
    financialAnalysis: { type: "string" },
    breakEvenAnalysis: { type: "string" },
    swotAnalysis: {
      type: "object",
      properties: {
        strengths: { type: "array", items: { type: "string" } },
        weaknesses: { type: "array", items: { type: "string" } },
        opportunities: { type: "array", items: { type: "string" } },
        threats: { type: "array", items: { type: "string" } },
      },
      required: ["strengths", "weaknesses", "opportunities", "threats"],
    },
    riskAssessment: {
      type: "object",
      properties: {
        overallRiskLevel: { type: "string", enum: ["Low", "Moderate", "Elevated", "High"] },
        summary: { type: "string" },
        topRisks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              category: { type: "string" },
              likelihood: { type: "number" },
              impact: { type: "number" },
              mitigation: { type: "string" },
            },
            required: ["title", "category", "likelihood", "impact", "mitigation"],
          },
        },
      },
      required: ["overallRiskLevel", "summary", "topRisks"],
    },
    growthOpportunities: { type: "array", items: { type: "string" } },
    startupValidationScore: {
      type: "object",
      properties: {
        overallScore: { type: "number" },
        verdictLabel: { type: "string" },
        disclaimer: { type: "string" },
        criteria: {
          type: "object",
          properties: {
            marketOpportunity: VALIDATION_CRITERION_SCHEMA,
            customerProblemStrength: VALIDATION_CRITERION_SCHEMA,
            productFeasibility: VALIDATION_CRITERION_SCHEMA,
            competitiveDifferentiation: VALIDATION_CRITERION_SCHEMA,
            revenuePotential: VALIDATION_CRITERION_SCHEMA,
            financialViability: VALIDATION_CRITERION_SCHEMA,
            executionDifficulty: VALIDATION_CRITERION_SCHEMA,
          },
          required: [
            "marketOpportunity",
            "customerProblemStrength",
            "productFeasibility",
            "competitiveDifferentiation",
            "revenuePotential",
            "financialViability",
            "executionDifficulty",
          ],
        },
      },
      required: ["overallScore", "verdictLabel", "disclaimer", "criteria"],
    },
    finalCoordinatorRecommendations: {
      type: "object",
      properties: {
        synthesisNarrative: { type: "string" },
        prioritizedActions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              priority: { type: "integer" },
              action: { type: "string" },
              rationale: { type: "string" },
              ownerFocus: { type: "string" },
            },
            required: ["priority", "action", "rationale", "ownerFocus"],
          },
        },
        thirtyDayChecklist: { type: "array", items: { type: "string" } },
      },
      required: ["synthesisNarrative", "prioritizedActions", "thirtyDayChecklist"],
    },
    executionRoadmap: {
      type: "array",
      items: {
        type: "object",
        properties: {
          stepNumber: { type: "integer" },
          phaseTitle: { type: "string" },
          timeframe: { type: "string" },
          objectives: { type: "array", items: { type: "string" } },
          validationGate: { type: "string" },
        },
        required: ["stepNumber", "phaseTitle", "timeframe", "objectives", "validationGate"],
      },
    },
    contradictionsAndGapsResolved: { type: "array", items: { type: "string" } },
    keyOpportunities: { type: "array", items: { type: "string" } },
    limitationsNotice: { type: "string" },
    competitorGapSummary: { type: "string" },
    scenarioAnalysisSummary: { type: "string" },
    ideaValidationSummary: { type: "string" },
    preservedAgentHighlights: {
      type: "array",
      items: {
        type: "object",
        properties: {
          agentName: { type: "string" },
          keyTakeaway: { type: "string" },
        },
        required: ["agentName", "keyTakeaway"],
      },
    },
    missingInformationAndEvidenceGaps: { type: "array", items: { type: "string" } },
  },
  required: [
    "executiveSummary",
    "startupIdeaOverview",
    "problemAndProposedSolution",
    "marketResearch",
    "tamSamSom",
    "competitorAnalysis",
    "customerPersonas",
    "customerPainPoints",
    "productAndMvpBlueprint",
    "prototypeConcept",
    "technologyAndOperationsPlan",
    "salesAndMarketingStrategy",
    "revenueModel",
    "financialAnalysis",
    "breakEvenAnalysis",
    "swotAnalysis",
    "riskAssessment",
    "growthOpportunities",
    "startupValidationScore",
    "finalCoordinatorRecommendations",
    "executionRoadmap",
    "contradictionsAndGapsResolved",
    "keyOpportunities",
    "limitationsNotice",
    "competitorGapSummary",
    "scenarioAnalysisSummary",
    "ideaValidationSummary",
    "preservedAgentHighlights",
    "missingInformationAndEvidenceGaps",
  ],
};

interface AgentResultsBag {
  market_research?: MarketResearchOutput;
  customer_research?: CustomerResearchOutput;
  product_operations?: ProductOperationsOutput;
  sales_marketing?: SalesMarketingOutput;
  financial_risk?: FinancialRiskOutput;
}

export interface BriefInput {
  idea: string;
  industry?: string;
  targetLocation?: string;
  budget?: string;
  targetCustomer?: string;
  pricing?: string;
  businessModel?: string;
  productsAndServices?: string;
}

export function buildInitialBrief(req: BriefInput): StartupBrief {
  const cleanedIdea = req.idea.trim();
  const firstSentence = cleanedIdea.split(/[.!?]/)[0]?.trim() || cleanedIdea;
  const derivedTitle =
    firstSentence.length > 56
      ? `${firstSentence.slice(0, 53).trim()}...`
      : firstSentence;

  const keyAssumptions: string[] = [];
  if (!req.industry) keyAssumptions.push("Industry category inferred from startup description.");
  if (!req.targetLocation) keyAssumptions.push("Initial launch market inferred from problem scope.");
  if (!req.budget) keyAssumptions.push("Lean bootstrapped / pre-seed budget assumed.");
  if (!req.targetCustomer) keyAssumptions.push("Primary buyer & end user inferred from idea description.");
  if (req.pricing) keyAssumptions.push(`Pricing constraint: ${req.pricing}`);
  if (req.businessModel) keyAssumptions.push(`Business model: ${req.businessModel}`);
  if (req.productsAndServices) keyAssumptions.push(`Products & services scope: ${req.productsAndServices}`);

  const offeringParts = [cleanedIdea];
  if (req.productsAndServices) offeringParts.push(`Products/Services: ${req.productsAndServices}`);
  if (req.businessModel) offeringParts.push(`Business Model: ${req.businessModel}`);
  if (req.pricing) offeringParts.push(`Pricing: ${req.pricing}`);

  return {
    startupTitle: derivedTitle,
    oneLineSummary: cleanedIdea,
    coreProblem: `Core problem addressed: ${cleanedIdea}`,
    proposedOffering: offeringParts.join(" | "),
    inferredIndustry: req.industry || "Inferred from startup description",
    inferredGeography: req.targetLocation || "Initial domestic/regional launch market (inferred)",
    inferredTargetCustomer: req.targetCustomer || "Primary early-adopter segment (inferred)",
    budgetConstraintNote: req.budget || "Lean initial launch budget assumed (not specified)",
    keyAssumptions,
  };
}

function remainingBudgetMs(deadlineMs: number): number {
  return Math.max(0, deadlineMs - Date.now());
}

async function executeSingleAgent(
  startupId: string,
  agentKey: AgentKey,
  brief: StartupBrief,
  rawIdea: string,
  attemptNumber: number,
  refinementFeedback?: string,
  deadlineMs?: number
): Promise<unknown> {
  const startedAt = new Date().toISOString();
  await updateAgentRun(startupId, agentKey, {
    status: refinementFeedback ? "refining" : "running",
    attemptCount: attemptNumber,
    startedAt,
    errorMessage: null,
  });

  const timeoutMs = deadlineMs
    ? Math.max(15_000, Math.min(config.requestTimeoutMs, remainingBudgetMs(deadlineMs) - 30_000))
    : config.requestTimeoutMs;

  try {
    let result: unknown;
    switch (agentKey) {
      case "market_research":
        result = await runMarketResearchAgent(brief, rawIdea, refinementFeedback, timeoutMs);
        break;
      case "customer_research":
        result = await runCustomerResearchAgent(brief, rawIdea, refinementFeedback, timeoutMs);
        break;
      case "product_operations":
        result = await runProductOperationsAgent(brief, rawIdea, refinementFeedback, timeoutMs);
        break;
      case "sales_marketing":
        result = await runSalesMarketingAgent(brief, rawIdea, refinementFeedback, timeoutMs);
        break;
      case "financial_risk":
        result = await runFinancialRiskAgent(brief, rawIdea, refinementFeedback, timeoutMs);
        break;
    }

    const startupSnap = await getStartupById(startupId);
    const markdownReport = startupSnap
      ? buildAgentMarkdownReport(agentKey, result, startupSnap)
      : null;

    await updateAgentRun(startupId, agentKey, {
      status: "completed",
      outputJson: result,
      markdownReport,
      errorMessage: null,
      completedAt: new Date().toISOString(),
    });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await updateAgentRun(startupId, agentKey, {
      status: "failed",
      errorMessage: message,
      completedAt: new Date().toISOString(),
    });
    throw err;
  }
}

async function auditCrossAgentConsistency(
  brief: StartupBrief,
  results: AgentResultsBag,
  timeoutMs: number
): Promise<z.infer<typeof AuditResultSchema>> {
  const systemInstruction = `You are the Coordinator Agent performing a cross-agent quality & consistency audit.
Inspect the outputs from the specialist agents for:
1. Direct numerical or strategic contradictions (e.g., Sales & Marketing pricing tiers vs Financial ARPU/scenarios, Product MVP build scope vs Financial startup costs, Market competitor gaps vs Product differentiating features, Customer idea validation vs Market demand claims).
2. Missing evidence or overstated claims (e.g., claiming customer demand is proven without actual evidence).
Only request refinements (max 2 agents) when there is a meaningful contradiction or clear gap that would weaken the consolidated report. If all outputs are consistent and solid, set hasCriticalGapsOrContradictions to false and refinements to [].`;

  const prompt = `Startup Brief: ${JSON.stringify(brief)}
Completed Agent Outputs:
${JSON.stringify(results)}`;

  return generateStructuredJson({
    routeKey: "coordinator_audit",
    agentLabel: "Coordinator (Consistency Audit)",
    systemInstruction,
    prompt,
    jsonSchema: AUDIT_JSON_SCHEMA,
    zodSchema: AuditResultSchema,
    thinkingLevel: "low",
    timeoutMs,
  });
}

function normalizeValidationScore(report: CoordinatorReport): CoordinatorReport {
  const criteriaList = [
    report.startupValidationScore.criteria.marketOpportunity,
    report.startupValidationScore.criteria.customerProblemStrength,
    report.startupValidationScore.criteria.productFeasibility,
    report.startupValidationScore.criteria.competitiveDifferentiation,
    report.startupValidationScore.criteria.revenuePotential,
    report.startupValidationScore.criteria.financialViability,
    report.startupValidationScore.criteria.executionDifficulty,
  ];

  const totalWeight = criteriaList.reduce((sum, c) => sum + c.weightPct, 0);
  if (totalWeight > 0) {
    const weighted = criteriaList.reduce(
      (sum, c) => sum + (c.score * c.weightPct) / totalWeight,
      0
    );
    report.startupValidationScore.overallScore = Math.round(weighted);
  }

  if (
    !report.startupValidationScore.disclaimer.toLowerCase().includes("not a guarantee") &&
    !report.startupValidationScore.disclaimer.toLowerCase().includes("no guarantee")
  ) {
    report.startupValidationScore.disclaimer = `${report.startupValidationScore.disclaimer} This validation score is a structured analytical indicator based on stated assumptions and is not a guarantee of startup success.`;
  }

  return report;
}

function normalizeTextKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function dedupeStringList(items: string[], seenOutside?: Set<string>): string[] {
  const seen = new Set<string>(seenOutside);
  const out: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeTextKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

function deduplicateCoordinatorReport(report: CoordinatorReport): CoordinatorReport {
  const seenOpportunities = new Set<string>();
  const keyOpportunities = dedupeStringList(report.keyOpportunities);
  for (const item of keyOpportunities) seenOpportunities.add(normalizeTextKey(item));

  const growthOpportunities = dedupeStringList(report.growthOpportunities, seenOpportunities);
  const swotOpportunities = dedupeStringList(report.swotAnalysis.opportunities);

  const seenRiskTitles = new Set<string>();
  const topRisks = report.riskAssessment.topRisks.filter((risk) => {
    const key = normalizeTextKey(risk.title);
    if (!key || seenRiskTitles.has(key)) return false;
    seenRiskTitles.add(key);
    return true;
  });

  const seenActions = new Set<string>();
  const prioritizedActions = report.finalCoordinatorRecommendations.prioritizedActions
    .filter((rec) => {
      const key = normalizeTextKey(rec.action);
      if (!key || seenActions.has(key)) return false;
      seenActions.add(key);
      return true;
    })
    .map((rec, idx) => ({ ...rec, priority: idx + 1 }));

  const executionRoadmap = report.executionRoadmap.map((step, idx) => ({
    ...step,
    stepNumber: idx + 1,
    objectives: dedupeStringList(step.objectives),
  }));

  return {
    ...report,
    keyOpportunities,
    growthOpportunities,
    contradictionsAndGapsResolved: dedupeStringList(report.contradictionsAndGapsResolved),
    missingInformationAndEvidenceGaps: report.missingInformationAndEvidenceGaps
      ? dedupeStringList(report.missingInformationAndEvidenceGaps)
      : [],
    swotAnalysis: {
      strengths: dedupeStringList(report.swotAnalysis.strengths),
      weaknesses: dedupeStringList(report.swotAnalysis.weaknesses),
      opportunities: swotOpportunities,
      threats: dedupeStringList(report.swotAnalysis.threats),
    },
    riskAssessment: {
      ...report.riskAssessment,
      topRisks,
    },
    finalCoordinatorRecommendations: {
      ...report.finalCoordinatorRecommendations,
      prioritizedActions,
    },
    executionRoadmap,
  };
}

async function synthesizeCoordinatorReport(params: {
  brief: StartupBrief;
  resultsBag: AgentResultsBag;
  failedAgents: Array<{ agentKey: AgentKey; error: string }>;
  auditNotes: string[];
  refinementContext?: string;
  timeoutMs: number;
}): Promise<CoordinatorReport> {
  const synthesisSystemInstruction = `You are the Central Coordinator Agent at NextGents.
Synthesize the specialist agent outputs into ONE cohesive, executive-grade 21-section startup intelligence report that also integrates the four upgraded analytical capabilities.
CRITICAL INSTRUCTIONS:
- Receive and preserve findings from all five specialist agents without fabricating data for any failed agent.
- Integrate the specialized analyses:
  1. competitorGapSummary: summarize the biggest competitor gaps, underserved needs, and unique differentiating features from Market Research.
  2. scenarioAnalysisSummary: summarize Optimistic vs Realistic vs Pessimistic monthly & Year-1 numbers and break-even sensitivity from Financial & Risk (transparently labeled as modeled assumptions).
  3. ideaValidationSummary: summarize genuine problem assessment, problem-solution fit, critical assumptions, and key evidence gaps from Customer Research — NEVER claim customer demand is proven without actual customer evidence.
  4. preservedAgentHighlights: 1 crisp sentence per completed agent preserving its distinct standalone takeaway.
  5. missingInformationAndEvidenceGaps: concrete contradictions, missing data, or unverified assumptions requiring real-world validation.
- STRICT ANTI-DUPLICATION: Never repeat the same paragraph, sentence, bullet, competitor detail, risk, or recommendation across different sections or lists (even paraphrased). Place each distinct insight ONCE in its most appropriate section, keep keyOpportunities and growthOpportunities strictly distinct, and consolidate overlapping points across agents into a single crisp statement.
- Use exact numerical values from Market Research (tamUsdMillions, samUsdMillions, somUsdMillions) when available.
- For startupValidationScore: score each of the 7 criteria from 0-100 (for executionDifficulty, higher score = more manageable / favorable execution feasibility, and explain clearly). Set weights summing to 100%. Include a clear disclaimer that the score is not a guarantee of startup success.`;

  const synthesisPrompt = `Startup Brief:
${JSON.stringify(params.brief)}
${params.refinementContext ? `\nITERATIVE REFINEMENT DELTA:\n${params.refinementContext}\n` : ""}
Actual Specialist Agent Outputs:
${JSON.stringify(params.resultsBag)}

Failed Agents (if any):
${params.failedAgents.length > 0 ? JSON.stringify(params.failedAgents) : "None — all 5 specialist agents succeeded."}

Audit & Reconciliation Notes:
${params.auditNotes.join("\n")}`;

  const rawReport = await generateStructuredJson({
    routeKey: "coordinator_synthesis",
    agentLabel: "Coordinator (Final Synthesis)",
    systemInstruction: synthesisSystemInstruction,
    prompt: synthesisPrompt,
    jsonSchema: COORDINATOR_REPORT_JSON_SCHEMA,
    zodSchema: CoordinatorReportSchema,
    thinkingLevel: "medium",
    timeoutMs: params.timeoutMs,
  });

  const finalReport = deduplicateCoordinatorReport(normalizeValidationScore(rawReport));

  if (params.resultsBag.market_research) {
    finalReport.tamSamSom.tamUsdMillions =
      params.resultsBag.market_research.marketSize.tam.numericUsdMillions;
    finalReport.tamSamSom.samUsdMillions =
      params.resultsBag.market_research.marketSize.sam.numericUsdMillions;
    finalReport.tamSamSom.somUsdMillions =
      params.resultsBag.market_research.marketSize.som.numericUsdMillions;
  }

  return finalReport;
}

const FIELD_METADATA: Array<{
  key: keyof Pick<
    StartupRecord,
    | "idea"
    | "targetCustomer"
    | "pricing"
    | "businessModel"
    | "productsAndServices"
    | "industry"
    | "targetLocation"
    | "budget"
  >;
  label: string;
  agents: AgentKey[];
  reason: string;
}> = [
  {
    key: "targetCustomer",
    label: "Target Customer",
    agents: ["customer_research", "sales_marketing", "market_research"],
    reason: "Updates personas, validation, positioning, and addressable segment sizing",
  },
  {
    key: "pricing",
    label: "Pricing",
    agents: ["sales_marketing", "financial_risk", "customer_research"],
    reason: "Updates pricing tiers, unit economics, scenarios, and WTP alignment",
  },
  {
    key: "businessModel",
    label: "Business Model",
    agents: ["financial_risk", "sales_marketing", "product_operations"],
    reason: "Updates revenue streams, scenarios, GTM motion, and operational delivery",
  },
  {
    key: "productsAndServices",
    label: "Products & Services",
    agents: ["product_operations", "market_research", "sales_marketing", "financial_risk"],
    reason: "Updates MVP scope, competitor gaps, packaging, and build/cost assumptions",
  },
  {
    key: "budget",
    label: "Available Budget",
    agents: ["financial_risk", "sales_marketing", "product_operations"],
    reason: "Updates startup costs, scenarios, marketing spend, and MVP scope",
  },
  {
    key: "targetLocation",
    label: "Target Location",
    agents: ["market_research", "customer_research", "sales_marketing"],
    reason: "Updates regional market sizing, competitors, buyer behavior, and channels",
  },
  {
    key: "industry",
    label: "Industry",
    agents: ["market_research", "customer_research", "sales_marketing"],
    reason: "Updates industry overview, competitors, segments, and positioning",
  },
  {
    key: "idea",
    label: "Core Startup Idea",
    agents: [],
    reason: "Evaluated dynamically by scope of text change",
  },
];

function computeTokenJaccard(a: string, b: string): number {
  const setA = new Set(normalizeTextKey(a).split(" ").filter(Boolean));
  const setB = new Set(normalizeTextKey(b).split(" ").filter(Boolean));
  if (setA.size === 0 && setB.size === 0) return 1;
  let inter = 0;
  for (const token of setA) {
    if (setB.has(token)) inter++;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 1 : inter / union;
}

export interface RefinementPlan {
  changedFields: FieldDiff[];
  nextValues: BriefInput;
  affectedAgents: AgentKey[];
  preservedAgents: AgentKey[];
  reasons: Record<AgentKey, string[]>;
  changeNotes: string;
}

export function analyzeRefinementImpact(
  startup: StartupRecord,
  request: RefineStartupRequest
): RefinementPlan {
  const nextValues: BriefInput = {
    idea: request.idea !== undefined ? request.idea.trim() : startup.idea,
    industry: request.industry !== undefined ? request.industry.trim() : startup.industry,
    targetLocation:
      request.targetLocation !== undefined
        ? request.targetLocation.trim()
        : startup.targetLocation,
    budget: request.budget !== undefined ? request.budget.trim() : startup.budget,
    targetCustomer:
      request.targetCustomer !== undefined
        ? request.targetCustomer.trim()
        : startup.targetCustomer,
    pricing: request.pricing !== undefined ? request.pricing.trim() : startup.pricing,
    businessModel:
      request.businessModel !== undefined ? request.businessModel.trim() : startup.businessModel,
    productsAndServices:
      request.productsAndServices !== undefined
        ? request.productsAndServices.trim()
        : startup.productsAndServices,
  };

  const changedFields: FieldDiff[] = [];
  const affectedSet = new Set<AgentKey>();
  const reasons: Record<AgentKey, string[]> = {
    market_research: [],
    customer_research: [],
    product_operations: [],
    sales_marketing: [],
    financial_risk: [],
  };

  const addAgent = (key: AgentKey, reason: string) => {
    affectedSet.add(key);
    if (!reasons[key].includes(reason)) reasons[key].push(reason);
  };

  for (const meta of FIELD_METADATA) {
    const prev = String(startup[meta.key] ?? "").trim();
    const next = String(nextValues[meta.key] ?? "").trim();
    if (prev !== next) {
      changedFields.push({ field: meta.key, label: meta.label, previous: prev, next });
      if (meta.key === "idea") {
        const similarity = computeTokenJaccard(prev, next);
        if (similarity < 0.65) {
          for (const k of AGENT_KEYS) addAgent(k, "Core idea changed substantially");
        } else {
          // Targeted keyword scan on newly added words for small edits
          const prevWords = new Set(normalizeTextKey(prev).split(" "));
          const deltaText = normalizeTextKey(next)
            .split(" ")
            .filter((w) => !prevWords.has(w))
            .join(" ");
          const notesAndDelta = `${deltaText} ${request.changeNotes ?? ""}`.toLowerCase();
          if (/price|pricing|cost|revenue|margin|budget|subscri|freemium|tier|arpu|monetiz|saas|fee/.test(notesAndDelta)) {
            addAgent("financial_risk", "Idea/notes touch pricing, costs, or monetization");
            addAgent("sales_marketing", "Idea/notes touch pricing or packaging");
          }
          if (/customer|buyer|user|persona|segment|clinic|student|smb|enterprise|b2b|b2c|audience|farmer|pharmacy/.test(notesAndDelta)) {
            addAgent("customer_research", "Idea/notes touch target customers or buyer needs");
            addAgent("sales_marketing", "Idea/notes touch target audience");
          }
          if (/feature|product|mvp|app|mobile|web|ai|api|hardware|sensor|service|workflow|integrat/.test(notesAndDelta)) {
            addAgent("product_operations", "Idea/notes touch product scope or features");
          }
          if (/competitor|market|region|country|city|india|us|europe|industry|niche|gap/.test(notesAndDelta)) {
            addAgent("market_research", "Idea/notes touch market scope or competitors");
          }
          if (/market|channel|launch|brand|sales|ads|seo|partner|growth/.test(notesAndDelta)) {
            addAgent("sales_marketing", "Idea/notes touch go-to-market strategy");
          }
          if (affectedSet.size === 0) {
            addAgent("product_operations", "Core idea refinement");
            addAgent("customer_research", "Core idea refinement");
          }
        }
      } else {
        for (const k of meta.agents) addAgent(k, `${meta.label} changed`);
      }
    }
  }

  // If user gave changeNotes without editing other fields, map via keywords
  const changeNotes = (request.changeNotes ?? "").trim();
  if (changedFields.length === 0 && changeNotes) {
    const lower = changeNotes.toLowerCase();
    if (/price|pricing|cost|revenue|margin|budget|financial|scenario|break[- ]?even/.test(lower)) {
      addAgent("financial_risk", "Requested in refinement notes");
    }
    if (/customer|persona|pain|validat|interview|buyer|segment|wtp/.test(lower)) {
      addAgent("customer_research", "Requested in refinement notes");
    }
    if (/product|feature|mvp|tech|stack|prototype|ops|roadmap|service/.test(lower)) {
      addAgent("product_operations", "Requested in refinement notes");
    }
    if (/sales|marketing|channel|launch|brand|gtm|package|position|campaign/.test(lower)) {
      addAgent("sales_marketing", "Requested in refinement notes");
    }
    if (/market|competitor|gap|tam|sam|som|trend|industry|region/.test(lower)) {
      addAgent("market_research", "Requested in refinement notes");
    }
    if (affectedSet.size === 0) {
      for (const k of AGENT_KEYS) addAgent(k, "General refinement requested in notes");
    }
  }

  // Restrict to the single selected agent when startup was created in single-agent mode
  const eligibleKeys: readonly AgentKey[] =
    startup.selectedAgent !== "coordinator" ? [startup.selectedAgent] : AGENT_KEYS;

  // Respect explicit user override (if provided and valid)
  let affectedAgents: AgentKey[];
  if (request.regenerateAgents && request.regenerateAgents.length > 0) {
    const allowedOverride = new Set(request.regenerateAgents);
    affectedAgents = eligibleKeys.filter((k) => allowedOverride.has(k));
    for (const k of affectedAgents) {
      if (reasons[k].length === 0) reasons[k].push("Selected manually for regeneration");
    }
  } else {
    affectedAgents = eligibleKeys.filter((k) => affectedSet.has(k));
    if (affectedAgents.length === 0 && eligibleKeys.length === 1 && (changedFields.length > 0 || changeNotes)) {
      affectedAgents = [eligibleKeys[0]];
      reasons[eligibleKeys[0]].push("Refinement applied to focused agent run");
    }
  }

  const affectedLookup = new Set(affectedAgents);
  const preservedAgents = eligibleKeys.filter((k) => !affectedLookup.has(k));

  return {
    changedFields,
    nextValues,
    affectedAgents,
    preservedAgents,
    reasons,
    changeNotes,
  };
}

export async function runCoordinatorWorkflow(
  startupId: string,
  request: AnalyzeStartupRequest
): Promise<void> {
  const selectedAgent = request.selectedAgent ?? "coordinator";
  const deadlineMs = Date.now() + config.workflowTimeoutMs;
  activeRuns.add(startupId);

  try {
    await updateStartupState(startupId, {
      status: "running",
      coordinatorStage: "structuring",
      coordinatorStatus:
        selectedAgent === "coordinator"
          ? "Structuring startup idea and establishing baseline assumptions"
          : `Structuring startup idea for ${AGENT_LABELS[selectedAgent]}`,
    });

    const brief = buildInitialBrief(request);

    if (selectedAgent !== "coordinator") {
      await updateStartupState(startupId, {
        briefJson: brief,
        coordinatorStage: "dispatching_agents",
        coordinatorStatus: `Running ${AGENT_LABELS[selectedAgent]}`,
      });

      await executeSingleAgent(startupId, selectedAgent, brief, request.idea, 1, undefined, deadlineMs);

      await updateStartupState(startupId, {
        status: "completed",
        coordinatorStage: "completed",
        coordinatorStatus: `${AGENT_LABELS[selectedAgent]} report completed`,
      });

      const completedStartup = await getStartupById(startupId);
      if (completedStartup) {
        await saveStartupVersion({
          startupId,
          versionNumber: 1,
          changeSummary: `Initial ${AGENT_LABELS[selectedAgent]} analysis`,
          changedFields: [],
          affectedAgents: [selectedAgent],
          preservedAgents: [],
          startup: completedStartup,
          agents: await getAgentRunsByStartupId(startupId),
          report: null,
        });
      }
      return;
    }

    await updateStartupState(startupId, {
      briefJson: brief,
      coordinatorStage: "dispatching_agents",
      coordinatorStatus: "Running 5 specialist AI agents concurrently",
    });

    // Stage 2: Execute all 5 agents concurrently with isolated error handling
    const settled = await Promise.allSettled(
      AGENT_KEYS.map((key) =>
        executeSingleAgent(startupId, key, brief, request.idea, 1, undefined, deadlineMs)
      )
    );

    const resultsBag: AgentResultsBag = {};
    const failedAgents: Array<{ agentKey: AgentKey; error: string }> = [];

    settled.forEach((outcome, index) => {
      const key = AGENT_KEYS[index];
      if (outcome.status === "fulfilled") {
        (resultsBag as Record<string, unknown>)[key] = outcome.value;
      } else {
        const msg =
          outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
        failedAgents.push({ agentKey: key, error: msg });
      }
    });

    const succeededCount = AGENT_KEYS.length - failedAgents.length;
    if (succeededCount === 0) {
      const firstErr = failedAgents[0]?.error || "All specialist agents failed.";
      await updateStartupState(startupId, {
        status: "failed",
        coordinatorStage: "failed",
        coordinatorStatus: "Analysis failed across all specialist agents",
        errorMessage: firstErr,
      });
      return;
    }

    // Stage 3: Cross-agent consistency audit (only if plenty of time remains in 10-min budget)
    const auditNotes: string[] = [];
    if (succeededCount >= 2 && remainingBudgetMs(deadlineMs) > 150_000) {
      await updateStartupState(startupId, {
        coordinatorStage: "auditing",
        coordinatorStatus: "Auditing agent outputs for gaps and contradictions",
      });

      try {
        const auditTimeout = Math.min(config.requestTimeoutMs, remainingBudgetMs(deadlineMs) - 110_000);
        const audit = await auditCrossAgentConsistency(brief, resultsBag, auditTimeout);
        auditNotes.push(audit.summary);

        const actionableRefinements = audit.refinements
          .filter((r) => Boolean((resultsBag as Record<string, unknown>)[r.agentKey]))
          .slice(0, 2);

        if (
          audit.hasCriticalGapsOrContradictions &&
          actionableRefinements.length > 0 &&
          remainingBudgetMs(deadlineMs) > 120_000
        ) {
          await updateStartupState(startupId, {
            coordinatorStage: "refining",
            coordinatorStatus: `Requesting targeted refinement from ${actionableRefinements
              .map((r) => AGENT_LABELS[r.agentKey])
              .join(" and ")}`,
          });

          const refineSettled = await Promise.allSettled(
            actionableRefinements.map((refinement) =>
              executeSingleAgent(
                startupId,
                refinement.agentKey,
                brief,
                request.idea,
                2,
                refinement.feedback,
                deadlineMs
              )
            )
          );

          for (let idx = 0; idx < refineSettled.length; idx++) {
            const outcome = refineSettled[idx];
            const targetKey = actionableRefinements[idx].agentKey;
            if (outcome.status === "fulfilled") {
              (resultsBag as Record<string, unknown>)[targetKey] = outcome.value;
              auditNotes.push(
                `Refined ${AGENT_LABELS[targetKey]}: ${actionableRefinements[idx].feedback}`
              );
            } else {
              const priorOutput = (resultsBag as Record<string, unknown>)[targetKey];
              if (priorOutput) {
                const snap = await getStartupById(startupId);
                await updateAgentRun(startupId, targetKey, {
                  status: "completed",
                  outputJson: priorOutput,
                  markdownReport: snap ? buildAgentMarkdownReport(targetKey, priorOutput, snap) : null,
                  errorMessage: null,
                });
              }
            }
          }
        }
      } catch (auditErr) {
        auditNotes.push(
          `Cross-agent audit step skipped due to transient error: ${
            auditErr instanceof Error ? auditErr.message : String(auditErr)
          }`
        );
      }
    } else if (remainingBudgetMs(deadlineMs) <= 150_000) {
      auditNotes.push("Optional second-pass audit skipped to stay within the 10-minute workflow target.");
    }

    // Stage 4: Synthesize all outputs into the consolidated report
    await updateStartupState(startupId, {
      coordinatorStage: "synthesizing",
      coordinatorStatus: "Synthesizing consolidated startup report, gaps, scenarios, and validation",
    });

    const synthesisTimeout = Math.max(
      25_000,
      Math.min(config.requestTimeoutMs, remainingBudgetMs(deadlineMs))
    );
    const finalReport = await synthesizeCoordinatorReport({
      brief,
      resultsBag,
      failedAgents,
      auditNotes,
      timeoutMs: synthesisTimeout,
    });

    const finalStatus = failedAgents.length > 0 ? "partial" : "completed";
    await updateStartupState(startupId, {
      status: finalStatus,
      coordinatorStage: "completed",
      coordinatorStatus:
        finalStatus === "completed"
          ? "All 5 specialist agents and Coordinator synthesis completed"
          : `Completed with ${succeededCount}/5 agents (${failedAgents
              .map((f) => AGENT_LABELS[f.agentKey])
              .join(", ")} failed)`,
    });

    const completedStartup = (await getStartupById(startupId))!;
    const versions = await listStartupVersions(startupId);
    const finalMarkdown = buildFinalCoordinatorMarkdown({
      startup: completedStartup,
      report: finalReport,
      versions,
    });
    await saveFinalReport(startupId, finalReport, finalMarkdown);

    await saveStartupVersion({
      startupId,
      versionNumber: 1,
      changeSummary: "Initial 5-agent analysis and Coordinator report",
      changedFields: [],
      affectedAgents: AGENT_KEYS.filter((k) => Boolean((resultsBag as Record<string, unknown>)[k])),
      preservedAgents: [],
      startup: completedStartup,
      agents: await getAgentRunsByStartupId(startupId),
      report: finalReport,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    try {
      await updateStartupState(startupId, {
        status: "failed",
        coordinatorStage: "failed",
        coordinatorStatus: "Coordinator orchestration failed",
        errorMessage: message,
      });
    } catch (dbErr) {
      console.error("[Coordinator] Failed to persist error state:", dbErr);
    }
  } finally {
    activeRuns.delete(startupId);
  }
}

export async function runRefinementWorkflow(
  startupId: string,
  plan: RefinementPlan,
  nextVersion: number
): Promise<void> {
  const deadlineMs = Date.now() + config.workflowTimeoutMs;
  activeRuns.add(startupId);

  const priorRuns = await getAgentRunsByStartupId(startupId);
  const priorOutputs = new Map<AgentKey, { output: unknown; markdown: string | null; attemptCount: number }>();
  for (const r of priorRuns) {
    if (r.outputJson !== null) {
      priorOutputs.set(r.agentKey, {
        output: r.outputJson,
        markdown: r.markdownReport,
        attemptCount: r.attemptCount,
      });
    }
  }

  try {
    const startupBefore = await getStartupById(startupId);
    if (!startupBefore) return;
    const isSingle = startupBefore.selectedAgent !== "coordinator";
    const brief = buildInitialBrief(plan.nextValues);

    const diffLines = plan.changedFields.map(
      (d) => `- ${d.label}: "${d.previous || "(empty)"}" -> "${d.next || "(empty)"}"`
    );
    const changeSummaryParts: string[] = [];
    if (plan.changedFields.length > 0) {
      changeSummaryParts.push(`Updated ${plan.changedFields.map((d) => d.label).join(", ")}`);
    }
    if (plan.changeNotes) changeSummaryParts.push(plan.changeNotes);
    const changeSummary = changeSummaryParts.join(" — ") || `Refinement v${nextVersion}`;

    await updateStartupState(startupId, {
      briefJson: brief,
      coordinatorStage: "refining",
      coordinatorStatus: `Regenerating ${plan.affectedAgents.map((k) => AGENT_LABELS[k]).join(", ")} (preserving ${plan.preservedAgents.length} unaffected)`,
    });

    // Execute ONLY affected agents concurrently
    const settled = await Promise.allSettled(
      plan.affectedAgents.map((agentKey) => {
        const prior = priorOutputs.get(agentKey);
        const feedback = [
          `This is an iterative refinement (Version ${nextVersion}).`,
          diffLines.length > 0 ? `User modifications:\n${diffLines.join("\n")}` : "",
          plan.changeNotes ? `User refinement notes: ${plan.changeNotes}` : "",
          `Why this agent was triggered: ${plan.reasons[agentKey].join("; ") || "Directly affected by changes."}`,
          prior
            ? `PREVIOUS OUTPUT (preserve all unaffected decisions, structure, and details; update ONLY what is impacted by the changes above):\n${JSON.stringify(prior.output).slice(0, 14000)}`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n");

        return executeSingleAgent(
          startupId,
          agentKey,
          brief,
          plan.nextValues.idea,
          (prior?.attemptCount ?? 0) + 1,
          feedback,
          deadlineMs
        );
      })
    );

    const resultsBag: AgentResultsBag = {};
    const failedAgents: Array<{ agentKey: AgentKey; error: string }> = [];
    const preservedDuringFallback: AgentKey[] = [];

    // Populate preserved agents directly from previous stored outputs (zero Gemini calls)
    for (const key of plan.preservedAgents) {
      const prior = priorOutputs.get(key);
      if (prior) {
        (resultsBag as Record<string, unknown>)[key] = prior.output;
        await updateAgentRun(startupId, key, { status: "completed" });
      }
    }

    // Collect newly regenerated agents (falling back to previous output if an affected agent failed)
    for (let idx = 0; idx < settled.length; idx++) {
      const outcome = settled[idx];
      const key = plan.affectedAgents[idx];
      if (outcome.status === "fulfilled") {
        (resultsBag as Record<string, unknown>)[key] = outcome.value;
      } else {
        const msg =
          outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
        failedAgents.push({ agentKey: key, error: msg });
        const prior = priorOutputs.get(key);
        if (prior) {
          (resultsBag as Record<string, unknown>)[key] = prior.output;
          preservedDuringFallback.push(key);
          await updateAgentRun(startupId, key, {
            status: "completed",
            outputJson: prior.output,
            markdownReport: prior.markdown,
            errorMessage: `Regeneration failed; preserved previous version: ${msg}`,
          });
        }
      }
    }

    if (isSingle) {
      const finalStatus =
        failedAgents.length > 0 && preservedDuringFallback.length === 0 ? "failed" : failedAgents.length > 0 ? "partial" : "completed";
      await updateStartupState(startupId, {
        status: finalStatus,
        coordinatorStage: "completed",
        coordinatorStatus:
          failedAgents.length === 0
            ? `Refinement v${nextVersion} completed`
            : `Refinement v${nextVersion} finished with warnings (previous output preserved)`,
      });
      const updatedStartup = await getStartupById(startupId);
      if (updatedStartup) {
        await saveStartupVersion({
          startupId,
          versionNumber: nextVersion,
          changeSummary,
          changedFields: plan.changedFields,
          affectedAgents: plan.affectedAgents,
          preservedAgents: plan.preservedAgents,
          startup: updatedStartup,
          agents: await getAgentRunsByStartupId(startupId),
          report: await getFinalReportByStartupId(startupId),
        });
      }
      return;
    }

    // Re-synthesize consolidated Coordinator report from merged (updated + preserved) agents
    await updateStartupState(startupId, {
      coordinatorStage: "synthesizing",
      coordinatorStatus: `Regenerating consolidated report for Version ${nextVersion}`,
    });

    const refinementContext = [
      `Version ${nextVersion} Refinement Summary: ${changeSummary}`,
      diffLines.length > 0 ? `Changed fields:\n${diffLines.join("\n")}` : "",
      `Regenerated agents: ${plan.affectedAgents.map((k) => AGENT_LABELS[k]).join(", ")}`,
      `Preserved agents (unchanged from previous version — keep their findings intact unless directly contradicted): ${plan.preservedAgents.map((k) => AGENT_LABELS[k]).join(", ") || "None"}`,
    ]
      .filter(Boolean)
      .join("\n");

    const synthesisTimeout = Math.max(
      25_000,
      Math.min(config.requestTimeoutMs, remainingBudgetMs(deadlineMs))
    );
    const finalReport = await synthesizeCoordinatorReport({
      brief,
      resultsBag,
      failedAgents,
      auditNotes: [
        `Iterative refinement v${nextVersion}: regenerated ${plan.affectedAgents.length} affected agent(s), preserved ${plan.preservedAgents.length} unaffected agent(s).`,
        ...preservedDuringFallback.map(
          (k) => `${AGENT_LABELS[k]} regeneration failed; prior valid output was preserved.`
        ),
      ],
      refinementContext,
      timeoutMs: synthesisTimeout,
    });

    const finalStatus = failedAgents.length > 0 ? "partial" : "completed";
    await updateStartupState(startupId, {
      status: finalStatus,
      coordinatorStage: "completed",
      coordinatorStatus:
        finalStatus === "completed"
          ? `Refinement v${nextVersion} complete (${plan.affectedAgents.length} updated, ${plan.preservedAgents.length} preserved)`
          : `Refinement v${nextVersion} completed with ${failedAgents.length} warning(s)`,
    });

    const updatedStartup = (await getStartupById(startupId))!;
    const updatedAgents = await getAgentRunsByStartupId(startupId);
    await saveStartupVersion({
      startupId,
      versionNumber: nextVersion,
      changeSummary,
      changedFields: plan.changedFields,
      affectedAgents: plan.affectedAgents,
      preservedAgents: plan.preservedAgents,
      startup: updatedStartup,
      agents: updatedAgents,
      report: finalReport,
    });

    const versions = await listStartupVersions(startupId);
    const finalMarkdown = buildFinalCoordinatorMarkdown({
      startup: updatedStartup,
      report: finalReport,
      versions,
    });
    await saveFinalReport(startupId, finalReport, finalMarkdown);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Restore preserved agents to completed so valid prior data remains usable
    try {
      for (const key of plan.preservedAgents) {
        if (priorOutputs.has(key)) {
          await updateAgentRun(startupId, key, { status: "completed" });
        }
      }
      await updateStartupState(startupId, {
        status: "partial",
        coordinatorStage: "completed",
        coordinatorStatus: `Refinement v${nextVersion} encountered an error; previous version remains saved`,
        errorMessage: message,
      });
    } catch (dbErr) {
      console.error("[Coordinator] Failed to persist refinement error state:", dbErr);
    }
  } finally {
    activeRuns.delete(startupId);
  }
}
