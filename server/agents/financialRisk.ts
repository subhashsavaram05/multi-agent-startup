import {
  FinancialRiskOutputSchema,
  type FinancialRiskOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";

const FINANCIAL_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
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
  },
  required: [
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
    "financialRisks",
    "businessRisks",
    "explicitAssumptions",
  ],
};

function reconcileFinancialCalculations(data: FinancialRiskOutput): FinancialRiskOutput {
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

  // Reconcile moderate scenario Year 1 totals from the 12-month table so charts agree
  if (data.monthlyProjections12M.length === 12) {
    const yr1Rev = data.monthlyProjections12M.reduce((s, m) => s + m.revenueUsd, 0);
    const yr1Cost =
      data.monthlyProjections12M.reduce((s, m) => s + m.expensesUsd, 0) +
      data.initialInvestmentUsd;
    data.scenarios.moderate.year1RevenueUsd = Math.round(yr1Rev);
    data.scenarios.moderate.year1CostsUsd = Math.round(yr1Cost);
    data.scenarios.moderate.year1NetUsd = Math.round(yr1Rev - yr1Cost);
    data.scenarios.moderate.endMonthCustomers = data.monthlyProjections12M[11].customers;
  }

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
  refinementFeedback?: string
): Promise<FinancialRiskOutput> {
  const systemInstruction = `You are the Financial & Risk Agent at NextGents, a startup CFO and Risk Modeling Analyst.
Build a transparent, mathematically consistent financial model and risk register:
1. Startup costs itemized (matching initialInvestmentUsd, grouped into 3-5 clear seed budget allocation categories such as Product & Engineering, Validation & Data, Partnerships & GTM, Cloud & Operations) and projectedRunwayMonths (integer months funded by initialInvestmentUsd)
2. Monthly operating expenses separated into Fixed and Variable
3. Revenue streams & pricing assumptions (ARPU, gross margin %)
4. Unit economics (CAC, LTV, LTV:CAC ratio, payback months with explicit formula notes)
5. Exact 12-month projection array (months 1 to 12) under the moderate baseline case
6. Break-even analysis (monthlyFixedCostsUsd, contributionMarginPerCustomerUsd, breakEvenCustomers, breakEvenMonths, formulaExplanation)
7. Cash flow considerations
8. Optimistic, Moderate, and Pessimistic Year-1 scenarios (make sure year1NetUsd = year1RevenueUsd - year1CostsUsd)
9. Financial risks and Business risks with likelihoodScore (1-10), impactScore (1-10), and mitigation
10. Explicit list of key modeling assumptions.

CRITICAL RULES:
- Respect the user's budget constraint if one was provided.
- Never claim financial certainty; label every projection as a modeled assumption.`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Proposed Offering: ${brief.proposedOffering}
Industry: ${brief.inferredIndustry}
Geography: ${brief.inferredGeography}
Target Customer: ${brief.inferredTargetCustomer}
Budget Constraint Note: ${brief.budgetConstraintNote}
${refinementFeedback ? `\nCOORDINATOR REFINEMENT REQUEST:\n${refinementFeedback}\nAddress every point requested above.` : ""}`;

  const rawResult = await generateStructuredJson({
    agentLabel: "Financial & Risk Agent",
    systemInstruction,
    prompt,
    jsonSchema: FINANCIAL_JSON_SCHEMA,
    zodSchema: FinancialRiskOutputSchema,
    thinkingLevel: "medium",
  });

  return reconcileFinancialCalculations(rawResult);
}
