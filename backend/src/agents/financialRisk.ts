import {
  FinancialRiskOutputSchema,
  type DetailedScenarioAnalysis,
  type DetailedScenarioItem,
  type FinancialRiskOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";

const DETAILED_SCENARIO_JSON_SCHEMA = {
  type: "object",
  properties: {
    label: { type: "string", enum: ["Optimistic", "Realistic", "Pessimistic"] },
    estimatedCustomers: { type: "integer" },
    arpuMonthlyUsd: { type: "number" },
    grossMarginPct: { type: "number" },
    monthlyRevenueUsd: { type: "number" },
    cogsMonthlyUsd: { type: "number" },
    grossProfitMonthlyUsd: { type: "number" },
    operatingExpensesMonthlyUsd: { type: "number" },
    marketingExpensesMonthlyUsd: { type: "number" },
    netProfitMonthlyUsd: { type: "number" },
    breakEvenCustomers: { type: "integer" },
    breakEvenMonths: { type: "number" },
    breakEvenSummary: { type: "string" },
    year1RevenueUsd: { type: "number" },
    year1CostsUsd: { type: "number" },
    year1NetUsd: { type: "number" },
    assumptions: { type: "array", items: { type: "string" } },
    financialRisks: { type: "array", items: { type: "string" } },
  },
  required: [
    "label",
    "estimatedCustomers",
    "arpuMonthlyUsd",
    "grossMarginPct",
    "monthlyRevenueUsd",
    "cogsMonthlyUsd",
    "grossProfitMonthlyUsd",
    "operatingExpensesMonthlyUsd",
    "marketingExpensesMonthlyUsd",
    "netProfitMonthlyUsd",
    "breakEvenCustomers",
    "breakEvenMonths",
    "breakEvenSummary",
    "year1RevenueUsd",
    "year1CostsUsd",
    "year1NetUsd",
    "assumptions",
    "financialRisks",
  ],
};

const FINANCIAL_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
    initialInvestmentUsd: { type: "number" },
    projectedRunwayMonths: { type: "number" },
    startupCosts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item: { type: "string" },
          amountUsd: { type: "number" },
          category: { type: "string" },
          assumptionNote: { type: "string" },
        },
        required: ["item", "amountUsd", "category", "assumptionNote"],
      },
    },
    monthlyOperatingExpenses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          category: { type: "string" },
          monthlyUsd: { type: "number" },
          type: { type: "string", enum: ["Fixed", "Variable"] },
          note: { type: "string" },
        },
        required: ["category", "monthlyUsd", "type", "note"],
      },
    },
    revenueStreams: {
      type: "array",
      items: {
        type: "object",
        properties: {
          stream: { type: "string" },
          pricingMechanism: { type: "string" },
          estimatedSharePct: { type: "number" },
        },
        required: ["stream", "pricingMechanism", "estimatedSharePct"],
      },
    },
    pricingAssumptions: {
      type: "object",
      properties: {
        averageRevenuePerUserMonthlyUsd: { type: "number" },
        grossMarginPct: { type: "number" },
        assumptionsList: { type: "array", items: { type: "string" } },
      },
      required: ["averageRevenuePerUserMonthlyUsd", "grossMarginPct", "assumptionsList"],
    },
    unitEconomics: {
      type: "object",
      properties: {
        cacUsd: { type: "number" },
        ltvUsd: { type: "number" },
        ltvCacRatio: { type: "number" },
        paybackMonths: { type: "number" },
        calculationNotes: { type: "string" },
      },
      required: ["cacUsd", "ltvUsd", "ltvCacRatio", "paybackMonths", "calculationNotes"],
    },
    monthlyProjections12M: {
      type: "array",
      items: {
        type: "object",
        properties: {
          month: { type: "integer" },
          customers: { type: "integer" },
          revenueUsd: { type: "number" },
          expensesUsd: { type: "number" },
          netProfitUsd: { type: "number" },
          cumulativeCashflowUsd: { type: "number" },
        },
        required: [
          "month",
          "customers",
          "revenueUsd",
          "expensesUsd",
          "netProfitUsd",
          "cumulativeCashflowUsd",
        ],
      },
    },
    breakEvenAnalysis: {
      type: "object",
      properties: {
        breakEvenCustomers: { type: "integer" },
        breakEvenMonths: { type: "number" },
        monthlyFixedCostsUsd: { type: "number" },
        contributionMarginPerCustomerUsd: { type: "number" },
        formulaExplanation: { type: "string" },
      },
      required: [
        "breakEvenCustomers",
        "breakEvenMonths",
        "monthlyFixedCostsUsd",
        "contributionMarginPerCustomerUsd",
        "formulaExplanation",
      ],
    },
    cashFlowConsiderations: { type: "string" },
    scenarios: {
      type: "object",
      properties: {
        optimistic: {
          type: "object",
          properties: {
            year1RevenueUsd: { type: "number" },
            year1CostsUsd: { type: "number" },
            year1NetUsd: { type: "number" },
            endMonthCustomers: { type: "integer" },
            keyAssumptions: { type: "string" },
          },
          required: [
            "year1RevenueUsd",
            "year1CostsUsd",
            "year1NetUsd",
            "endMonthCustomers",
            "keyAssumptions",
          ],
        },
        moderate: {
          type: "object",
          properties: {
            year1RevenueUsd: { type: "number" },
            year1CostsUsd: { type: "number" },
            year1NetUsd: { type: "number" },
            endMonthCustomers: { type: "integer" },
            keyAssumptions: { type: "string" },
          },
          required: [
            "year1RevenueUsd",
            "year1CostsUsd",
            "year1NetUsd",
            "endMonthCustomers",
            "keyAssumptions",
          ],
        },
        pessimistic: {
          type: "object",
          properties: {
            year1RevenueUsd: { type: "number" },
            year1CostsUsd: { type: "number" },
            year1NetUsd: { type: "number" },
            endMonthCustomers: { type: "integer" },
            keyAssumptions: { type: "string" },
          },
          required: [
            "year1RevenueUsd",
            "year1CostsUsd",
            "year1NetUsd",
            "endMonthCustomers",
            "keyAssumptions",
          ],
        },
      },
      required: ["optimistic", "moderate", "pessimistic"],
    },
    detailedScenarioAnalysis: {
      type: "object",
      properties: {
        optimistic: DETAILED_SCENARIO_JSON_SCHEMA,
        realistic: DETAILED_SCENARIO_JSON_SCHEMA,
        pessimistic: DETAILED_SCENARIO_JSON_SCHEMA,
        comparisonSummary: { type: "string" },
        keySensitivityDrivers: { type: "array", items: { type: "string" } },
        recommendations: { type: "array", items: { type: "string" } },
        methodologyDisclaimer: { type: "string" },
      },
      required: [
        "optimistic",
        "realistic",
        "pessimistic",
        "comparisonSummary",
        "keySensitivityDrivers",
        "recommendations",
        "methodologyDisclaimer",
      ],
    },
    financialRisks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          risk: { type: "string" },
          likelihoodScore: { type: "number" },
          impactScore: { type: "number" },
          mitigation: { type: "string" },
        },
        required: ["risk", "likelihoodScore", "impactScore", "mitigation"],
      },
    },
    businessRisks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          risk: { type: "string" },
          category: { type: "string" },
          likelihoodScore: { type: "number" },
          impactScore: { type: "number" },
          mitigation: { type: "string" },
        },
        required: ["risk", "category", "likelihoodScore", "impactScore", "mitigation"],
      },
    },
    explicitAssumptions: { type: "array", items: { type: "string" } },
    conclusion: { type: "string" },
  },
  required: [
    "executiveSummary",
    "initialInvestmentUsd",
    "projectedRunwayMonths",
    "startupCosts",
    "monthlyOperatingExpenses",
    "revenueStreams",
    "pricingAssumptions",
    "unitEconomics",
    "monthlyProjections12M",
    "breakEvenAnalysis",
    "cashFlowConsiderations",
    "scenarios",
    "detailedScenarioAnalysis",
    "financialRisks",
    "businessRisks",
    "explicitAssumptions",
    "conclusion",
  ],
};

function reconcileScenarioItem(
  raw: DetailedScenarioItem,
  label: "Optimistic" | "Realistic" | "Pessimistic",
  fallbackArpu: number,
  fallbackMargin: number,
  initialInvestmentUsd: number,
  overrideYear1?: { revenue: number; costs: number; endCustomers: number }
): DetailedScenarioItem {
  const estimatedCustomers = Math.max(
    0,
    Math.round(overrideYear1 ? overrideYear1.endCustomers : raw.estimatedCustomers)
  );
  const arpuMonthlyUsd = Number(Math.max(0, raw.arpuMonthlyUsd || fallbackArpu).toFixed(2));
  const grossMarginPct = Number(
    Math.min(100, Math.max(0, raw.grossMarginPct ?? fallbackMargin)).toFixed(1)
  );

  // Transparent deterministic monthly calculations (at Month-12 / steady-state run rate)
  const monthlyRevenueUsd = Math.round(estimatedCustomers * arpuMonthlyUsd);
  const cogsMonthlyUsd = Math.round(monthlyRevenueUsd * (1 - grossMarginPct / 100));
  const grossProfitMonthlyUsd = monthlyRevenueUsd - cogsMonthlyUsd;
  const operatingExpensesMonthlyUsd = Math.max(0, Math.round(raw.operatingExpensesMonthlyUsd));
  const marketingExpensesMonthlyUsd = Math.max(0, Math.round(raw.marketingExpensesMonthlyUsd));
  const netProfitMonthlyUsd =
    grossProfitMonthlyUsd - operatingExpensesMonthlyUsd - marketingExpensesMonthlyUsd;

  const totalMonthlyOverhead = operatingExpensesMonthlyUsd + marketingExpensesMonthlyUsd;
  const contributionPerCustomer = arpuMonthlyUsd * (grossMarginPct / 100);
  const breakEvenCustomers =
    contributionPerCustomer > 0 ? Math.ceil(totalMonthlyOverhead / contributionPerCustomer) : 0;

  let breakEvenMonths: number | null = null;
  let breakEvenSummary = "";
  if (contributionPerCustomer <= 0) {
    breakEvenMonths = null;
    breakEvenSummary =
      "Break-even is not reachable while gross contribution per customer is $0 or negative.";
  } else {
    const avgMonthlyNetAdds = estimatedCustomers / 12;
    if (avgMonthlyNetAdds > 0) {
      breakEvenMonths = Number((breakEvenCustomers / avgMonthlyNetAdds).toFixed(1));
      breakEvenSummary = `($${operatingExpensesMonthlyUsd.toLocaleString()} opex + $${marketingExpensesMonthlyUsd.toLocaleString()} marketing) / $${contributionPerCustomer.toFixed(2)} contribution per customer = ${breakEvenCustomers} customers (~${breakEvenMonths} months at ~${avgMonthlyNetAdds.toFixed(1)} avg net adds/mo).`;
    } else {
      breakEvenMonths = null;
      breakEvenSummary = `($${operatingExpensesMonthlyUsd.toLocaleString()} opex + $${marketingExpensesMonthlyUsd.toLocaleString()} marketing) / $${contributionPerCustomer.toFixed(2)} contribution per customer = ${breakEvenCustomers} customers.`;
    }
  }

  let year1RevenueUsd: number;
  let year1CostsUsd: number;
  if (overrideYear1) {
    year1RevenueUsd = Math.round(overrideYear1.revenue);
    year1CostsUsd = Math.round(overrideYear1.costs);
  } else {
    // Linear ramp from 0 to estimatedCustomers across 12 months: sum(1..12)/12 = 6.5 * endMonth
    const rampedRev = Math.round(monthlyRevenueUsd * 6.5);
    const rampedCogs = Math.round(rampedRev * (1 - grossMarginPct / 100));
    year1RevenueUsd = rampedRev;
    year1CostsUsd = Math.round(
      initialInvestmentUsd + rampedCogs + totalMonthlyOverhead * 12
    );
  }
  const year1NetUsd = year1RevenueUsd - year1CostsUsd;

  return {
    label,
    estimatedCustomers,
    arpuMonthlyUsd,
    grossMarginPct,
    monthlyRevenueUsd,
    cogsMonthlyUsd,
    grossProfitMonthlyUsd,
    operatingExpensesMonthlyUsd,
    marketingExpensesMonthlyUsd,
    netProfitMonthlyUsd,
    breakEvenCustomers,
    breakEvenMonths,
    breakEvenSummary,
    year1RevenueUsd,
    year1CostsUsd,
    year1NetUsd,
    assumptions: raw.assumptions.length > 0 ? raw.assumptions : ["Modeled assumption derived from baseline inputs."],
    financialRisks: raw.financialRisks.length > 0 ? raw.financialRisks : ["Customer acquisition slower than modeled."],
  };
}

export function reconcileFinancialCalculations(data: FinancialRiskOutput): FinancialRiskOutput {
  if (
    data.pricingAssumptions.grossMarginPct > 0 &&
    data.pricingAssumptions.grossMarginPct <= 1
  ) {
    data.pricingAssumptions.grossMarginPct = Number(
      (data.pricingAssumptions.grossMarginPct * 100).toFixed(1)
    );
  }

  // Ensure initialInvestmentUsd matches sum of startupCosts if non-empty
  const startupSum = data.startupCosts.reduce((acc, item) => acc + item.amountUsd, 0);
  if (startupSum > 0) {
    data.initialInvestmentUsd = Math.round(startupSum);
  }

  // Ensure unit economics ratios match arithmetic
  if (data.unitEconomics.cacUsd > 0) {
    data.unitEconomics.ltvCacRatio = Number(
      (data.unitEconomics.ltvUsd / data.unitEconomics.cacUsd).toFixed(2)
    );
    const monthlyGrossProfitPerUser =
      data.pricingAssumptions.averageRevenuePerUserMonthlyUsd *
      (data.pricingAssumptions.grossMarginPct / 100);
    if (monthlyGrossProfitPerUser > 0) {
      data.unitEconomics.paybackMonths = Number(
        (data.unitEconomics.cacUsd / monthlyGrossProfitPerUser).toFixed(1)
      );
    }
  }

  // Reconcile 12-month table arithmetic cleanly (sorted months 1..12)
  const sortedMonths = [...data.monthlyProjections12M]
    .sort((a, b) => a.month - b.month)
    .slice(0, 12);

  let cumulative = -data.initialInvestmentUsd;
  data.monthlyProjections12M = sortedMonths.map((row, index) => {
    const monthNum = index + 1;
    const revenue = Math.round(row.revenueUsd);
    const expenses = Math.round(row.expensesUsd);
    const net = revenue - expenses;
    cumulative += net;
    return {
      month: monthNum,
      customers: row.customers,
      revenueUsd: revenue,
      expensesUsd: expenses,
      netProfitUsd: net,
      cumulativeCashflowUsd: Math.round(cumulative),
    };
  });

  const has12M = data.monthlyProjections12M.length === 12;
  const baselineYr1Rev = has12M
    ? data.monthlyProjections12M.reduce((s, m) => s + m.revenueUsd, 0)
    : data.scenarios.moderate.year1RevenueUsd;
  const baselineYr1Cost = has12M
    ? data.monthlyProjections12M.reduce((s, m) => s + m.expensesUsd, 0) +
      data.initialInvestmentUsd
    : data.scenarios.moderate.year1CostsUsd;
  const baselineEndCustomers = has12M
    ? data.monthlyProjections12M[11].customers
    : data.scenarios.moderate.endMonthCustomers;

  // Estimate base monthly marketing vs non-marketing opex if detailedScenarioAnalysis is missing
  const marketingGuess = data.monthlyOperatingExpenses
    .filter((e) => /market|ads|growth|acquis|promo|sales/i.test(e.category))
    .reduce((s, e) => s + e.monthlyUsd, 0);
  const totalOpexGuess = data.monthlyOperatingExpenses.reduce((s, e) => s + e.monthlyUsd, 0);
  const nonMarketingOpexGuess = Math.max(0, totalOpexGuess - marketingGuess);

  const buildFallback = (
    label: "Optimistic" | "Realistic" | "Pessimistic",
    customers: number,
    opexMult: number,
    mktMult: number,
    note: string
  ): DetailedScenarioItem => ({
    label,
    estimatedCustomers: customers,
    arpuMonthlyUsd: data.pricingAssumptions.averageRevenuePerUserMonthlyUsd,
    grossMarginPct: data.pricingAssumptions.grossMarginPct,
    monthlyRevenueUsd: 0,
    cogsMonthlyUsd: 0,
    grossProfitMonthlyUsd: 0,
    operatingExpensesMonthlyUsd: Math.round(nonMarketingOpexGuess * opexMult),
    marketingExpensesMonthlyUsd: Math.round(Math.max(250, marketingGuess) * mktMult),
    netProfitMonthlyUsd: 0,
    breakEvenCustomers: 0,
    breakEvenMonths: null,
    breakEvenSummary: "",
    year1RevenueUsd: 0,
    year1CostsUsd: 0,
    year1NetUsd: 0,
    assumptions: [note],
    financialRisks: [],
  });

  const rawDetailed: DetailedScenarioAnalysis = data.detailedScenarioAnalysis ?? {
    optimistic: buildFallback(
      "Optimistic",
      data.scenarios.optimistic.endMonthCustomers,
      1.15,
      1.25,
      data.scenarios.optimistic.keyAssumptions
    ),
    realistic: buildFallback(
      "Realistic",
      baselineEndCustomers,
      1.0,
      1.0,
      data.scenarios.moderate.keyAssumptions
    ),
    pessimistic: buildFallback(
      "Pessimistic",
      data.scenarios.pessimistic.endMonthCustomers,
      0.9,
      0.7,
      data.scenarios.pessimistic.keyAssumptions
    ),
    comparisonSummary:
      "Comparison of Optimistic, Realistic (baseline), and Pessimistic operating scenarios derived transparently from the stated ARPU, gross margin, operating expense, and marketing expense assumptions.",
    keySensitivityDrivers: [
      "Monthly customer acquisition rate",
      "Average revenue per user (ARPU)",
      "Gross margin and marketing efficiency",
    ],
    recommendations: [
      "Validate willingness to pay and acquisition cost before committing to fixed overhead.",
      "Maintain cash runway sufficient to survive the Pessimistic case ramp.",
    ],
    methodologyDisclaimer:
      "All figures are transparent modeled assumptions computed via explicit arithmetic, not verified market data or guaranteed financial outcomes.",
  };

  const reconciledOpt = reconcileScenarioItem(
    rawDetailed.optimistic,
    "Optimistic",
    data.pricingAssumptions.averageRevenuePerUserMonthlyUsd,
    data.pricingAssumptions.grossMarginPct,
    data.initialInvestmentUsd
  );
  const reconciledReal = reconcileScenarioItem(
    rawDetailed.realistic,
    "Realistic",
    data.pricingAssumptions.averageRevenuePerUserMonthlyUsd,
    data.pricingAssumptions.grossMarginPct,
    data.initialInvestmentUsd,
    has12M
      ? {
          revenue: baselineYr1Rev,
          costs: baselineYr1Cost,
          endCustomers: baselineEndCustomers,
        }
      : undefined
  );
  const reconciledPess = reconcileScenarioItem(
    rawDetailed.pessimistic,
    "Pessimistic",
    data.pricingAssumptions.averageRevenuePerUserMonthlyUsd,
    data.pricingAssumptions.grossMarginPct,
    data.initialInvestmentUsd
  );

  data.detailedScenarioAnalysis = {
    ...rawDetailed,
    optimistic: reconciledOpt,
    realistic: reconciledReal,
    pessimistic: reconciledPess,
    methodologyDisclaimer:
      rawDetailed.methodologyDisclaimer.toLowerCase().includes("not verified") ||
      rawDetailed.methodologyDisclaimer.toLowerCase().includes("assumption")
        ? rawDetailed.methodologyDisclaimer
        : `${rawDetailed.methodologyDisclaimer} All scenario metrics are modeled assumptions calculated transparently on the server and are not verified market data.`,
  };

  // Keep legacy scenarios (used by existing charts & CSV) strictly synced with reconciled scenarios
  data.scenarios.optimistic = {
    ...data.scenarios.optimistic,
    year1RevenueUsd: reconciledOpt.year1RevenueUsd,
    year1CostsUsd: reconciledOpt.year1CostsUsd,
    year1NetUsd: reconciledOpt.year1NetUsd,
    endMonthCustomers: reconciledOpt.estimatedCustomers,
  };
  data.scenarios.moderate = {
    ...data.scenarios.moderate,
    year1RevenueUsd: reconciledReal.year1RevenueUsd,
    year1CostsUsd: reconciledReal.year1CostsUsd,
    year1NetUsd: reconciledReal.year1NetUsd,
    endMonthCustomers: reconciledReal.estimatedCustomers,
  };
  data.scenarios.pessimistic = {
    ...data.scenarios.pessimistic,
    year1RevenueUsd: reconciledPess.year1RevenueUsd,
    year1CostsUsd: reconciledPess.year1CostsUsd,
    year1NetUsd: reconciledPess.year1NetUsd,
    endMonthCustomers: reconciledPess.estimatedCustomers,
  };

  // Ensure break-even customers formula matches fixed costs / contribution margin if valid
  if (data.breakEvenAnalysis.contributionMarginPerCustomerUsd > 0) {
    data.breakEvenAnalysis.breakEvenCustomers = Math.ceil(
      data.breakEvenAnalysis.monthlyFixedCostsUsd /
        data.breakEvenAnalysis.contributionMarginPerCustomerUsd
    );
  }

  return data;
}

export async function runFinancialRiskAgent(
  brief: StartupBrief,
  rawIdea: string,
  refinementFeedback?: string,
  timeoutMs?: number
): Promise<FinancialRiskOutput> {
  const systemInstruction = `You are the Financial & Risk Agent at NextGents, a startup CFO and Risk Modeling Analyst.
Build a transparent, mathematically consistent financial model, risk register, AND a detailed 3-scenario analysis (Optimistic, Realistic, Pessimistic):
1. executiveSummary (2-4 sentences summarizing capital needs, unit economics, and financial viability across scenarios)
2. Startup costs itemized (matching initialInvestmentUsd, grouped into 3-5 clear seed budget allocation categories such as Product & Engineering, Validation & Data, Partnerships & GTM, Cloud & Operations) and projectedRunwayMonths (integer months funded by initialInvestmentUsd)
3. Monthly operating expenses separated into Fixed and Variable (keep marketing distinct from core operating expenses)
4. Revenue streams & pricing assumptions (ARPU, gross margin %)
5. Unit economics (CAC, LTV, LTV:CAC ratio, payback months with explicit formula notes)
6. Exact 12-month projection array (months 1 to 12) under the Realistic (moderate) baseline case
7. Break-even analysis (monthlyFixedCostsUsd, contributionMarginPerCustomerUsd, breakEvenCustomers, breakEvenMonths, formulaExplanation)
8. Cash flow considerations
9. scenarios (optimistic, moderate, pessimistic Year-1 summary — kept consistent with detailedScenarioAnalysis)
10. detailedScenarioAnalysis with optimistic, realistic, and pessimistic scenarios. For EACH scenario provide:
   - estimatedCustomers (Month-12 active paying customers — optimistic > realistic > pessimistic)
   - arpuMonthlyUsd, grossMarginPct
   - monthlyRevenueUsd = estimatedCustomers * arpuMonthlyUsd
   - cogsMonthlyUsd = monthlyRevenueUsd * (1 - grossMarginPct/100)
   - grossProfitMonthlyUsd = monthlyRevenueUsd - cogsMonthlyUsd
   - operatingExpensesMonthlyUsd (non-marketing monthly opex)
   - marketingExpensesMonthlyUsd (monthly marketing & acquisition spend)
   - netProfitMonthlyUsd = grossProfitMonthlyUsd - operatingExpensesMonthlyUsd - marketingExpensesMonthlyUsd
   - breakEvenCustomers, breakEvenMonths, breakEvenSummary
   - year1RevenueUsd, year1CostsUsd, year1NetUsd
   - 3-4 transparent assumptions and 2-3 scenario-specific financialRisks
   Plus comparisonSummary, keySensitivityDrivers, 3-5 strategic recommendations, and methodologyDisclaimer.
11. Financial risks and Business risks with likelihoodScore (1-10), impactScore (1-10), and mitigation
12. Explicit list of key modeling assumptions and a concise conclusion.

CRITICAL RULES:
- Respect the user's budget constraint if one was provided.
- Never invent financial facts or present assumptions as verified market data; label every projection transparently as a modeled assumption.
- Note: The server deterministically recomputes and reconciles scenario arithmetic, so ensure your input drivers (estimatedCustomers, arpuMonthlyUsd, grossMarginPct, operatingExpensesMonthlyUsd, marketingExpensesMonthlyUsd) are realistic and internally consistent.`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Proposed Offering: ${brief.proposedOffering}
Industry: ${brief.inferredIndustry}
Geography: ${brief.inferredGeography}
Target Customer: ${brief.inferredTargetCustomer}
Budget Constraint Note: ${brief.budgetConstraintNote}
${refinementFeedback ? `\nREFINEMENT INSTRUCTIONS:\n${refinementFeedback}\nUpdate impacted financial and scenario metrics while preserving unaffected prior assumptions.` : ""}`;

  const rawResult = await generateStructuredJson({
    routeKey: "financial_risk",
    agentLabel: "Financial & Risk Agent",
    systemInstruction,
    prompt,
    jsonSchema: FINANCIAL_JSON_SCHEMA,
    zodSchema: FinancialRiskOutputSchema,
    thinkingLevel: "medium",
    timeoutMs,
  });

  return reconcileFinancialCalculations(rawResult);
}
