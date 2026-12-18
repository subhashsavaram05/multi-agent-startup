import { jsPDF } from "jspdf";
import type {
  FinancialRiskOutput,
  MarketResearchOutput,
  StartupDetailsResponse,
} from "../types/analysis";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48) || "nextgents-analysis";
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

export function downloadJsonReport(details: StartupDetailsResponse): void {
  const title = details.startup.briefJson?.startupTitle || "startup-analysis";
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: "NextGents AI Startup Intelligence Platform",
    startup: details.startup,
    agents: details.agents,
    consolidatedReport: details.report,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  triggerDownload(blob, `${slugify(title)}-analysis.json`);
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
    details.startup.createdAt,
  ]);

  if (details.report) {
    const vs = details.report.startupValidationScore;
    rows.push(["Validation Score", "Overall Score", String(vs.overallScore), vs.verdictLabel]);
    const criteriaEntries: Array<[string, { score: number; weightPct: number; explanation: string }]> =
      [
        ["Market Opportunity", vs.criteria.marketOpportunity],
        ["Customer Problem Strength", vs.criteria.customerProblemStrength],
        ["Product Feasibility", vs.criteria.productFeasibility],
        ["Competitive Differentiation", vs.criteria.competitiveDifferentiation],
        ["Revenue Potential", vs.criteria.revenuePotential],
        ["Financial Viability", vs.criteria.financialViability],
        ["Execution Difficulty", vs.criteria.executionDifficulty],
      ];
    for (const [label, c] of criteriaEntries) {
      rows.push(["Validation Criterion", label, `${c.score}/100 (Weight ${c.weightPct}%)`, c.explanation]);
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
        `Presence ${comp.marketPresenceScore}/100 | Differentiation ${comp.differentiationScore}/100`,
        `${comp.pricingModel} — ${comp.confidenceNote}`,
      ]);
    }
  }

  const finAgent = details.agents.find((a) => a.agentKey === "financial_risk");
  const finance = finAgent?.outputJson as FinancialRiskOutput | undefined;
  if (finance) {
    rows.push(["Financials", "Initial Investment (USD)", String(finance.initialInvestmentUsd), "Modeled assumption"]);
    rows.push(["Financials", "CAC (USD)", String(finance.unitEconomics.cacUsd), finance.unitEconomics.calculationNotes]);
    rows.push(["Financials", "LTV (USD)", String(finance.unitEconomics.ltvUsd), `LTV:CAC ${finance.unitEconomics.ltvCacRatio}x`]);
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

    for (const [scenarioName, s] of Object.entries(finance.scenarios)) {
      rows.push([
        "Scenario",
        scenarioName,
        `Y1 Rev $${s.year1RevenueUsd} | Y1 Net $${s.year1NetUsd}`,
        `End Customers: ${s.endMonthCustomers} — ${s.keyAssumptions}`,
      ]);
    }
  }

  const csvContent = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, `${slugify(title)}-metrics.csv`);
}

export function downloadPdfReport(details: StartupDetailsResponse): void {
  const report = details.report;
  const market = details.agents.find((a) => a.agentKey === "market_research")?.outputJson as
    | MarketResearchOutput
    | undefined;
  const customer = details.agents.find((a) => a.agentKey === "customer_research")?.outputJson as
    | { personas?: Array<{ role: string; demographics: string; goals: string[] }> }
    | undefined;
  const product = details.agents.find((a) => a.agentKey === "product_operations")?.outputJson as
    | {
        uniqueValueProposition?: string;
        coreFeatures?: Array<{ name: string; priority: string; description: string }>;
        developmentRoadmap?: Array<{
          phase: string;
          duration: string;
          milestone: string;
          deliverables: string[];
        }>;
        technologyRequirements?: {
          frontend: string;
          backend: string;
          dataAndAi: string;
          infrastructure: string;
          thirdPartyIntegrations: string[];
        };
      }
    | undefined;
  const sales = details.agents.find((a) => a.agentKey === "sales_marketing")?.outputJson as
    | {
        brandVoice?: string;
        brandPositioning?: string;
        primaryBuyerPersonaSummary?: string;
        salesChannels?: Array<{
          channel: string;
          role: string;
          priority: number;
          expectedEfficiency: string;
          estimatedCacLabel?: string;
        }>;
      }
    | undefined;
  const finance = details.agents.find((a) => a.agentKey === "financial_risk")?.outputJson as
    | FinancialRiskOutput
    | undefined;

  const title = details.startup.briefJson?.startupTitle || "Startup Intelligence Report";
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 56;

  const fmtUsd = (val: number) => {
    const abs = Math.abs(val);
    const sign = val < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
    return `${sign}$${Math.round(abs).toLocaleString()}`;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 54;
    }
  };

  const addSectionHeader = (heading: string, agentTag: string) => {
    ensureSpace(44);
    y += 14;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(17, 19, 18);
    doc.text(heading, margin, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(59, 89, 20);
    doc.text(agentTag.toUpperCase(), pageWidth - margin, y, { align: "right" });
    y += 10;
    doc.setDrawColor(207, 224, 184);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addSubLabel = (label: string) => {
    ensureSpace(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(90, 99, 83);
    doc.text(label.toUpperCase(), margin, y);
    y += 13;
  };

  const addParagraph = (text: string, opts?: { boldPrefix?: string; indent?: number }) => {
    const indent = opts?.indent ?? 0;
    const width = contentWidth - indent;
    const full = opts?.boldPrefix ? `${opts.boldPrefix}${text}` : text;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(40, 48, 34);
    const lines = doc.splitTextToSize(full, width) as string[];
    for (const line of lines) {
      ensureSpace(13);
      doc.text(line, margin + indent, y);
      y += 13;
    }
    y += 4;
  };

  // Title banner
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(17, 19, 18);
  doc.text(`NextGents - ${title}`, margin, y);
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 99, 83);
  doc.text(
    `Generated: ${new Date(details.startup.updatedAt).toLocaleString()}  |  Status: ${details.startup.status.toUpperCase()}`,
    margin,
    y
  );
  y += 14;

  if (!report && !market && !product && !sales && !finance) {
    addParagraph("Consolidated report is not yet available.");
    doc.save(`${slugify(title)}-report.pdf`);
    return;
  }

  // 1. Market Research & Competitive Landscape
  addSectionHeader("1. Market Research & Competitive Landscape", "Research Agent");
  const tam = market?.marketSize.tam.valueLabel ?? (report ? `$${report.tamSamSom.tamUsdMillions}M` : "N/A");
  const sam = market?.marketSize.sam.valueLabel ?? (report ? `$${report.tamSamSom.samUsdMillions}M` : "N/A");
  const som = market?.marketSize.som.valueLabel ?? (report ? `$${report.tamSamSom.somUsdMillions}M` : "N/A");
  const cagr = market ? `${market.growthPotential.cagrEstimatePct}%` : "N/A";
  addParagraph(`TAM: ${tam}   |   SAM: ${sam}   |   SOM (3-Yr Target): ${som}   |   Projected CAGR: ${cagr}`);
  if (market?.marketTrends.length) {
    addSubLabel("Key Market Trends");
    for (const t of market.marketTrends.slice(0, 4)) {
      addParagraph(`- ${t.trend}`, { indent: 6 });
    }
  }
  if (market?.competitors.length) {
    addSubLabel("Competitive Landscape");
    for (const c of market.competitors.slice(0, 5)) {
      const gap = c.opportunityGap || c.weaknesses.slice(0, 2).join("; ");
      addParagraph(
        `${c.name} | Positioning: ${c.positioning} | Strength: ${c.strengths[0] ?? "N/A"} | Opportunity Gap: ${gap}`,
        { indent: 6 }
      );
    }
  }

  // 2. Product & MVP Execution Plan
  addSectionHeader("2. Product & MVP Execution Plan", "Product Agent");
  if (product?.uniqueValueProposition) {
    addParagraph(product.uniqueValueProposition, { boldPrefix: "Core Value Proposition: " });
  }
  if (product?.coreFeatures?.length) {
    addSubLabel("Prioritized MVP Features");
    for (const f of product.coreFeatures.slice(0, 6)) {
      const code = f.priority === "Must-Have MVP" ? "P0" : f.priority === "Phase 2" ? "P1" : "P2";
      addParagraph(`[${code}] ${f.name}: ${f.description}`, { indent: 6 });
    }
  }
  if (product?.developmentRoadmap?.length) {
    addSubLabel("Execution Roadmap");
    for (const p of product.developmentRoadmap.slice(0, 3)) {
      addParagraph(`${p.phase} (${p.duration}) - ${p.milestone}: ${p.deliverables.join("; ")}`, {
        indent: 6,
      });
    }
  }
  if (product?.technologyRequirements) {
    const tr = product.technologyRequirements;
    const stack = [tr.frontend, tr.backend, tr.dataAndAi, tr.infrastructure, ...tr.thirdPartyIntegrations]
      .filter((s) => s && !/^(none|n\/a)$/i.test(s.trim()))
      .join(" · ");
    if (stack) addParagraph(stack, { boldPrefix: "Recommended Stack: " });
  }

  // 3. Branding & Go-To-Market Strategy
  addSectionHeader("3. Branding & Go-To-Market Strategy", "Marketing Agent");
  if (sales?.brandVoice || sales?.brandPositioning) {
    addParagraph(sales.brandVoice || sales.brandPositioning || "", { boldPrefix: "Brand Voice: " });
  }
  const persona0 = customer?.personas?.[0];
  const personaSummary =
    sales?.primaryBuyerPersonaSummary ||
    (persona0 ? `${persona0.role} (${persona0.demographics})` : details.startup.briefJson?.inferredTargetCustomer);
  if (personaSummary) {
    addParagraph(personaSummary, { boldPrefix: "Primary Buyer Persona: " });
  }
  if (sales?.salesChannels?.length) {
    addSubLabel("Acquisition Channels");
    const channels = [...sales.salesChannels].sort((a, b) => a.priority - b.priority).slice(0, 3);
    for (const ch of channels) {
      const cac =
        ch.estimatedCacLabel ||
        (finance?.unitEconomics.cacUsd ? `${fmtUsd(finance.unitEconomics.cacUsd)} (blended est.)` : ch.expectedEfficiency);
      addParagraph(`${ch.channel}: ${ch.role} (Est. CAC: ${cac})`, { indent: 6 });
    }
  }

  // 4. Financial Projections & Seed Allocation
  addSectionHeader("4. Financial Projections & Seed Allocation", "Financial Agent");
  if (finance) {
    const runway = finance.projectedRunwayMonths ? `${Math.round(finance.projectedRunwayMonths)} mo` : "Modeled";
    addParagraph(
      `Target Seed Ask: ${fmtUsd(finance.initialInvestmentUsd)}   |   Projected Runway: ${runway}   |   Target LTV:CAC: ${Number(finance.unitEconomics.ltvCacRatio).toFixed(1)}x   |   Gross Margin: ${Math.round(finance.pricingAssumptions.grossMarginPct)}%`
    );
    const milestones = [1, 3, 6, 9, 12]
      .map((m) => finance.monthlyProjections12M.find((r) => r.month === m))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    if (milestones.length) {
      addSubLabel("Monthly Revenue vs. Burn (USD)");
      addParagraph(
        milestones
          .map((m) => `M${m.month}: Rev ${fmtUsd(m.revenueUsd)} / Burn ${fmtUsd(m.expensesUsd)}`)
          .join("   |   "),
        { indent: 6 }
      );
    }
    if (finance.startupCosts.length) {
      addSubLabel("Seed Budget Allocation");
      const totals = new Map<string, number>();
      for (const c of finance.startupCosts) {
        totals.set(c.category, (totals.get(c.category) ?? 0) + c.amountUsd);
      }
      const grand = Math.max(1, Array.from(totals.values()).reduce((s, v) => s + v, 0));
      for (const [cat, amt] of Array.from(totals.entries()).sort((a, b) => b[1] - a[1])) {
        addParagraph(`${cat}: ${Math.round((amt / grand) * 100)}% (${fmtUsd(amt)})`, { indent: 6 });
      }
    }
  }

  // 5. Coordinator Recommendations & 30-Day Action Plan
  addSectionHeader("5. Coordinator Recommendations & 30-Day Action Plan", "Coordinator Agent");
  if (report) {
    addSubLabel("Strategic Priorities");
    for (const [idx, rec] of report.finalCoordinatorRecommendations.prioritizedActions.slice(0, 3).entries()) {
      addParagraph(`${idx + 1}. ${rec.action}`, { indent: 6 });
    }
    const checklist =
      report.finalCoordinatorRecommendations.thirtyDayChecklist?.length
        ? report.finalCoordinatorRecommendations.thirtyDayChecklist.slice(0, 3)
        : report.executionRoadmap.flatMap((s) => s.objectives).slice(0, 3);
    if (checklist.length) {
      addSubLabel("Next 30-Day Execution Checklist");
      for (const item of checklist) {
        addParagraph(`[ ] ${item}`, { indent: 6 });
      }
    }
    if (report.riskAssessment.topRisks.length) {
      addSubLabel("Risk & Mitigation Matrix");
      for (const r of report.riskAssessment.topRisks.slice(0, 4)) {
        addParagraph(`${r.title} - Mitigation: ${r.mitigation}`, { indent: 6 });
      }
    }

    // Concise Appendix: Validation Score & Limitations
    addSectionHeader("Appendix: Validation Score & Limitations", "Coordinator Agent");
    const vs = report.startupValidationScore;
    addParagraph(`Overall Validation Score: ${vs.overallScore}/100 (${vs.verdictLabel})`);
    addParagraph(vs.disclaimer);
    if (report.limitationsNotice) {
      addParagraph(report.limitationsNotice, { boldPrefix: "Methodological Limitations: " });
    }
  }

  doc.save(`${slugify(title)}-report.pdf`);
}
