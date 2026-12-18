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

export type MarkdownReportKey =
  | AgentKey
  | "competitor_gap"
  | "scenario_analysis"
  | "idea_validation"
  | "final_report"
  | "bundle";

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
    focus: "TAM/SAM/SOM sizing, industry dynamics, trends, and competitor gap analysis",
  },
  {
    key: "customer_research",
    name: "Customer Research Agent",
    shortName: "Customer",
    focus: "Segments, personas, pain severity, idea validation, and interview scripts",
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
    focus: "Startup costs, 12-month cashflow, break-even, scenario analysis, and risks",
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

export interface CompetitorGapAnalysis {
  overview: string;
  comparisonMatrix: Array<{
    competitorName: string;
    competitorType: "Direct" | "Indirect";
    pricing: string;
    keyFeatures: string[];
    targetCustomers: string;
    primaryStrength: string;
    primaryWeakness: string;
  }>;
  underservedNeeds: Array<{
    need: string;
    affectedSegment: string;
    whyCompetitorsMissIt: string;
    severity: "High" | "Medium" | "Low";
  }>;
  marketGaps: Array<{
    gapTitle: string;
    description: string;
    opportunitySizeNote: string;
    evidenceBasis: string;
  }>;
  competitiveAdvantages: string[];
  differentiatingFeatures: Array<{
    feature: string;
    solvesGap: string;
    competitorComparison: string;
    priority: "Core MVP" | "Near-Term" | "Differentiator";
  }>;
  strategicRecommendations: Array<{
    recommendation: string;
    rationale: string;
    horizon: string;
  }>;
  researchSources: Array<{
    source: string;
    type: "Public Category Knowledge" | "Industry Analog" | "Requires Verification";
    note: string;
  }>;
}

export interface MarketResearchOutput {
  executiveSummary?: string;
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
    competitorType?: "Direct" | "Indirect";
    productsAndServices?: string;
    keyFeatures?: string[];
    targetCustomers?: string;
    positioning: string;
    strengths: string[];
    weaknesses: string[];
    opportunityGap?: string;
    pricingModel: string;
    marketPresenceScore: number;
    differentiationScore: number;
    confidenceNote: string;
  }>;
  competitorGapAnalysis?: CompetitorGapAnalysis;
  entryOpportunities: string[];
  marketThreats: string[];
  dataLimitationsAndSources: string;
  conclusion?: string;
}

export interface StartupIdeaValidation {
  genuineProblemAssessment: {
    verdict:
      | "Plausible Problem (Needs Evidence)"
      | "Unvalidated Hypothesis"
      | "Weak / Low-Urgency Signal";
    summary: string;
    whyItMatters: string;
    evidenceDisclaimer: string;
  };
  targetCustomerAnalysis: {
    primaryBuyer: string;
    endUser: string;
    earlyAdopterProfile: string;
    reachabilityNote: string;
  };
  problemSeverityAndFrequency: Array<{
    problem: string;
    severityScore: number;
    frequency: string;
    impactOfInaction: string;
    currentAlternative: string;
  }>;
  existingAlternatives: Array<{
    alternative: string;
    type: "Direct Competitor" | "Indirect Tool" | "Manual Workaround" | "Status Quo";
    strengths: string;
    limitations: string;
    switchingFriction: "High" | "Medium" | "Low";
  }>;
  willingnessToPayAssessment: {
    summary: string;
    pricingSensitivity: "High" | "Moderate" | "Low";
    validationStatus: "Hypothesis — Unproven" | "Analog-Supported Hypothesis";
    keySignalsToTest: string[];
  };
  problemSolutionFit: {
    fitRating:
      | "Strong Hypothesis (Unverified)"
      | "Moderate Hypothesis"
      | "Early Hypothesis";
    summary: string;
    keyAssumptions: string[];
    biggestFitRisk: string;
  };
  productMarketFitAssumptions: Array<{
    assumption: string;
    riskLevel: "High" | "Medium" | "Low";
    howToTest: string;
    falsificationCriteria: string;
  }>;
  criticalAssumptions: Array<{
    assumption: string;
    category: string;
    riskLevel: "High" | "Medium" | "Low";
    validationPriority: number;
  }>;
  majorBusinessRisks: Array<{
    risk: string;
    category: string;
    severity: "High" | "Medium" | "Low";
    mitigation: string;
  }>;
  evidenceGaps: Array<{
    gap: string;
    whyItMatters: string;
    howToGatherEvidence: string;
  }>;
  recommendations: string[];
}

export interface CustomerResearchOutput {
  executiveSummary?: string;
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
    frequency?: string;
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
  startupIdeaValidation?: StartupIdeaValidation;
  conclusion?: string;
}

export interface ProductOperationsOutput {
  executiveSummary?: string;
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
  conclusion?: string;
}

export interface SalesMarketingOutput {
  executiveSummary?: string;
  brandPositioning: string;
  brandVoice?: string;
  primaryBuyerPersonaSummary?: string;
  marketingStrategy: string;
  acquisitionStrategy: string;
  salesChannels: Array<{
    channel: string;
    role: string;
    expectedEfficiency: "High" | "Medium" | "Experimental";
    priority: number;
    estimatedCacLabel?: string;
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
  conclusion?: string;
}

export interface DetailedScenarioItem {
  label: "Optimistic" | "Realistic" | "Pessimistic";
  estimatedCustomers: number;
  arpuMonthlyUsd: number;
  grossMarginPct: number;
  monthlyRevenueUsd: number;
  cogsMonthlyUsd: number;
  grossProfitMonthlyUsd: number;
  operatingExpensesMonthlyUsd: number;
  marketingExpensesMonthlyUsd: number;
  netProfitMonthlyUsd: number;
  breakEvenCustomers: number;
  breakEvenMonths: number | null;
  breakEvenSummary: string;
  year1RevenueUsd: number;
  year1CostsUsd: number;
  year1NetUsd: number;
  assumptions: string[];
  financialRisks: string[];
}

export interface DetailedScenarioAnalysis {
  optimistic: DetailedScenarioItem;
  realistic: DetailedScenarioItem;
  pessimistic: DetailedScenarioItem;
  comparisonSummary: string;
  keySensitivityDrivers: string[];
  recommendations: string[];
  methodologyDisclaimer: string;
}

export interface FinancialRiskOutput {
  executiveSummary?: string;
  initialInvestmentUsd: number;
  projectedRunwayMonths?: number;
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
  detailedScenarioAnalysis?: DetailedScenarioAnalysis;
  explicitAssumptions: string[];
  conclusion?: string;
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
    thirtyDayChecklist?: string[];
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
  competitorGapSummary?: string;
  scenarioAnalysisSummary?: string;
  ideaValidationSummary?: string;
  preservedAgentHighlights?: Array<{
    agentName: string;
    keyTakeaway: string;
  }>;
  missingInformationAndEvidenceGaps?: string[];
}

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

export interface RefinePayload {
  idea?: string;
  industry?: string;
  targetLocation?: string;
  budget?: string;
  targetCustomer?: string;
  pricing?: string;
  businessModel?: string;
  productsAndServices?: string;
  changeNotes?: string;
  regenerateAgents?: AgentKey[];
}

export interface RefinementPreviewResponse {
  changedFields: FieldDiff[];
  affectedAgents: AgentKey[];
  preservedAgents: AgentKey[];
  reasons: Record<AgentKey, string[]>;
  hasChanges: boolean;
}

export interface RefinementSubmitResponse {
  startupId: string;
  versionNumber: number;
  changedFields: FieldDiff[];
  affectedAgents: AgentKey[];
  preservedAgents: AgentKey[];
  reasons: Record<AgentKey, string[]>;
}

export interface MarkdownReportResponse {
  title: string;
  filename: string;
  markdown: string;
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
  validationScore?: number | null;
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

export interface StartupDetailsResponse {
  startup: StartupRecord;
  agents: AgentRunRecord[];
  report: CoordinatorReport | null;
  versions?: StartupVersionSummary[];
}
