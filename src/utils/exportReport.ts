import { fetchMarkdownReport } from "../api/client";
import type {
  FinancialRiskOutput,
  MarkdownReportKey,
  MarketResearchOutput,
  StartupDetailsResponse,
} from "../types/analysis";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48) || "nextgents-analysis"
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadMarkdownText(markdown: string, filename: string): void {
  const safeName = filename.replace(/[^a-z0-9.-]/gi, "") || "report.md";
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  triggerDownload(blob, safeName.endsWith(".md") ? safeName : `${safeName}.md`);
}

export async function downloadServerMarkdown(
  startupId: string,
  reportKey: MarkdownReportKey
): Promise<void> {
  const data = await fetchMarkdownReport(startupId, reportKey);
  downloadMarkdownText(data.markdown, data.filename);
}

export function downloadJsonReport(details: StartupDetailsResponse): void {
  const title = details.startup.briefJson?.startupTitle || "startup-analysis";
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: "NextGents AI Startup Intelligence Platform",
    version: details.startup.currentVersion ?? 1,
    startup: details.startup,
    agents: details.agents,
    consolidatedReport: details.report,
    versions: details.versions ?? [],
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  triggerDownload(blob, `${slugify(title)}-v${details.startup.currentVersion ?? 1}-analysis.json`);
}

function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvReport(details: StartupDetailsResponse): void {
  const title = details.startup.briefJson?.startupTitle || "startup-analysis";
  const rows: string[][] = [];

  rows.push(["Section", "Metric / Item", "Value", "Notes / Unit"]);
  rows.push([
    "Startup",
    "Title",
    details.startup.briefJson?.startupTitle || details.startup.idea.slice(0, 60),
    `v${details.startup.currentVersion ?? 1} | ${details.startup.createdAt}`,
  ]);

  if (details.report) {
    const vs = details.report.startupValidationScore;
    rows.push(["Validation Score", "Overall Score", String(vs.overallScore), vs.verdictLabel]);
    const criteriaEntries: Array<
      [string, { score: number; weightPct: number; explanation: string }]
    > = [
      ["Market Opportunity", vs.criteria.marketOpportunity],
      ["Customer Problem Strength", vs.criteria.customerProblemStrength],
      ["Product Feasibility", vs.criteria.productFeasibility],
      ["Competitive Differentiation", vs.criteria.competitiveDifferentiation],
      ["Revenue Potential", vs.criteria.revenuePotential],
      ["Financial Viability", vs.criteria.financialViability],
      ["Execution Difficulty", vs.criteria.executionDifficulty],
    ];
    for (const [label, c] of criteriaEntries) {
      rows.push([
        "Validation Criterion",
        label,
        `${c.score}/100 (Weight ${c.weightPct}%)`,
        c.explanation,
      ]);
    }

    rows.push([
      "Market Size",
      "TAM (USD Millions)",
      String(details.report.tamSamSom.tamUsdMillions),
      details.report.tamSamSom.confidenceNote,
    ]);
    rows.push([
      "Market Size",
      "SAM (USD Millions)",
      String(details.report.tamSamSom.samUsdMillions),
      "",
    ]);
    rows.push([
      "Market Size",
      "SOM (USD Millions)",
      String(details.report.tamSamSom.somUsdMillions),
      "",
    ]);
  }

  const marketAgent = details.agents.find((a) => a.agentKey === "market_research");
  const market = marketAgent?.outputJson as MarketResearchOutput | undefined;
  if (market?.competitors) {
    for (const comp of market.competitors) {
      rows.push([
        "Competitor",
        comp.name,
        `${comp.competitorType ?? "Competitor"} | Presence ${comp.marketPresenceScore}/100 | Differentiation ${comp.differentiationScore}/100`,
        `${comp.pricingModel} — ${comp.confidenceNote}`,
      ]);
    }
  }

  const finAgent = details.agents.find((a) => a.agentKey === "financial_risk");
  const finance = finAgent?.outputJson as FinancialRiskOutput | undefined;
  if (finance) {
    rows.push([
      "Financials",
      "Initial Investment (USD)",
      String(finance.initialInvestmentUsd),
      "Modeled assumption",
    ]);
    rows.push([
      "Financials",
      "CAC (USD)",
      String(finance.unitEconomics.cacUsd),
      finance.unitEconomics.calculationNotes,
    ]);
    rows.push([
      "Financials",
      "LTV (USD)",
      String(finance.unitEconomics.ltvUsd),
      `LTV:CAC ${finance.unitEconomics.ltvCacRatio}x`,
    ]);
    rows.push([
      "Financials",
      "Break-Even Customers",
      String(finance.breakEvenAnalysis.breakEvenCustomers),
      `Est. ${finance.breakEvenAnalysis.breakEvenMonths} months`,
    ]);

    for (const m of finance.monthlyProjections12M) {
      rows.push([
        "12M Projection",
        `Month ${m.month}`,
        `Rev $${m.revenueUsd} | Exp $${m.expensesUsd} | Net $${m.netProfitUsd}`,
        `Customers: ${m.customers} | Cumulative Cashflow: $${m.cumulativeCashflowUsd}`,
      ]);
    }

    if (finance.detailedScenarioAnalysis) {
      const list = [
        finance.detailedScenarioAnalysis.optimistic,
        finance.detailedScenarioAnalysis.realistic,
        finance.detailedScenarioAnalysis.pessimistic,
      ];
      for (const s of list) {
        rows.push([
          "Detailed Scenario (Monthly)",
          s.label,
          `Customers ${s.estimatedCustomers} | Rev $${s.monthlyRevenueUsd} | Gross $${s.grossProfitMonthlyUsd} | OpEx $${s.operatingExpensesMonthlyUsd} | Mkt $${s.marketingExpensesMonthlyUsd} | Net $${s.netProfitMonthlyUsd}`,
          `ARPU $${s.arpuMonthlyUsd}/mo | GM ${s.grossMarginPct}% | BE Customers: ${s.breakEvenCustomers} | BE Months: ${s.breakEvenMonths ?? "Not reached"}`,
        ]);
      }
    }

    for (const [scenarioName, s] of Object.entries(finance.scenarios)) {
      rows.push([
        "Scenario (Year 1)",
        scenarioName,
        `Y1 Rev $${s.year1RevenueUsd} | Y1 Net $${s.year1NetUsd}`,
        `End Customers: ${s.endMonthCustomers} — ${s.keyAssumptions}`,
      ]);
    }
  }

  const csvContent = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, `${slugify(title)}-v${details.startup.currentVersion ?? 1}-metrics.csv`);
}

export async function downloadPdfReport(details: StartupDetailsResponse): Promise<void> {
  const title = details.startup.briefJson?.startupTitle || "Startup Intelligence Report";
  const version = details.startup.currentVersion ?? 1;
  const response = await fetch(`/api/startup/${encodeURIComponent(details.startup.id)}/pdf`, {
    method: "GET",
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    let message = `Failed to export PDF (HTTP ${response.status})`;
    try {
      const parsed = JSON.parse(errText) as { error?: string };
      if (parsed.error) message = parsed.error;
    } catch {
      if (errText) message = errText;
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  triggerDownload(blob, `${slugify(title)}-v${version}-report.pdf`);
}
