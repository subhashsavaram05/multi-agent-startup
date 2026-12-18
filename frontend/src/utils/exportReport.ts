import { jsPDF } from "jspdf";
import { fetchMarkdownReport } from "../api/client";
import type {
  CustomerResearchOutput,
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

export function downloadPdfReport(details: StartupDetailsResponse): void {
  const report = details.report;
  const title = details.startup.briefJson?.startupTitle || "Startup Intelligence Report";
  const version = details.startup.currentVersion ?? 1;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 54;
    }
  };

  const addHeading = (text: string) => {
    ensureSpace(34);
    y += 10;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(53, 82, 17);
    doc.text(text, margin, y);
    y += 16;
    doc.setDrawColor(207, 224, 184);
    doc.line(margin, y - 10, pageWidth - margin, y - 10);
  };

  const addParagraph = (text: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    for (const line of lines) {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 14;
    }
    y += 4;
  };

  // Title banner
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(17, 19, 18);
  doc.text(`NextGents — ${title}`, margin, y);
  y += 20;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(90, 99, 83);
  doc.text(
    `Version ${version}  |  Generated: ${new Date(details.startup.updatedAt).toLocaleString()}  |  Status: ${details.startup.status.toUpperCase()}`,
    margin,
    y
  );
  y += 18;

  if (!report) {
    const singleAgent =
      details.startup.selectedAgent !== "coordinator"
        ? details.agents.find(
            (a) => a.agentKey === details.startup.selectedAgent && a.outputJson
          )
        : details.agents.find((a) => a.outputJson);

    if (!singleAgent?.outputJson) {
      addParagraph("Report is not yet available.");
      doc.save(`${slugify(title)}-v${version}-report.pdf`);
      return;
    }

    addHeading(`${singleAgent.agentName} — Focused Report`);
    addParagraph(`Startup Idea: ${details.startup.idea}`);

    const formatLabel = (key: string) =>
      key
        .replace(/([A-Z])/g, " $1")
        .replace(/_/g, " ")
        .replace(/^./, (ch) => ch.toUpperCase())
        .trim();

    const writeValue = (value: unknown, indent = ""): void => {
      if (value === null || value === undefined || value === "") return;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        addParagraph(`${indent}${String(value)}`);
        return;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item && typeof item === "object") {
            const summary = Object.entries(item as Record<string, unknown>)
              .filter(([, v]) => v !== null && v !== undefined && v !== "")
              .map(
                ([k, v]) =>
                  `${formatLabel(k)}: ${Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v)}`
              )
              .join(" | ");
            if (summary) addParagraph(`${indent}- ${summary}`);
          } else if (item !== null && item !== undefined) {
            addParagraph(`${indent}- ${String(item)}`);
          }
        }
        return;
      }
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (!indent) {
          addHeading(formatLabel(k));
          writeValue(v, "  ");
        } else if (v && typeof v === "object" && !Array.isArray(v)) {
          addParagraph(`${indent}${formatLabel(k)}:`);
          writeValue(v, `${indent}  `);
        } else if (Array.isArray(v)) {
          addParagraph(`${indent}${formatLabel(k)}:`);
          writeValue(v, `${indent}  `);
        } else if (v !== null && v !== undefined && v !== "") {
          addParagraph(`${indent}${formatLabel(k)}: ${String(v)}`);
        }
      }
    };

    writeValue(singleAgent.outputJson);
    doc.save(`${slugify(title)}-${slugify(singleAgent.agentName)}-v${version}.pdf`);
    return;
  }

  const textSections: Array<[string, string]> = [
    ["1. Executive Summary", report.executiveSummary],
    ["2. Startup Idea Overview", report.startupIdeaOverview],
    ["3. Problem and Proposed Solution", report.problemAndProposedSolution],
    ["4. Market Research", report.marketResearch],
    [
      "5. TAM, SAM, and SOM",
      `TAM: $${report.tamSamSom.tamUsdMillions}M | SAM: $${report.tamSamSom.samUsdMillions}M | SOM: $${report.tamSamSom.somUsdMillions}M\n${report.tamSamSom.narrative}\nNote: ${report.tamSamSom.confidenceNote}`,
    ],
    ["6. Competitor Analysis", report.competitorAnalysis],
    ["7. Customer Personas", report.customerPersonas],
    ["8. Customer Pain Points", report.customerPainPoints],
    ["9. Product and MVP Blueprint", report.productAndMvpBlueprint],
    ["10. Prototype Concept", report.prototypeConcept],
    ["11. Technology and Operations Plan", report.technologyAndOperationsPlan],
    ["12. Sales and Marketing Strategy", report.salesAndMarketingStrategy],
    ["13. Revenue Model", report.revenueModel],
    ["14. Financial Analysis", report.financialAnalysis],
    ["15. Break-Even Analysis", report.breakEvenAnalysis],
  ];

  for (const [heading, body] of textSections) {
    addHeading(heading);
    addParagraph(body);
  }

  addHeading("16. SWOT Analysis");
  addParagraph(`Strengths: ${report.swotAnalysis.strengths.join("; ")}`);
  addParagraph(`Weaknesses: ${report.swotAnalysis.weaknesses.join("; ")}`);
  addParagraph(`Opportunities: ${report.swotAnalysis.opportunities.join("; ")}`);
  addParagraph(`Threats: ${report.swotAnalysis.threats.join("; ")}`);

  addHeading("17. Risk Assessment");
  addParagraph(
    `Overall Risk Level: ${report.riskAssessment.overallRiskLevel} — ${report.riskAssessment.summary}`
  );
  for (const r of report.riskAssessment.topRisks) {
    addParagraph(
      `- [${r.category}] ${r.title} (Likelihood ${r.likelihood}/10, Impact ${r.impact}/10): ${r.mitigation}`
    );
  }

  addHeading("18. Growth Opportunities");
  for (const opp of report.growthOpportunities) {
    addParagraph(`- ${opp}`);
  }

  addHeading("19. Startup Validation Score");
  const vs = report.startupValidationScore;
  addParagraph(`Overall Validation Score: ${vs.overallScore}/100 (${vs.verdictLabel})`);
  addParagraph(
    `Market Opportunity: ${vs.criteria.marketOpportunity.score}/100 | Customer Problem: ${vs.criteria.customerProblemStrength.score}/100 | Product Feasibility: ${vs.criteria.productFeasibility.score}/100 | Differentiation: ${vs.criteria.competitiveDifferentiation.score}/100 | Revenue Potential: ${vs.criteria.revenuePotential.score}/100 | Financial Viability: ${vs.criteria.financialViability.score}/100 | Execution Feasibility: ${vs.criteria.executionDifficulty.score}/100`
  );
  addParagraph(`Disclaimer: ${vs.disclaimer}`);

  addHeading("20. Final Coordinator Recommendations");
  addParagraph(report.finalCoordinatorRecommendations.synthesisNarrative);
  for (const rec of report.finalCoordinatorRecommendations.prioritizedActions) {
    addParagraph(`${rec.priority}. [${rec.ownerFocus}] ${rec.action} — ${rec.rationale}`);
  }

  addHeading("21. Step-by-Step Execution Roadmap");
  for (const step of report.executionRoadmap) {
    addParagraph(
      `Step ${step.stepNumber}: ${step.phaseTitle} (${step.timeframe}) — Objectives: ${step.objectives.join("; ")} | Gate: ${step.validationGate}`
    );
  }

  // Extended Strategic Sections
  const market = details.agents.find((a) => a.agentKey === "market_research")?.outputJson as
    | MarketResearchOutput
    | undefined;
  const customer = details.agents.find((a) => a.agentKey === "customer_research")?.outputJson as
    | CustomerResearchOutput
    | undefined;
  const finance = details.agents.find((a) => a.agentKey === "financial_risk")?.outputJson as
    | FinancialRiskOutput
    | undefined;

  if (report.competitorGapSummary || market?.competitorGapAnalysis) {
    addHeading("Appendix A: Competitor Gap Analysis");
    if (report.competitorGapSummary) addParagraph(report.competitorGapSummary);
    const gap = market?.competitorGapAnalysis;
    if (gap) {
      if (!report.competitorGapSummary) addParagraph(gap.overview);
      for (const item of gap.marketGaps) {
        addParagraph(`- Gap: ${item.gapTitle} — ${item.description} (${item.opportunitySizeNote})`);
      }
      for (const feat of gap.differentiatingFeatures) {
        addParagraph(`- [${feat.priority}] ${feat.feature} (solves: ${feat.solvesGap})`);
      }
    }
  }

  if (report.scenarioAnalysisSummary || finance?.detailedScenarioAnalysis) {
    addHeading("Appendix B: Financial Scenario Analysis");
    if (report.scenarioAnalysisSummary) addParagraph(report.scenarioAnalysisSummary);
    const dsa = finance?.detailedScenarioAnalysis;
    if (dsa) {
      addParagraph(`Note: ${dsa.methodologyDisclaimer}`);
      for (const s of [dsa.optimistic, dsa.realistic, dsa.pessimistic]) {
        addParagraph(
          `${s.label}: ${s.estimatedCustomers} customers | Rev $${s.monthlyRevenueUsd.toLocaleString()}/mo | Gross Profit $${s.grossProfitMonthlyUsd.toLocaleString()}/mo | OpEx $${s.operatingExpensesMonthlyUsd.toLocaleString()}/mo | Marketing $${s.marketingExpensesMonthlyUsd.toLocaleString()}/mo | Net $${s.netProfitMonthlyUsd.toLocaleString()}/mo | Break-Even: ${s.breakEvenCustomers} customers (${s.breakEvenMonths !== null ? `${s.breakEvenMonths} mo` : "Not reached"})`
        );
      }
      for (const rec of dsa.recommendations) {
        addParagraph(`- ${rec}`);
      }
    }
  }

  if (report.ideaValidationSummary || customer?.startupIdeaValidation) {
    addHeading("Appendix C: Startup Idea Validation");
    if (report.ideaValidationSummary) addParagraph(report.ideaValidationSummary);
    const val = customer?.startupIdeaValidation;
    if (val) {
      addParagraph(`Verdict: ${val.genuineProblemAssessment.verdict} — ${val.genuineProblemAssessment.summary}`);
      addParagraph(`Evidence Notice: ${val.genuineProblemAssessment.evidenceDisclaimer}`);
      addParagraph(`Problem-Solution Fit: ${val.problemSolutionFit.fitRating} — ${val.problemSolutionFit.summary}`);
      for (const g of val.evidenceGaps) {
        addParagraph(`- Evidence Gap: ${g.gap} — How to gather: ${g.howToGatherEvidence}`);
      }
    }
  }

  if (details.versions && details.versions.length > 0) {
    addHeading("Appendix D: Version History");
    for (const v of details.versions) {
      addParagraph(
        `v${v.versionNumber} (${new Date(v.createdAt).toLocaleString()}): ${v.changeSummary}${v.validationScore !== null ? ` | Score: ${v.validationScore}/100` : ""} | Regenerated: ${v.affectedAgents.join(", ") || "None"} | Preserved: ${v.preservedAgents.join(", ") || "None"}`
      );
    }
  }

  if (report.limitationsNotice) {
    addHeading("Methodological Limitations");
    addParagraph(report.limitationsNotice);
  }

  doc.save(`${slugify(title)}-v${version}-report.pdf`);
}
