import { z } from "zod";
import { runCustomerResearchAgent } from "../agents/customerResearch.ts";
import { runFinancialRiskAgent } from "../agents/financialRisk.ts";
import { runMarketResearchAgent } from "../agents/marketResearch.ts";
import { runProductOperationsAgent } from "../agents/productOperations.ts";
import { runSalesMarketingAgent } from "../agents/salesMarketing.ts";
import {
  updateAgentRun,
  updateStartupState,
  saveFinalReport,
} from "../database/db.ts";
import {
  AGENT_KEYS,
  AGENT_LABELS,
  CoordinatorReportSchema,
  type AgentKey,
  type AnalyzeStartupRequest,
  type CoordinatorReport,
  type CustomerResearchOutput,
  type FinancialRiskOutput,
  type MarketResearchOutput,
  type ProductOperationsOutput,
  type SalesMarketingOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";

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
      },
      required: ["synthesisNarrative", "prioritizedActions"],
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
  ],
};

interface AgentResultsBag {
  market_research?: MarketResearchOutput;
  customer_research?: CustomerResearchOutput;
  product_operations?: ProductOperationsOutput;
  sales_marketing?: SalesMarketingOutput;
  financial_risk?: FinancialRiskOutput;
}

function buildInitialBrief(req: AnalyzeStartupRequest): StartupBrief {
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

  return {
    startupTitle: derivedTitle,
    oneLineSummary: cleanedIdea,
    coreProblem: `Core problem addressed: ${cleanedIdea}`,
    proposedOffering: cleanedIdea,
    inferredIndustry: req.industry || "Inferred from startup description",
    inferredGeography: req.targetLocation || "Initial domestic/regional launch market (inferred)",
    inferredTargetCustomer: req.targetCustomer || "Primary early-adopter segment (inferred)",
    budgetConstraintNote: req.budget || "Lean initial launch budget assumed (not specified)",
    keyAssumptions,
  };
}

async function executeSingleAgent(
  startupId: string,
  agentKey: AgentKey,
  brief: StartupBrief,
  rawIdea: string,
  attemptNumber: number,
  refinementFeedback?: string
): Promise<unknown> {
  const startedAt = new Date().toISOString();
  updateAgentRun(startupId, agentKey, {
    status: refinementFeedback ? "refining" : "running",
    attemptCount: attemptNumber,
    startedAt,
    errorMessage: null,
  });

  try {
    let result: unknown;
    switch (agentKey) {
      case "market_research":
        result = await runMarketResearchAgent(brief, rawIdea, refinementFeedback);
        break;
      case "customer_research":
        result = await runCustomerResearchAgent(brief, rawIdea, refinementFeedback);
        break;
      case "product_operations":
        result = await runProductOperationsAgent(brief, rawIdea, refinementFeedback);
        break;
      case "sales_marketing":
        result = await runSalesMarketingAgent(brief, rawIdea, refinementFeedback);
        break;
      case "financial_risk":
        result = await runFinancialRiskAgent(brief, rawIdea, refinementFeedback);
        break;
    }

    updateAgentRun(startupId, agentKey, {
      status: "completed",
      outputJson: result,
      errorMessage: null,
      completedAt: new Date().toISOString(),
    });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    updateAgentRun(startupId, agentKey, {
      status: "failed",
      errorMessage: message,
      completedAt: new Date().toISOString(),
    });
    throw err;
  }
}

async function auditCrossAgentConsistency(
  brief: StartupBrief,
  results: AgentResultsBag
): Promise<z.infer<typeof AuditResultSchema>> {
  const systemInstruction = `You are the Coordinator Agent performing a cross-agent quality & consistency audit.
Inspect the outputs from the specialist agents for:
1. Direct numerical or strategic contradictions (e.g., Sales & Marketing pricing tiers vs Financial ARPU, Product MVP build scope vs Financial startup costs, Market target geography vs Customer personas).
2. Thin or generic analysis that lacks specificity to this startup.
Only request refinements (max 2 agents) when there is a meaningful contradiction or clear gap that would weaken the consolidated report. If all outputs are consistent and solid, set hasCriticalGapsOrContradictions to false and refinements to [].`;

  const prompt = `Startup Brief: ${JSON.stringify(brief)}
Completed Agent Outputs:
${JSON.stringify(results)}`;

  return generateStructuredJson({
    agentLabel: "Coordinator (Consistency Audit)",
    systemInstruction,
    prompt,
    jsonSchema: AUDIT_JSON_SCHEMA,
    zodSchema: AuditResultSchema,
    thinkingLevel: "low",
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

  // Ensure disclaimer explicitly states score is not a guarantee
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

export async function runCoordinatorWorkflow(
  startupId: string,
  request: AnalyzeStartupRequest
): Promise<void> {
  const selectedAgent = request.selectedAgent ?? "coordinator";

  try {
    // Stage 1: Understand & structure the startup idea
    updateStartupState(startupId, {
      status: "running",
      coordinatorStage: "structuring",
      coordinatorStatus:
        selectedAgent === "coordinator"
          ? "Structuring startup idea and establishing baseline assumptions"
          : `Structuring startup idea for ${AGENT_LABELS[selectedAgent]}`,
    });

    const brief = buildInitialBrief(request);

    // Focused single-agent mode: execute only the selected agent and return its report alone
    if (selectedAgent !== "coordinator") {
      updateStartupState(startupId, {
        briefJson: brief,
        coordinatorStage: "dispatching_agents",
        coordinatorStatus: `Running ${AGENT_LABELS[selectedAgent]}`,
      });

      await executeSingleAgent(startupId, selectedAgent, brief, request.idea, 1);

      updateStartupState(startupId, {
        status: "completed",
        coordinatorStage: "completed",
        coordinatorStatus: `${AGENT_LABELS[selectedAgent]} report completed`,
      });
      return;
    }

    updateStartupState(startupId, {
      briefJson: brief,
      coordinatorStage: "dispatching_agents",
      coordinatorStatus: "Running 5 specialist AI agents concurrently",
    });

    // Stage 2: Execute all 5 agents concurrently
    const settled = await Promise.allSettled(
      AGENT_KEYS.map((key) => executeSingleAgent(startupId, key, brief, request.idea, 1))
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
      updateStartupState(startupId, {
        status: "failed",
        coordinatorStage: "failed",
        coordinatorStatus: "Analysis failed across all specialist agents",
        errorMessage: firstErr,
      });
      return;
    }

    // Stage 3: Cross-agent consistency audit & targeted refinement
    let auditNotes: string[] = [];
    if (succeededCount >= 2) {
      updateStartupState(startupId, {
        coordinatorStage: "auditing",
        coordinatorStatus: "Auditing agent outputs for gaps and contradictions",
      });

      try {
        const audit = await auditCrossAgentConsistency(brief, resultsBag);
        auditNotes.push(audit.summary);

        const actionableRefinements = audit.refinements
          .filter((r) => Boolean((resultsBag as Record<string, unknown>)[r.agentKey]))
          .slice(0, 2);

        if (audit.hasCriticalGapsOrContradictions && actionableRefinements.length > 0) {
          updateStartupState(startupId, {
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
                refinement.feedback
              )
            )
          );

          refineSettled.forEach((outcome, idx) => {
            const targetKey = actionableRefinements[idx].agentKey;
            if (outcome.status === "fulfilled") {
              (resultsBag as Record<string, unknown>)[targetKey] = outcome.value;
              auditNotes.push(
                `Refined ${AGENT_LABELS[targetKey]}: ${actionableRefinements[idx].feedback}`
              );
            } else {
              // Preserve the earlier valid output in DB if refinement failed, but note it
              const priorOutput = (resultsBag as Record<string, unknown>)[targetKey];
              if (priorOutput) {
                updateAgentRun(startupId, targetKey, {
                  status: "completed",
                  outputJson: priorOutput,
                  errorMessage: null,
                });
              }
            }
          });
        }
      } catch (auditErr) {
        auditNotes.push(
          `Cross-agent audit step skipped due to transient error: ${
            auditErr instanceof Error ? auditErr.message : String(auditErr)
          }`
        );
      }
    }

    // Stage 4: Synthesize all outputs into the 21-section Consolidated Report
    updateStartupState(startupId, {
      coordinatorStage: "synthesizing",
      coordinatorStatus: "Synthesizing 21-section consolidated startup report and validation score",
    });

    const synthesisSystemInstruction = `You are the Central Coordinator Agent at NextGents.
Synthesize the specialist agent outputs into ONE cohesive, executive-grade 21-section startup intelligence report.
CRITICAL INSTRUCTIONS:
- Do NOT simply copy-paste or concatenate agent text. Cross-reference findings across Market, Customer, Product, Sales & Marketing, and Financial & Risk agents and explain how they connect (e.g., how WTP hypotheses inform CAC/LTV and MVP scope).
- STRICT ANTI-DUPLICATION: Never repeat the same paragraph, sentence, bullet, competitor detail, risk, or recommendation across different sections or lists (even paraphrased). Place each distinct insight ONCE in its most appropriate section, keep keyOpportunities and growthOpportunities strictly distinct, and consolidate overlapping points across agents into a single crisp statement.
- Populate every single field in the JSON schema specifically for this startup idea.
- Use exact numerical values from Market Research (tamUsdMillions, samUsdMillions, somUsdMillions) when available.
- For startupValidationScore: score each of the 7 criteria from 0-100 (for executionDifficulty, higher score = more manageable / favorable execution feasibility, and explain clearly). Set weights summing to 100%. Include a clear disclaimer that the score is not a guarantee of startup success.
- If any specialist agent failed, explicitly state which perspective is missing or limited in limitationsNotice — NEVER invent replacement data for a failed agent.`;

    const synthesisPrompt = `Startup Brief:
${JSON.stringify(brief)}

Actual Specialist Agent Outputs:
${JSON.stringify(resultsBag)}

Failed Agents (if any):
${failedAgents.length > 0 ? JSON.stringify(failedAgents) : "None — all 5 specialist agents succeeded."}

Audit & Reconciliation Notes:
${auditNotes.join("\n")}`;

    const rawReport = await generateStructuredJson({
      agentLabel: "Coordinator (Final Synthesis)",
      systemInstruction: synthesisSystemInstruction,
      prompt: synthesisPrompt,
      jsonSchema: COORDINATOR_REPORT_JSON_SCHEMA,
      zodSchema: CoordinatorReportSchema,
      thinkingLevel: "medium",
    });

    const finalReport = deduplicateCoordinatorReport(normalizeValidationScore(rawReport));

    // Sync TAM/SAM/SOM numbers cleanly with Market Research agent if present
    if (resultsBag.market_research) {
      finalReport.tamSamSom.tamUsdMillions =
        resultsBag.market_research.marketSize.tam.numericUsdMillions;
      finalReport.tamSamSom.samUsdMillions =
        resultsBag.market_research.marketSize.sam.numericUsdMillions;
      finalReport.tamSamSom.somUsdMillions =
        resultsBag.market_research.marketSize.som.numericUsdMillions;
    }

    saveFinalReport(startupId, finalReport);

    const finalStatus = failedAgents.length > 0 ? "partial" : "completed";
    updateStartupState(startupId, {
      status: finalStatus,
      coordinatorStage: "completed",
      coordinatorStatus:
        finalStatus === "completed"
          ? "All 5 specialist agents and Coordinator synthesis completed"
          : `Completed with ${succeededCount}/5 agents (${failedAgents
              .map((f) => AGENT_LABELS[f.agentKey])
              .join(", ")} failed)`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    updateStartupState(startupId, {
      status: "failed",
      coordinatorStage: "failed",
      coordinatorStatus: "Coordinator orchestration failed",
      errorMessage: message,
    });
  }
}
