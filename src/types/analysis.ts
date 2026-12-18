export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  createdAt: string;
}

export type AgentKey =
  | "market_research"
  | "customer_research"
  | "product_operations"
  | "sales_marketing"
  | "financial_risk";

export type AgentMode = "coordinator" | AgentKey;

export const AGENT_METADATA: Array<{
  key: AgentKey;
  name: string;
  shortName: string;
  focus: string;
}> = [
  {
    key: "market_research",
    name: "Market Research Agent",
    shortName: "Market",
    focus: "TAM/SAM/SOM sizing, industry dynamics, trends, and competitor mapping",
  },
  {
    key: "customer_research",
    name: "Customer Research Agent",
    shortName: "Customer",
    focus: "Segments, personas, pain severity, willingness-to-pay, and interview scripts",
  },
  {
    key: "product_operations",
    name: "Product & Operations Agent",
    shortName: "Product & Ops",
    focus: "MVP blueprint, tech stack, operations roadmap, and interactive prototype",
  },
  {
    key: "sales_marketing",
    name: "Sales & Marketing Agent",
    shortName: "Sales & GTM",
    focus: "Positioning, acquisition channels, pricing tiers, launch plan, and promo copy",
  },
  {
    key: "financial_risk",
    name: "Financial & Risk Agent",
    shortName: "Finance & Risk",
    focus: "Startup costs, 12-month cashflow, break-even, scenarios, and risk register",
  },
];

export interface StartupBrief {
  startupTitle: string;
  oneLineSummary: string;
  coreProblem: string;
  proposedOffering: string;
  inferredIndustry: string;
  inferredGeography: string;
  inferredTargetCustomer: string;
  budgetConstraintNote: string;
  keyAssumptions: string[];
}

export interface MarketSizeTier {
  valueLabel: string;
  numericUsdMillions: number;
  methodology: string;
  classification: "Verified Research" | "Estimate" | "Assumption";
}

export interface MarketResearchOutput {
  industryOverview: string;
  marketSize: {
    tam: MarketSizeTier;
    sam: MarketSizeTier;
    som: MarketSizeTier;
  };
  marketTrends: Array<{
    trend: string;
    impactScore: number;
    timeframe: string;
    classification: "Verified Research" | "Estimate" | "Assumption";
  }>;
  customerDemand: string;
  growthPotential: {
    cagrEstimatePct: number;
    timeframe: string;
    drivers: string[];
    classification: "Verified Research" | "Estimate" | "Assumption";
  };
  competitors: Array<{
    name: string;
    positioning: string;
    strengths: string[];
    weaknesses: string[];
    pricingModel: string;
    marketPresenceScore: number;
    differentiationScore: number;
    confidenceNote: string;
  }>;
  entryOpportunities: string[];
  marketThreats: string[];
  dataLimitationsAndSources: string;
}

export interface CustomerResearchOutput {
  targetSegments: Array<{
    segmentName: string;
    estimatedSharePct: number;
    urgencyScore: number;
    description: string;
  }>;
  personas: Array<{
    name: string;
    role: string;
    demographics: string;
    goals: string[];
    frustrations: string[];
    buyingTriggers: string[];
    preferredChannels: string[];
  }>;
  painPoints: Array<{
    pain: string;
    severityScore: number;
    currentWorkaround: string;
  }>;
  needsAndExpectations: string[];
  buyingBehavior: string;
  willingnessToPay: Array<{
    tierLabel: string;
    monthlyPriceUsd: number;
    rationale: string;
    confidence: "Low Hypothesis" | "Moderate Hypothesis" | "Strong Analog";
  }>;
  acquisitionChallenges: string[];
  validationQuestions: Array<{
    question: string;
    whatItTests: string;
  }>;
  validationExperiments: Array<{
    experiment: string;
    hypothesis: string;
    successMetric: string;
    timeline: string;
  }>;
}

export interface ProductOperationsOutput {
  productConcept: string;
  proposedSolution: string;
  coreFeatures: Array<{
    name: string;
    priority: "Must-Have MVP" | "Phase 2" | "Future";
    description: string;
    complexity: "Low" | "Medium" | "High";
  }>;
  uniqueValueProposition: string;
  mvpBlueprint: {
    scopeSummary: string;
    outOfScope: string[];
    launchGoal: string;
    estimatedBuildWeeks: number;
  };
  technologyRequirements: {
    frontend: string;
    backend: string;
    dataAndAi: string;
    infrastructure: string;
    thirdPartyIntegrations: string[];
  };
  developmentRoadmap: Array<{
    phase: string;
    duration: string;
    deliverables: string[];
    milestone: string;
  }>;
  requiredResourcesAndOps: {
    initialTeamRoles: string[];
    operationalWorkflow: string;
    keyDependencies: string[];
  };
  implementationChallenges: string[];
  scalabilityPlan: string;
  prototypeConcept: {
    appName: string;
    tagline: string;
    userFlowSteps: Array<{
      stepNumber: number;
      title: string;
      description: string;
    }>;
    screens: Array<{
      screenId: string;
      title: string;
      purpose: string;
      keyElements: string[];
      primaryAction: string;
      sampleMetrics: Array<{ label: string; value: string }>;
    }>;
  };
}

export interface SalesMarketingOutput {
  brandPositioning: string;
  marketingStrategy: string;
  acquisitionStrategy: string;
  salesChannels: Array<{
    channel: string;
    role: string;
    expectedEfficiency: "High" | "Medium" | "Experimental";
    priority: number;
  }>;
  digitalMarketingPlan: string;
  pricingAndPackaging: Array<{
    tierName: string;
    monthlyPriceUsd: number;
    targetBuyer: string;
    includedFeatures: string[];
  }>;
  retentionStrategy: string;
  launchCampaign: {
    preLaunch: string;
    launchWeek: string;
    postLaunch: string;
  };
  growthStrategy: string;
  marketingBudgetAssumptions: {
    monthlyBudgetUsd: number;
    rationale: string;
    allocationBreakdown: Array<{
      category: string;
      percentage: number;
      monthlyUsd: number;
    }>;
  };
  marketingExperiments: Array<{
    experiment: string;
    channel: string;
    hypothesis: string;
    successMetric: string;
  }>;
  promotionalMessages: Array<{
    channel: string;
    headline: string;
    bodyCopy: string;
    cta: string;
  }>;
}

export interface FinancialRiskOutput {
  initialInvestmentUsd: number;
  startupCosts: Array<{
    item: string;
    amountUsd: number;
    category: string;
    assumptionNote: string;
  }>;
  monthlyOperatingExpenses: Array<{
    category: string;
    monthlyUsd: number;
    type: "Fixed" | "Variable";
    note: string;
  }>;
  revenueStreams: Array<{
    stream: string;
    pricingMechanism: string;
    estimatedSharePct: number;
  }>;
  pricingAssumptions: {
    averageRevenuePerUserMonthlyUsd: number;
    grossMarginPct: number;
    assumptionsList: string[];
  };
  unitEconomics: {
    cacUsd: number;
    ltvUsd: number;
    ltvCacRatio: number;
    paybackMonths: number;
    calculationNotes: string;
  };
  monthlyProjections12M: Array<{
    month: number;
    customers: number;
    revenueUsd: number;
    expensesUsd: number;
    netProfitUsd: number;
    cumulativeCashflowUsd: number;
  }>;
  breakEvenAnalysis: {
    breakEvenCustomers: number;
    breakEvenMonths: number;
    monthlyFixedCostsUsd: number;
    contributionMarginPerCustomerUsd: number;
    formulaExplanation: string;
  };
  cashFlowConsiderations: string;
  scenarios: {
    optimistic: {
      year1RevenueUsd: number;
      year1CostsUsd: number;
      year1NetUsd: number;
      endMonthCustomers: number;
      keyAssumptions: string;
    };
    moderate: {
      year1RevenueUsd: number;
      year1CostsUsd: number;
      year1NetUsd: number;
      endMonthCustomers: number;
      keyAssumptions: string;
    };
    pessimistic: {
      year1RevenueUsd: number;
      year1CostsUsd: number;
      year1NetUsd: number;
      endMonthCustomers: number;
      keyAssumptions: string;
    };
  };
  financialRisks: Array<{
    risk: string;
    likelihoodScore: number;
    impactScore: number;
    mitigation: string;
  }>;
  businessRisks: Array<{
    risk: string;
    category: string;
    likelihoodScore: number;
    impactScore: number;
    mitigation: string;
  }>;
  explicitAssumptions: string[];
}

export interface ValidationCriterion {
  score: number;
  weightPct: number;
  explanation: string;
}

export interface CoordinatorReport {
  executiveSummary: string;
  startupIdeaOverview: string;
  problemAndProposedSolution: string;
  marketResearch: string;
  tamSamSom: {
    narrative: string;
    tamUsdMillions: number;
    samUsdMillions: number;
    somUsdMillions: number;
    confidenceNote: string;
  };
  competitorAnalysis: string;
  customerPersonas: string;
  customerPainPoints: string;
  productAndMvpBlueprint: string;
  prototypeConcept: string;
  technologyAndOperationsPlan: string;
  salesAndMarketingStrategy: string;
  revenueModel: string;
  financialAnalysis: string;
  breakEvenAnalysis: string;
  swotAnalysis: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
  riskAssessment: {
    overallRiskLevel: "Low" | "Moderate" | "Elevated" | "High";
    summary: string;
    topRisks: Array<{
      title: string;
      category: string;
      likelihood: number;
      impact: number;
      mitigation: string;
    }>;
  };
  growthOpportunities: string[];
  startupValidationScore: {
    overallScore: number;
    verdictLabel: string;
    disclaimer: string;
    criteria: {
      marketOpportunity: ValidationCriterion;
      customerProblemStrength: ValidationCriterion;
      productFeasibility: ValidationCriterion;
      competitiveDifferentiation: ValidationCriterion;
      revenuePotential: ValidationCriterion;
      financialViability: ValidationCriterion;
      executionDifficulty: ValidationCriterion;
    };
  };
  finalCoordinatorRecommendations: {
    synthesisNarrative: string;
    prioritizedActions: Array<{
      priority: number;
      action: string;
      rationale: string;
      ownerFocus: string;
    }>;
  };
  executionRoadmap: Array<{
    stepNumber: number;
    phaseTitle: string;
    timeframe: string;
    objectives: string[];
    validationGate: string;
  }>;
  contradictionsAndGapsResolved: string[];
  keyOpportunities: string[];
  limitationsNotice: string;
}

export interface StartupRecord {
  id: string;
  idea: string;
  industry: string;
  targetLocation: string;
  budget: string;
  targetCustomer: string;
  selectedAgent: AgentMode;
  status: "pending" | "running" | "completed" | "partial" | "failed";
  coordinatorStatus: string;
  coordinatorStage: string;
  briefJson: StartupBrief | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  validationScore?: number | null;
}

export interface AgentRunRecord {
  id: string;
  startupId: string;
  agentKey: AgentKey;
  agentName: string;
  status: "pending" | "running" | "refining" | "completed" | "failed";
  attemptCount: number;
  outputJson: unknown | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface StartupDetailsResponse {
  startup: StartupRecord;
  agents: AgentRunRecord[];
  report: CoordinatorReport | null;
}
