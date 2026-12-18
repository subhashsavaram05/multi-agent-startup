import { z } from "zod";

export const AGENT_KEYS = [
  "market_research",
  "customer_research",
  "product_operations",
  "sales_marketing",
  "financial_risk",
] as const;

export type AgentKey = (typeof AGENT_KEYS)[number];

export const AGENT_MODES = ["coordinator", ...AGENT_KEYS] as const;

export type AgentMode = (typeof AGENT_MODES)[number];

export const AGENT_LABELS: Record<AgentKey, string> = {
  market_research: "Market Research Agent",
  customer_research: "Customer Research Agent",
  product_operations: "Product & Operations Agent",
  sales_marketing: "Sales & Marketing Agent",
  financial_risk: "Financial & Risk Agent",
};

export const AnalyzeStartupRequestSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(15, "Please describe your startup idea in at least 15 characters.")
    .max(5000, "Startup idea description must be under 5,000 characters."),
  industry: z.string().trim().max(120).optional().default(""),
  targetLocation: z.string().trim().max(120).optional().default(""),
  budget: z.string().trim().max(120).optional().default(""),
  targetCustomer: z.string().trim().max(240).optional().default(""),
  pricing: z.string().trim().max(300).optional().default(""),
  businessModel: z.string().trim().max(300).optional().default(""),
  productsAndServices: z.string().trim().max(600).optional().default(""),
  selectedAgent: z.enum(AGENT_MODES).optional().default("coordinator"),
});

export type AnalyzeStartupRequest = z.infer<typeof AnalyzeStartupRequestSchema>;

export const RefineStartupRequestSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(15, "Startup idea must be at least 15 characters.")
    .max(5000, "Startup idea description must be under 5,000 characters.")
    .optional(),
  industry: z.string().trim().max(120).optional(),
  targetLocation: z.string().trim().max(120).optional(),
  budget: z.string().trim().max(120).optional(),
  targetCustomer: z.string().trim().max(240).optional(),
  pricing: z.string().trim().max(300).optional(),
  businessModel: z.string().trim().max(300).optional(),
  productsAndServices: z.string().trim().max(600).optional(),
  changeNotes: z.string().trim().max(1000).optional().default(""),
  regenerateAgents: z.array(z.enum(AGENT_KEYS)).max(5).optional(),
});

export type RefineStartupRequest = z.infer<typeof RefineStartupRequestSchema>;

export const StartupBriefSchema = z.object({
  startupTitle: z.string(),
  oneLineSummary: z.string(),
  coreProblem: z.string(),
  proposedOffering: z.string(),
  inferredIndustry: z.string(),
  inferredGeography: z.string(),
  inferredTargetCustomer: z.string(),
  budgetConstraintNote: z.string(),
  keyAssumptions: z.array(z.string()),
});

export type StartupBrief = z.infer<typeof StartupBriefSchema>;

// Agent 1: Market Research
export const MarketSizeTierSchema = z.object({
  valueLabel: z.string(),
  numericUsdMillions: z.number().nonnegative(),
  methodology: z.string(),
  classification: z.enum(["Verified Research", "Estimate", "Assumption"]),
});

export const CompetitorGapAnalysisSchema = z.object({
  overview: z.string(),
  comparisonMatrix: z.array(
    z.object({
      competitorName: z.string(),
      competitorType: z.enum(["Direct", "Indirect"]),
      pricing: z.string(),
      keyFeatures: z.array(z.string()),
      targetCustomers: z.string(),
      primaryStrength: z.string(),
      primaryWeakness: z.string(),
    })
  ),
  underservedNeeds: z.array(
    z.object({
      need: z.string(),
      affectedSegment: z.string(),
      whyCompetitorsMissIt: z.string(),
      severity: z.enum(["High", "Medium", "Low"]),
    })
  ),
  marketGaps: z.array(
    z.object({
      gapTitle: z.string(),
      description: z.string(),
      opportunitySizeNote: z.string(),
      evidenceBasis: z.string(),
    })
  ),
  competitiveAdvantages: z.array(z.string()),
  differentiatingFeatures: z.array(
    z.object({
      feature: z.string(),
      solvesGap: z.string(),
      competitorComparison: z.string(),
      priority: z.enum(["Core MVP", "Near-Term", "Differentiator"]),
    })
  ),
  strategicRecommendations: z.array(
    z.object({
      recommendation: z.string(),
      rationale: z.string(),
      horizon: z.string(),
    })
  ),
  researchSources: z.array(
    z.object({
      source: z.string(),
      type: z.enum(["Public Category Knowledge", "Industry Analog", "Requires Verification"]),
      note: z.string(),
    })
  ),
});

export type CompetitorGapAnalysis = z.infer<typeof CompetitorGapAnalysisSchema>;

export const MarketResearchOutputSchema = z.object({
  executiveSummary: z.string().optional(),
  industryOverview: z.string(),
  marketSize: z.object({
    tam: MarketSizeTierSchema,
    sam: MarketSizeTierSchema,
    som: MarketSizeTierSchema,
  }),
  marketTrends: z.array(
    z.object({
      trend: z.string(),
      impactScore: z.number().min(1).max(10),
      timeframe: z.string(),
      classification: z.enum(["Verified Research", "Estimate", "Assumption"]),
    })
  ),
  customerDemand: z.string(),
  growthPotential: z.object({
    cagrEstimatePct: z.number(),
    timeframe: z.string(),
    drivers: z.array(z.string()),
    classification: z.enum(["Verified Research", "Estimate", "Assumption"]),
  }),
  competitors: z.array(
    z.object({
      name: z.string(),
      competitorType: z.enum(["Direct", "Indirect"]).optional(),
      productsAndServices: z.string().optional(),
      keyFeatures: z.array(z.string()).optional(),
      targetCustomers: z.string().optional(),
      positioning: z.string(),
      strengths: z.array(z.string()),
      weaknesses: z.array(z.string()),
      opportunityGap: z.string().optional(),
      pricingModel: z.string(),
      marketPresenceScore: z.number().min(1).max(100),
      differentiationScore: z.number().min(1).max(100),
      confidenceNote: z.string(),
    })
  ),
  competitorGapAnalysis: CompetitorGapAnalysisSchema.optional(),
  entryOpportunities: z.array(z.string()),
  marketThreats: z.array(z.string()),
  dataLimitationsAndSources: z.string(),
  conclusion: z.string().optional(),
});

export type MarketResearchOutput = z.infer<typeof MarketResearchOutputSchema>;

// Agent 2: Customer Research
export const StartupIdeaValidationSchema = z.object({
  genuineProblemAssessment: z.object({
    verdict: z.enum([
      "Plausible Problem (Needs Evidence)",
      "Unvalidated Hypothesis",
      "Weak / Low-Urgency Signal",
    ]),
    summary: z.string(),
    whyItMatters: z.string(),
    evidenceDisclaimer: z.string(),
  }),
  targetCustomerAnalysis: z.object({
    primaryBuyer: z.string(),
    endUser: z.string(),
    earlyAdopterProfile: z.string(),
    reachabilityNote: z.string(),
  }),
  problemSeverityAndFrequency: z.array(
    z.object({
      problem: z.string(),
      severityScore: z.number().min(1).max(10),
      frequency: z.string(),
      impactOfInaction: z.string(),
      currentAlternative: z.string(),
    })
  ),
  existingAlternatives: z.array(
    z.object({
      alternative: z.string(),
      type: z.enum(["Direct Competitor", "Indirect Tool", "Manual Workaround", "Status Quo"]),
      strengths: z.string(),
      limitations: z.string(),
      switchingFriction: z.enum(["High", "Medium", "Low"]),
    })
  ),
  willingnessToPayAssessment: z.object({
    summary: z.string(),
    pricingSensitivity: z.enum(["High", "Moderate", "Low"]),
    validationStatus: z.enum(["Hypothesis — Unproven", "Analog-Supported Hypothesis"]),
    keySignalsToTest: z.array(z.string()),
  }),
  problemSolutionFit: z.object({
    fitRating: z.enum([
      "Strong Hypothesis (Unverified)",
      "Moderate Hypothesis",
      "Early Hypothesis",
    ]),
    summary: z.string(),
    keyAssumptions: z.array(z.string()),
    biggestFitRisk: z.string(),
  }),
  productMarketFitAssumptions: z.array(
    z.object({
      assumption: z.string(),
      riskLevel: z.enum(["High", "Medium", "Low"]),
      howToTest: z.string(),
      falsificationCriteria: z.string(),
    })
  ),
  criticalAssumptions: z.array(
    z.object({
      assumption: z.string(),
      category: z.string(),
      riskLevel: z.enum(["High", "Medium", "Low"]),
      validationPriority: z.number().int().min(1).max(10),
    })
  ),
  majorBusinessRisks: z.array(
    z.object({
      risk: z.string(),
      category: z.string(),
      severity: z.enum(["High", "Medium", "Low"]),
      mitigation: z.string(),
    })
  ),
  evidenceGaps: z.array(
    z.object({
      gap: z.string(),
      whyItMatters: z.string(),
      howToGatherEvidence: z.string(),
    })
  ),
  recommendations: z.array(z.string()),
});

export type StartupIdeaValidation = z.infer<typeof StartupIdeaValidationSchema>;

export const CustomerResearchOutputSchema = z.object({
  executiveSummary: z.string().optional(),
  targetSegments: z.array(
    z.object({
      segmentName: z.string(),
      estimatedSharePct: z.number().min(0).max(100),
      urgencyScore: z.number().min(1).max(10),
      description: z.string(),
    })
  ),
  personas: z.array(
    z.object({
      name: z.string(),
      role: z.string(),
      demographics: z.string(),
      goals: z.array(z.string()),
      frustrations: z.array(z.string()),
      buyingTriggers: z.array(z.string()),
      preferredChannels: z.array(z.string()),
    })
  ),
  painPoints: z.array(
    z.object({
      pain: z.string(),
      severityScore: z.number().min(1).max(10),
      frequency: z.string().optional(),
      currentWorkaround: z.string(),
    })
  ),
  needsAndExpectations: z.array(z.string()),
  buyingBehavior: z.string(),
  willingnessToPay: z.array(
    z.object({
      tierLabel: z.string(),
      monthlyPriceUsd: z.number().nonnegative(),
      rationale: z.string(),
      confidence: z.enum(["Low Hypothesis", "Moderate Hypothesis", "Strong Analog"]),
    })
  ),
  acquisitionChallenges: z.array(z.string()),
  validationQuestions: z.array(
    z.object({
      question: z.string(),
      whatItTests: z.string(),
    })
  ),
  validationExperiments: z.array(
    z.object({
      experiment: z.string(),
      hypothesis: z.string(),
      successMetric: z.string(),
      timeline: z.string(),
    })
  ),
  startupIdeaValidation: StartupIdeaValidationSchema.optional(),
  conclusion: z.string().optional(),
});

export type CustomerResearchOutput = z.infer<typeof CustomerResearchOutputSchema>;

// Agent 3: Product & Operations
export const ProductOperationsOutputSchema = z.object({
  executiveSummary: z.string().optional(),
  productConcept: z.string(),
  proposedSolution: z.string(),
  coreFeatures: z.array(
    z.object({
      name: z.string(),
      priority: z.enum(["Must-Have MVP", "Phase 2", "Future"]),
      description: z.string(),
      complexity: z.enum(["Low", "Medium", "High"]),
    })
  ),
  uniqueValueProposition: z.string(),
  mvpBlueprint: z.object({
    scopeSummary: z.string(),
    outOfScope: z.array(z.string()),
    launchGoal: z.string(),
    estimatedBuildWeeks: z.number().int().positive(),
  }),
  technologyRequirements: z.object({
    frontend: z.string(),
    backend: z.string(),
    dataAndAi: z.string(),
    infrastructure: z.string(),
    thirdPartyIntegrations: z.array(z.string()),
  }),
  developmentRoadmap: z.array(
    z.object({
      phase: z.string(),
      duration: z.string(),
      deliverables: z.array(z.string()),
      milestone: z.string(),
    })
  ),
  requiredResourcesAndOps: z.object({
    initialTeamRoles: z.array(z.string()),
    operationalWorkflow: z.string(),
    keyDependencies: z.array(z.string()),
  }),
  implementationChallenges: z.array(z.string()),
  scalabilityPlan: z.string(),
  prototypeConcept: z.object({
    appName: z.string(),
    tagline: z.string(),
    userFlowSteps: z.array(
      z.object({
        stepNumber: z.number().int().positive(),
        title: z.string(),
        description: z.string(),
      })
    ),
    screens: z.array(
      z.object({
        screenId: z.string(),
        title: z.string(),
        purpose: z.string(),
        keyElements: z.array(z.string()),
        primaryAction: z.string(),
        sampleMetrics: z.array(
          z.object({
            label: z.string(),
            value: z.string(),
          })
        ),
      })
    ),
  }),
  conclusion: z.string().optional(),
});

export type ProductOperationsOutput = z.infer<typeof ProductOperationsOutputSchema>;

// Agent 4: Sales & Marketing
export const SalesMarketingOutputSchema = z.object({
  executiveSummary: z.string().optional(),
  brandPositioning: z.string(),
  brandVoice: z.string().optional(),
  primaryBuyerPersonaSummary: z.string().optional(),
  marketingStrategy: z.string(),
  acquisitionStrategy: z.string(),
  salesChannels: z.array(
    z.object({
      channel: z.string(),
      role: z.string(),
      expectedEfficiency: z.enum(["High", "Medium", "Experimental"]),
      priority: z.number().int().min(1).max(5),
      estimatedCacLabel: z.string().optional(),
    })
  ),
  digitalMarketingPlan: z.string(),
  pricingAndPackaging: z.array(
    z.object({
      tierName: z.string(),
      monthlyPriceUsd: z.number().nonnegative(),
      targetBuyer: z.string(),
      includedFeatures: z.array(z.string()),
    })
  ),
  retentionStrategy: z.string(),
  launchCampaign: z.object({
    preLaunch: z.string(),
    launchWeek: z.string(),
    postLaunch: z.string(),
  }),
  growthStrategy: z.string(),
  marketingBudgetAssumptions: z.object({
    monthlyBudgetUsd: z.number().nonnegative(),
    rationale: z.string(),
    allocationBreakdown: z.array(
      z.object({
        category: z.string(),
        percentage: z.number().min(0).max(100),
        monthlyUsd: z.number().nonnegative(),
      })
    ),
  }),
  marketingExperiments: z.array(
    z.object({
      experiment: z.string(),
      channel: z.string(),
      hypothesis: z.string(),
      successMetric: z.string(),
    })
  ),
  promotionalMessages: z.array(
    z.object({
      channel: z.string(),
      headline: z.string(),
      bodyCopy: z.string(),
      cta: z.string(),
    })
  ),
  conclusion: z.string().optional(),
});

export type SalesMarketingOutput = z.infer<typeof SalesMarketingOutputSchema>;

// Agent 5: Financial & Risk
export const DetailedScenarioItemSchema = z.object({
  label: z.enum(["Optimistic", "Realistic", "Pessimistic"]),
  estimatedCustomers: z.number().int().nonnegative(),
  arpuMonthlyUsd: z.number().nonnegative(),
  grossMarginPct: z.number().min(0).max(100),
  monthlyRevenueUsd: z.number().nonnegative(),
  cogsMonthlyUsd: z.number().nonnegative(),
  grossProfitMonthlyUsd: z.number(),
  operatingExpensesMonthlyUsd: z.number().nonnegative(),
  marketingExpensesMonthlyUsd: z.number().nonnegative(),
  netProfitMonthlyUsd: z.number(),
  breakEvenCustomers: z.number().int().nonnegative(),
  breakEvenMonths: z.number().nonnegative().nullable(),
  breakEvenSummary: z.string(),
  year1RevenueUsd: z.number().nonnegative(),
  year1CostsUsd: z.number().nonnegative(),
  year1NetUsd: z.number(),
  assumptions: z.array(z.string()),
  financialRisks: z.array(z.string()),
});

export type DetailedScenarioItem = z.infer<typeof DetailedScenarioItemSchema>;

export const DetailedScenarioAnalysisSchema = z.object({
  optimistic: DetailedScenarioItemSchema,
  realistic: DetailedScenarioItemSchema,
  pessimistic: DetailedScenarioItemSchema,
  comparisonSummary: z.string(),
  keySensitivityDrivers: z.array(z.string()),
  recommendations: z.array(z.string()),
  methodologyDisclaimer: z.string(),
});

export type DetailedScenarioAnalysis = z.infer<typeof DetailedScenarioAnalysisSchema>;

export const FinancialRiskOutputSchema = z.object({
  executiveSummary: z.string().optional(),
  initialInvestmentUsd: z.number().nonnegative(),
  projectedRunwayMonths: z.number().nonnegative().optional(),
  startupCosts: z.array(
    z.object({
      item: z.string(),
      amountUsd: z.number().nonnegative(),
      category: z.string(),
      assumptionNote: z.string(),
    })
  ),
  monthlyOperatingExpenses: z.array(
    z.object({
      category: z.string(),
      monthlyUsd: z.number().nonnegative(),
      type: z.enum(["Fixed", "Variable"]),
      note: z.string(),
    })
  ),
  revenueStreams: z.array(
    z.object({
      stream: z.string(),
      pricingMechanism: z.string(),
      estimatedSharePct: z.number().min(0).max(100),
    })
  ),
  pricingAssumptions: z.object({
    averageRevenuePerUserMonthlyUsd: z.number().nonnegative(),
    grossMarginPct: z.number().min(0).max(100),
    assumptionsList: z.array(z.string()),
  }),
  unitEconomics: z.object({
    cacUsd: z.number().nonnegative(),
    ltvUsd: z.number().nonnegative(),
    ltvCacRatio: z.number().nonnegative(),
    paybackMonths: z.number().nonnegative(),
    calculationNotes: z.string(),
  }),
  monthlyProjections12M: z.array(
    z.object({
      month: z.number().int().min(1).max(12),
      customers: z.number().int().nonnegative(),
      revenueUsd: z.number().nonnegative(),
      expensesUsd: z.number().nonnegative(),
      netProfitUsd: z.number(),
      cumulativeCashflowUsd: z.number(),
    })
  ),
  breakEvenAnalysis: z.object({
    breakEvenCustomers: z.number().int().nonnegative(),
    breakEvenMonths: z.number().nonnegative(),
    monthlyFixedCostsUsd: z.number().nonnegative(),
    contributionMarginPerCustomerUsd: z.number(),
    formulaExplanation: z.string(),
  }),
  cashFlowConsiderations: z.string(),
  scenarios: z.object({
    optimistic: z.object({
      year1RevenueUsd: z.number().nonnegative(),
      year1CostsUsd: z.number().nonnegative(),
      year1NetUsd: z.number(),
      endMonthCustomers: z.number().int().nonnegative(),
      keyAssumptions: z.string(),
    }),
    moderate: z.object({
      year1RevenueUsd: z.number().nonnegative(),
      year1CostsUsd: z.number().nonnegative(),
      year1NetUsd: z.number(),
      endMonthCustomers: z.number().int().nonnegative(),
      keyAssumptions: z.string(),
    }),
    pessimistic: z.object({
      year1RevenueUsd: z.number().nonnegative(),
      year1CostsUsd: z.number().nonnegative(),
      year1NetUsd: z.number(),
      endMonthCustomers: z.number().int().nonnegative(),
      keyAssumptions: z.string(),
    }),
  }),
  financialRisks: z.array(
    z.object({
      risk: z.string(),
      likelihoodScore: z.number().min(1).max(10),
      impactScore: z.number().min(1).max(10),
      mitigation: z.string(),
    })
  ),
  businessRisks: z.array(
    z.object({
      risk: z.string(),
      category: z.string(),
      likelihoodScore: z.number().min(1).max(10),
      impactScore: z.number().min(1).max(10),
      mitigation: z.string(),
    })
  ),
  detailedScenarioAnalysis: DetailedScenarioAnalysisSchema.optional(),
  explicitAssumptions: z.array(z.string()),
  conclusion: z.string().optional(),
});

export type FinancialRiskOutput = z.infer<typeof FinancialRiskOutputSchema>;

// Coordinator 21-section Final Report + Validation Score
const ValidationCriterionSchema = z.object({
  score: z.number().min(0).max(100),
  weightPct: z.number().min(0).max(100),
  explanation: z.string(),
});

export const CoordinatorReportSchema = z.object({
  executiveSummary: z.string(),
  startupIdeaOverview: z.string(),
  problemAndProposedSolution: z.string(),
  marketResearch: z.string(),
  tamSamSom: z.object({
    narrative: z.string(),
    tamUsdMillions: z.number().nonnegative(),
    samUsdMillions: z.number().nonnegative(),
    somUsdMillions: z.number().nonnegative(),
    confidenceNote: z.string(),
  }),
  competitorAnalysis: z.string(),
  customerPersonas: z.string(),
  customerPainPoints: z.string(),
  productAndMvpBlueprint: z.string(),
  prototypeConcept: z.string(),
  technologyAndOperationsPlan: z.string(),
  salesAndMarketingStrategy: z.string(),
  revenueModel: z.string(),
  financialAnalysis: z.string(),
  breakEvenAnalysis: z.string(),
  swotAnalysis: z.object({
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    opportunities: z.array(z.string()),
    threats: z.array(z.string()),
  }),
  riskAssessment: z.object({
    overallRiskLevel: z.enum(["Low", "Moderate", "Elevated", "High"]),
    summary: z.string(),
    topRisks: z.array(
      z.object({
        title: z.string(),
        category: z.string(),
        likelihood: z.number().min(1).max(10),
        impact: z.number().min(1).max(10),
        mitigation: z.string(),
      })
    ),
  }),
  growthOpportunities: z.array(z.string()),
  startupValidationScore: z.object({
    overallScore: z.number().min(0).max(100),
    verdictLabel: z.string(),
    disclaimer: z.string(),
    criteria: z.object({
      marketOpportunity: ValidationCriterionSchema,
      customerProblemStrength: ValidationCriterionSchema,
      productFeasibility: ValidationCriterionSchema,
      competitiveDifferentiation: ValidationCriterionSchema,
      revenuePotential: ValidationCriterionSchema,
      financialViability: ValidationCriterionSchema,
      executionDifficulty: ValidationCriterionSchema,
    }),
  }),
  finalCoordinatorRecommendations: z.object({
    synthesisNarrative: z.string(),
    prioritizedActions: z.array(
      z.object({
        priority: z.number().int().min(1).max(10),
        action: z.string(),
        rationale: z.string(),
        ownerFocus: z.string(),
      })
    ),
    thirtyDayChecklist: z.array(z.string()).optional(),
  }),
  executionRoadmap: z.array(
    z.object({
      stepNumber: z.number().int().positive(),
      phaseTitle: z.string(),
      timeframe: z.string(),
      objectives: z.array(z.string()),
      validationGate: z.string(),
    })
  ),
  contradictionsAndGapsResolved: z.array(z.string()),
  keyOpportunities: z.array(z.string()),
  limitationsNotice: z.string(),
  competitorGapSummary: z.string().optional(),
  scenarioAnalysisSummary: z.string().optional(),
  ideaValidationSummary: z.string().optional(),
  preservedAgentHighlights: z
    .array(
      z.object({
        agentName: z.string(),
        keyTakeaway: z.string(),
      })
    )
    .optional(),
  missingInformationAndEvidenceGaps: z.array(z.string()).optional(),
});

export type CoordinatorReport = z.infer<typeof CoordinatorReportSchema>;

export interface FieldDiff {
  field: string;
  label: string;
  previous: string;
  next: string;
}

export interface StartupVersionSummary {
  versionNumber: number;
  changeSummary: string;
  changedFields: FieldDiff[];
  affectedAgents: AgentKey[];
  preservedAgents: AgentKey[];
  validationScore: number | null;
  createdAt: string;
}

export interface StartupVersionSnapshot extends StartupVersionSummary {
  startup: StartupRecord;
  agents: AgentRunRecord[];
  report: CoordinatorReport | null;
}

export interface StartupRecord {
  id: string;
  idea: string;
  industry: string;
  targetLocation: string;
  budget: string;
  targetCustomer: string;
  pricing: string;
  businessModel: string;
  productsAndServices: string;
  selectedAgent: AgentMode;
  currentVersion: number;
  status: "pending" | "running" | "completed" | "partial" | "failed";
  coordinatorStatus: string;
  coordinatorStage: string;
  briefJson: StartupBrief | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentRunRecord {
  id: string;
  startupId: string;
  agentKey: AgentKey;
  agentName: string;
  status: "pending" | "running" | "refining" | "completed" | "failed" | "preserved";
  attemptCount: number;
  outputJson: unknown | null;
  markdownReport: string | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
}
