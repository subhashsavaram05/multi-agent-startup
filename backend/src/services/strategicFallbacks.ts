import { reconcileFinancialCalculations } from "../agents/financialRisk.ts";
import type {
  AgentRunRecord,
  CompetitorGapAnalysis,
  CustomerResearchOutput,
  FinancialRiskOutput,
  MarketResearchOutput,
  StartupBrief,
  StartupIdeaValidation,
} from "../schemas/startup.ts";

function inferCompetitorType(
  competitor: MarketResearchOutput["competitors"][number]
): "Direct" | "Indirect" {
  if (competitor.competitorType) return competitor.competitorType;
  const text = `${competitor.name} ${competitor.positioning} ${competitor.pricingModel}`.toLowerCase();
  if (/informal|manual|status quo|dealer|public|offline|generic|spreadsheet|whatsapp/.test(text)) {
    return "Indirect";
  }
  return "Direct";
}

function classifyGapSeverity(index: number): "High" | "Medium" | "Low" {
  if (index === 0) return "High";
  if (index === 1) return "Medium";
  return "Low";
}

function mapCompetitorToAlternativeType(
  competitor: MarketResearchOutput["competitors"][number]
): "Direct Competitor" | "Indirect Tool" | "Manual Workaround" | "Status Quo" {
  const text = `${competitor.name} ${competitor.positioning}`.toLowerCase();
  if (/public|status quo|none|do nothing/.test(text)) return "Status Quo";
  if (/informal|dealer|manual|offline|phone|call-center/.test(text)) return "Manual Workaround";
  return inferCompetitorType(competitor) === "Indirect" ? "Indirect Tool" : "Direct Competitor";
}

export function ensureCompetitorGapAnalysis(
  market: MarketResearchOutput,
  brief?: StartupBrief | null
): MarketResearchOutput {
  const existing = market.competitorGapAnalysis;
  if (existing && existing.comparisonMatrix.length > 0 && existing.marketGaps.length > 0) {
    return market;
  }

  const targetCustomer =
    brief?.inferredTargetCustomer || "Target customers described in startup brief";

  const comparisonMatrix: CompetitorGapAnalysis["comparisonMatrix"] = market.competitors.map(
    (c) => ({
      competitorName: c.name,
      competitorType: inferCompetitorType(c),
      pricing: c.pricingModel,
      keyFeatures:
        c.keyFeatures && c.keyFeatures.length > 0
          ? c.keyFeatures
          : [c.productsAndServices || c.positioning],
      targetCustomers: c.targetCustomers || targetCustomer,
      primaryStrength: c.strengths[0] || c.positioning,
      primaryWeakness: c.weaknesses[0] || c.opportunityGap || "Limited differentiation on unmet needs",
    })
  );

  const underservedNeeds: CompetitorGapAnalysis["underservedNeeds"] = market.competitors
    .map((c, idx) => ({
      need: c.opportunityGap || c.weaknesses[0] || `Better alternative to ${c.name}`,
      affectedSegment: c.targetCustomers || targetCustomer,
      whyCompetitorsMissIt:
        c.weaknesses.slice(0, 2).join("; ") ||
        `${c.name} optimizes around ${c.positioning.toLowerCase()} rather than this customer gap.`,
      severity: classifyGapSeverity(idx),
    }))
    .slice(0, 5);

  const marketGaps: CompetitorGapAnalysis["marketGaps"] =
    market.entryOpportunities.length > 0
      ? market.entryOpportunities.slice(0, 5).map((opp, idx) => ({
          gapTitle: `Entry Gap ${idx + 1}`,
          description: opp,
          opportunitySizeNote:
            market.marketSize.som.valueLabel || "Bounded by initial serviceable obtainable market",
          evidenceBasis:
            market.competitors[idx]?.confidenceNote ||
            "Derived from competitor weakness comparison in Market Research output",
        }))
      : [
          {
            gapTitle: "Underserved Core Workflow",
            description: market.customerDemand,
            opportunitySizeNote: market.marketSize.som.valueLabel || "Estimate requiring field validation",
            evidenceBasis: market.dataLimitationsAndSources,
          },
        ];

  const competitiveAdvantages = market.competitors
    .map((c) => c.opportunityGap || `Outperform ${c.name} on: ${c.weaknesses[0] || "ease of use"}`)
    .concat(market.entryOpportunities.slice(0, 2))
    .slice(0, 5);

  const differentiatingFeatures: CompetitorGapAnalysis["differentiatingFeatures"] = marketGaps.map(
    (gap, idx) => {
      const comp = market.competitors[idx % Math.max(1, market.competitors.length)];
      return {
        feature: brief?.proposedOffering
          ? `${gap.gapTitle}: ${brief.proposedOffering.slice(0, 90)}`
          : `Differentiator for ${gap.gapTitle}`,
        solvesGap: gap.description,
        competitorComparison: comp
          ? `Addresses ${comp.name}'s limitation: ${comp.weaknesses[0] || comp.positioning}`
          : "Designed to close identified incumbent gaps",
        priority: idx === 0 ? "Core MVP" : idx === 1 ? "Near-Term" : "Differentiator",
      };
    }
  );

  const strategicRecommendations: CompetitorGapAnalysis["strategicRecommendations"] =
    market.entryOpportunities.slice(0, 4).map((opp, idx) => ({
      recommendation: opp,
      rationale:
        market.competitors[idx]?.weaknesses[0] ||
        market.marketTrends[idx]?.trend ||
        "Exploits identified competitor blind spot.",
      horizon: idx === 0 ? "Immediate (0-30 days)" : idx === 1 ? "Near-Term (Months 2-3)" : "Medium-Term (Months 4-6)",
    }));

  const researchSources: CompetitorGapAnalysis["researchSources"] = [
    {
      source: "Market Research Agent Synthesis",
      type: "Public Category Knowledge",
      note: market.dataLimitationsAndSources,
    },
    {
      source: "Primary Competitor Pricing & Positioning Checks",
      type: "Requires Verification",
      note: "Verify local competitor pricing, customer switching behavior, and feature claims directly with buyers.",
    },
  ];

  return {
    ...market,
    competitorGapAnalysis: {
      overview: existing?.overview || `${market.industryOverview} ${market.customerDemand}`.trim(),
      comparisonMatrix,
      underservedNeeds,
      marketGaps,
      competitiveAdvantages,
      differentiatingFeatures,
      strategicRecommendations,
      researchSources,
    },
  };
}

export function ensureStartupIdeaValidation(
  customer: CustomerResearchOutput,
  brief?: StartupBrief | null,
  market?: MarketResearchOutput | null
): CustomerResearchOutput {
  const existing = customer.startupIdeaValidation;
  if (existing) return customer;

  const topPersona = customer.personas[0];
  const topSegment = customer.targetSegments[0];
  const topWtp = customer.willingnessToPay[0];

  const problemSeverityAndFrequency: StartupIdeaValidation["problemSeverityAndFrequency"] =
    customer.painPoints.slice(0, 5).map((p) => ({
      problem: p.pain,
      severityScore: Math.min(10, Math.max(1, Math.round(p.severityScore))),
      frequency: p.frequency || (p.severityScore >= 8 ? "Daily / Recurring" : "Periodic"),
      impactOfInaction: `Users remain stuck with ${p.currentWorkaround}, increasing friction or cost.`,
      currentAlternative: p.currentWorkaround,
    }));

  const existingAlternatives: StartupIdeaValidation["existingAlternatives"] =
    market && market.competitors.length > 0
      ? market.competitors.slice(0, 5).map((c) => ({
          alternative: c.name,
          type: mapCompetitorToAlternativeType(c),
          strengths: c.strengths.join("; ") || c.positioning,
          limitations: c.weaknesses.join("; ") || "Unresolved pain for target segment",
          switchingFriction: c.marketPresenceScore >= 70 ? "Medium" : "Low",
        }))
      : customer.painPoints.slice(0, 4).map((p) => ({
          alternative: p.currentWorkaround,
          type: "Manual Workaround" as const,
          strengths: "Familiar baseline behavior with low immediate setup friction",
          limitations: `Does not adequately resolve: ${p.pain}`,
          switchingFriction: "Medium" as const,
        }));

  const hasStrongPain = customer.painPoints.some((p) => p.severityScore >= 7);

  const validation: StartupIdeaValidation = {
    genuineProblemAssessment: {
      verdict: hasStrongPain ? "Plausible Problem (Needs Evidence)" : "Unvalidated Hypothesis",
      summary:
        customer.painPoints.length > 0
          ? `Identified ${customer.painPoints.length} hypothesized customer pain point(s), led by "${customer.painPoints[0].pain}" (modeled severity ${customer.painPoints[0].severityScore}/10).`
          : customer.buyingBehavior,
      whyItMatters:
        brief?.coreProblem ||
        topSegment?.description ||
        "Problem urgency determines whether customers will switch away from existing workarounds.",
      evidenceDisclaimer:
        "Analytical assessment only: customer demand, severity scores, and willingness to pay are hypotheses and are NOT proven without direct customer interviews and behavioral evidence.",
    },
    targetCustomerAnalysis: {
      primaryBuyer: topPersona
        ? `${topPersona.name} (${topPersona.role})`
        : brief?.inferredTargetCustomer || topSegment?.segmentName || "Primary buyer segment",
      endUser: topSegment?.segmentName || brief?.inferredTargetCustomer || "Target end user",
      earlyAdopterProfile: topPersona
        ? `${topPersona.demographics}. Key triggers: ${topPersona.buyingTriggers.slice(0, 2).join(", ") || "urgent workflow friction"}.`
        : "Customers actively experiencing the highest-severity pain point with inadequate current workarounds.",
      reachabilityNote: topPersona?.preferredChannels.length
        ? `Hypothesized reach channels: ${topPersona.preferredChannels.join(", ")}.`
        : customer.acquisitionChallenges[0] || "Channel reachability requires small-batch outreach testing.",
    },
    problemSeverityAndFrequency,
    existingAlternatives,
    willingnessToPayAssessment: {
      summary: topWtp
        ? `Modeled pricing hypothesis centers on ${topWtp.tierLabel} (~$${topWtp.monthlyPriceUsd}/mo): ${topWtp.rationale}`
        : "Willingness to pay has not yet been empirically tested with target buyers.",
      pricingSensitivity: "Moderate",
      validationStatus:
        topWtp?.confidence === "Strong Analog"
          ? "Analog-Supported Hypothesis"
          : "Hypothesis — Unproven",
      keySignalsToTest: customer.validationQuestions
        .slice(0, 3)
        .map((q) => q.whatItTests || q.question),
    },
    problemSolutionFit: {
      fitRating: hasStrongPain ? "Moderate Hypothesis" : "Early Hypothesis",
      summary:
        brief?.proposedOffering
          ? `Proposed solution (${brief.proposedOffering}) maps to ${customer.painPoints.length} hypothesized customer pain points, pending field validation.`
          : customer.buyingBehavior,
      keyAssumptions: customer.needsAndExpectations.slice(0, 4),
      biggestFitRisk:
        customer.acquisitionChallenges[0] ||
        "Target users may prefer existing low-cost or manual workarounds over changing behavior.",
    },
    productMarketFitAssumptions: customer.validationExperiments.slice(0, 4).map((exp, idx) => ({
      assumption: exp.hypothesis || customer.needsAndExpectations[idx] || "Customer adoption hypothesis",
      riskLevel: idx === 0 ? "High" : "Medium",
      howToTest: `${exp.experiment} (${exp.timeline})`,
      falsificationCriteria: `Fails if outcome misses threshold: ${exp.successMetric}`,
    })),
    criticalAssumptions: [
      ...(topSegment
        ? [
            {
              assumption: `Segment "${topSegment.segmentName}" experiences this problem frequently enough to switch.`,
              category: "Problem Urgency",
              riskLevel: "High" as const,
              validationPriority: 1,
            },
          ]
        : []),
      ...(topWtp
        ? [
            {
              assumption: `Customers will pay ~$${topWtp.monthlyPriceUsd}/mo (${topWtp.tierLabel}).`,
              category: "Willingness to Pay",
              riskLevel: "High" as const,
              validationPriority: 2,
            },
          ]
        : []),
      ...customer.acquisitionChallenges.slice(0, 3).map((ch, idx) => ({
        assumption: `Startup can overcome acquisition barrier: ${ch}`,
        category: "Distribution",
        riskLevel: "Medium" as const,
        validationPriority: idx + 3,
      })),
    ],
    majorBusinessRisks: customer.acquisitionChallenges.slice(0, 4).map((ch, idx) => ({
      risk: ch,
      category: idx === 0 ? "Customer Adoption" : "Go-To-Market",
      severity: idx === 0 ? "High" : "Medium",
      mitigation:
        customer.validationExperiments[idx]?.experiment
          ? `De-risk early via: ${customer.validationExperiments[idx].experiment}`
          : "Run 10-15 structured problem discovery interviews before scaling spend.",
    })),
    evidenceGaps: customer.validationQuestions.slice(0, 4).map((q) => ({
      gap: q.whatItTests || q.question,
      whyItMatters: "Without primary evidence on this point, product and pricing decisions rely on unverified assumptions.",
      howToGatherEvidence: `Interview target users using: "${q.question}"`,
    })),
    recommendations:
      customer.validationExperiments.length > 0
        ? customer.validationExperiments.map(
            (e) => `Run "${e.experiment}" (${e.timeline}) — Target success metric: ${e.successMetric}`
          )
        : ["Conduct 15 structured discovery interviews before committing engineering or marketing budget."],
  };

  return {
    ...customer,
    startupIdeaValidation: validation,
  };
}

export function normalizeStrategicAgentOutputs(
  agents: AgentRunRecord[],
  brief?: StartupBrief | null
): AgentRunRecord[] {
  const marketRaw = agents.find((a) => a.agentKey === "market_research")?.outputJson as
    | MarketResearchOutput
    | undefined
    | null;
  const normalizedMarket = marketRaw ? ensureCompetitorGapAnalysis(marketRaw, brief) : null;

  return agents.map((agent) => {
    if (!agent.outputJson) return agent;

    if (agent.agentKey === "market_research" && normalizedMarket) {
      return { ...agent, outputJson: normalizedMarket };
    }

    if (agent.agentKey === "financial_risk") {
      const fin = agent.outputJson as FinancialRiskOutput;
      const normalizedFinance = fin.detailedScenarioAnalysis
        ? fin
        : reconcileFinancialCalculations(structuredClone(fin));
      return { ...agent, outputJson: normalizedFinance };
    }

    if (agent.agentKey === "customer_research") {
      const cust = agent.outputJson as CustomerResearchOutput;
      const normalizedCustomer = ensureStartupIdeaValidation(cust, brief, normalizedMarket);
      return { ...agent, outputJson: normalizedCustomer };
    }

    return agent;
  });
}
