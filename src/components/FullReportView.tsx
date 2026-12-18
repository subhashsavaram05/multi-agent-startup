import React, { useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Megaphone,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import type {
  CustomerResearchOutput,
  FinancialRiskOutput,
  MarketResearchOutput,
  ProductOperationsOutput,
  SalesMarketingOutput,
  StartupDetailsResponse,
} from "../types/analysis";
import {
  downloadCsvReport,
  downloadJsonReport,
  downloadPdfReport,
} from "../utils/exportReport";

interface FullReportViewProps {
  details: StartupDetailsResponse;
}

interface ReportSectionItem {
  id: number;
  title: string;
  content: React.ReactNode;
}

interface AllocationRow {
  category: string;
  amountUsd: number;
  percentage: number;
}

function formatUsdCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    const num = abs / 1_000_000;
    return `${sign}$${Number.isInteger(num) ? num : num.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const num = abs / 1_000;
    return `${sign}$${Number.isInteger(num) ? num : num.toFixed(1)}K`;
  }
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

function formatUsdMillions(millions: number): string {
  if (millions >= 1000) return `$${(millions / 1000).toFixed(1)}B`;
  if (millions >= 1) {
    return `$${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`;
  }
  if (millions > 0) return `$${Math.round(millions * 1000)}K`;
  return "$0";
}

function splitMetricLabel(raw: string): { main: string; note: string | null } {
  const trimmed = raw.trim();
  const parenIdx = trimmed.indexOf("(");
  if (parenIdx > 0 && trimmed.endsWith(")")) {
    return {
      main: trimmed.slice(0, parenIdx).trim(),
      note: trimmed.slice(parenIdx + 1, -1).trim() || null,
    };
  }
  return { main: trimmed, note: null };
}

function computeRunwayMonths(finance: FinancialRiskOutput): number | null {
  if (
    typeof finance.projectedRunwayMonths === "number" &&
    Number.isFinite(finance.projectedRunwayMonths) &&
    finance.projectedRunwayMonths > 0
  ) {
    return Math.round(finance.projectedRunwayMonths);
  }
  const initial = finance.initialInvestmentUsd;
  if (initial <= 0) return null;

  const months = finance.monthlyProjections12M;
  const deficitMonths = months.filter((m) => m.expensesUsd > m.revenueUsd);
  const avgNetBurn =
    deficitMonths.length > 0
      ? deficitMonths.reduce((s, m) => s + (m.expensesUsd - m.revenueUsd), 0) /
        deficitMonths.length
      : months.length > 0
      ? months.reduce((s, m) => s + m.expensesUsd, 0) / months.length
      : finance.monthlyOperatingExpenses.reduce((s, e) => s + e.monthlyUsd, 0);

  if (avgNetBurn <= 0) return null;
  return Math.max(1, Math.min(48, Math.round(initial / avgNetBurn)));
}

function buildSeedAllocation(finance: FinancialRiskOutput): AllocationRow[] {
  const items = finance.startupCosts.filter((c) => c.amountUsd > 0);
  if (items.length === 0) return [];

  const byCategory = new Map<string, number>();
  for (const item of items) {
    const key = (item.category || item.item || "General").trim();
    byCategory.set(key, (byCategory.get(key) ?? 0) + item.amountUsd);
  }

  let grouped: Array<{ category: string; amountUsd: number }>;
  if (byCategory.size <= 1 && items.length > 1) {
    grouped = items.map((i) => ({ category: i.item.trim(), amountUsd: i.amountUsd }));
  } else {
    grouped = Array.from(byCategory.entries()).map(([category, amountUsd]) => ({
      category,
      amountUsd,
    }));
  }

  grouped.sort((a, b) => b.amountUsd - a.amountUsd);

  if (grouped.length > 5) {
    const head = grouped.slice(0, 4);
    const tailSum = grouped.slice(4).reduce((s, g) => s + g.amountUsd, 0);
    grouped = [...head, { category: "Operations & Contingency", amountUsd: tailSum }];
  }

  const total = grouped.reduce((s, g) => s + g.amountUsd, 0);
  if (total <= 0) return [];

  // Largest-remainder rounding so percentages sum cleanly to 100%
  const rawShares = grouped.map((g) => (g.amountUsd / total) * 100);
  const floors = rawShares.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((s, v) => s + v, 0);
  const order = rawShares
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    floors[order[k % order.length].i] += 1;
  }

  return grouped.map((g, idx) => ({
    category: g.category,
    amountUsd: Math.round(g.amountUsd),
    percentage: floors[idx],
  }));
}

function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const ch of value) {
    if (ch === "(") depth++;
    else if (ch === ")" && depth > 0) depth--;
    if ((ch === "," || ch === ";") && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function buildStackTags(tech: ProductOperationsOutput["technologyRequirements"]): string[] {
  const rawEntries = [
    tech.frontend,
    tech.backend,
    tech.dataAndAi,
    tech.infrastructure,
    ...tech.thirdPartyIntegrations,
  ];
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const entry of rawEntries) {
    const cleaned = (entry || "").trim();
    if (!cleaned || /^(none|n\/a|not required|tbd)$/i.test(cleaned)) continue;
    const segments = cleaned.length > 44 ? splitTopLevel(cleaned) : [cleaned];
    for (const seg of segments) {
      const normalized = seg.replace(/\.$/, "").trim();
      if (!normalized || normalized.length < 2) continue;
      const key = normalized.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tags.push(normalized);
      if (tags.length >= 8) return tags;
    }
  }
  return tags;
}

function priorityTag(priority: ProductOperationsOutput["coreFeatures"][number]["priority"]): {
  code: string;
  rank: number;
  className: string;
} {
  if (priority === "Must-Have MVP") {
    return { code: "P0", rank: 0, className: "bg-[#466619] text-white" };
  }
  if (priority === "Phase 2") {
    return { code: "P1", rank: 1, className: "bg-[#E4EED5] text-[#2F4A0E]" };
  }
  return { code: "P2", rank: 2, className: "bg-[#EEF2E8] text-[#55604E]" };
}

function pickMilestoneMonths(finance: FinancialRiskOutput) {
  const sorted = [...finance.monthlyProjections12M].sort((a, b) => a.month - b.month);
  if (sorted.length <= 5) return sorted;
  const targets = [1, 3, 6, 9, 12];
  const picked = targets
    .map((m) => sorted.find((row) => row.month === m))
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
  return picked.length >= 3 ? picked : sorted.slice(0, 5);
}

const SectionCardHeader: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  agentLabel: string;
}> = ({ icon: Icon, title, agentLabel }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EEDC] pb-5">
    <div className="flex items-center gap-3.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D8E5C4] bg-[#F5F9EE] text-[#466619]">
        <Icon className="h-4 w-4" />
      </div>
      <h2 className="font-display text-lg font-bold tracking-tight text-[#111312] sm:text-xl">
        {title}
      </h2>
    </div>
    <span className="rounded-full border border-[#D4E2C0] bg-[#F3F8EB] px-3 py-1 text-xs font-semibold text-[#3B5914]">
      {agentLabel}
    </span>
  </div>
);

const AllocationProgressBar: React.FC<{
  percentage: number;
  gradientId: string;
  label: string;
}> = ({ percentage, gradientId, label }) => {
  const clamped = Math.min(100, Math.max(2, percentage));
  return (
    <svg
      viewBox="0 0 100 4"
      preserveAspectRatio="none"
      className="h-2 w-full overflow-hidden rounded-full"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2D4211" />
          <stop offset="100%" stopColor="#6E9432" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="4" rx="2" fill="#EAF0E2" />
      <rect x="0" y="0" width={clamped} height="4" rx="2" fill={`url(#${gradientId})`} />
    </svg>
  );
};

export const FullReportView: React.FC<FullReportViewProps> = ({ details }) => {
  const { startup, agents, report } = details;
  const gradientPrefix = useId();
  const [hoveredMilestone, setHoveredMilestone] = useState<number | null>(null);
  const [showAllFeatures, setShowAllFeatures] = useState(false);
  const [showAppendix, setShowAppendix] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set([1]));

  const market =
    (agents.find((a) => a.agentKey === "market_research")?.outputJson as MarketResearchOutput) ??
    null;
  const customer =
    (agents.find((a) => a.agentKey === "customer_research")?.outputJson as CustomerResearchOutput) ??
    null;
  const product =
    (agents.find((a) => a.agentKey === "product_operations")?.outputJson as ProductOperationsOutput) ??
    null;
  const sales =
    (agents.find((a) => a.agentKey === "sales_marketing")?.outputJson as SalesMarketingOutput) ??
    null;
  const finance =
    (agents.find((a) => a.agentKey === "financial_risk")?.outputJson as FinancialRiskOutput) ??
    null;

  const sortedFeatures = useMemo(() => {
    if (!product) return [];
    return [...product.coreFeatures].sort(
      (a, b) => priorityTag(a.priority).rank - priorityTag(b.priority).rank
    );
  }, [product]);

  const stackTags = useMemo(
    () => (product ? buildStackTags(product.technologyRequirements) : []),
    [product]
  );

  const allocationRows = useMemo(
    () => (finance ? buildSeedAllocation(finance) : []),
    [finance]
  );

  const milestoneMonths = useMemo(
    () => (finance ? pickMilestoneMonths(finance) : []),
    [finance]
  );

  if (!report && !market && !product && !sales && !finance) {
    return (
      <div className="rounded-2xl border border-[#D4E2C0] bg-white p-8 text-center text-sm text-[#5A6353]">
        Consolidated output report is not available for this run.
      </div>
    );
  }

  // Section 1: Market Research KPIs
  const tamMetric = splitMetricLabel(
    market?.marketSize.tam.valueLabel ||
      (report ? formatUsdMillions(report.tamSamSom.tamUsdMillions) : "Unavailable")
  );
  const samMetric = splitMetricLabel(
    market?.marketSize.sam.valueLabel ||
      (report ? formatUsdMillions(report.tamSamSom.samUsdMillions) : "Unavailable")
  );
  const somMetric = splitMetricLabel(
    market?.marketSize.som.valueLabel ||
      (report ? formatUsdMillions(report.tamSamSom.somUsdMillions) : "Unavailable")
  );
  const cagrDisplay = market
    ? `${market.growthPotential.cagrEstimatePct}%`
    : "Unavailable";
  const marketTrends = market?.marketTrends.slice(0, 4) ?? [];
  const competitors = market?.competitors.slice(0, 5) ?? [];

  // Section 2: Product & MVP
  const valueProp =
    product?.uniqueValueProposition ||
    report?.problemAndProposedSolution ||
    startup.briefJson?.proposedOffering ||
    "";
  const visibleFeatures = showAllFeatures ? sortedFeatures : sortedFeatures.slice(0, 4);
  const roadmapPhases =
    product && product.developmentRoadmap.length > 0
      ? product.developmentRoadmap.slice(0, 3).map((p, idx) => ({
          key: `${p.phase}-${idx}`,
          timeframe: p.duration,
          title: /^(step|phase)\s/i.test(p.phase) ? p.phase : `Phase ${idx + 1}: ${p.phase}`,
          summary: p.milestone,
          bullets: p.deliverables.slice(0, 4),
        }))
      : (report?.executionRoadmap ?? []).slice(0, 3).map((s) => ({
          key: `step-${s.stepNumber}`,
          timeframe: s.timeframe,
          title: `Step ${s.stepNumber}: ${s.phaseTitle}`,
          summary: s.validationGate,
          bullets: s.objectives.slice(0, 4),
        }));

  // Section 3: Branding & GTM
  const brandVoiceText =
    sales?.brandVoice ||
    sales?.brandPositioning ||
    report?.salesAndMarketingStrategy ||
    "";
  const primaryPersona = customer?.personas[0] ?? null;
  const buyerPersonaText =
    sales?.primaryBuyerPersonaSummary ||
    (primaryPersona
      ? `${primaryPersona.role} (${primaryPersona.demographics}) seeking ${primaryPersona.goals
          .slice(0, 2)
          .map((g) => g.replace(/\.$/, ""))
          .join(" and ")}.`
      : startup.briefJson?.inferredTargetCustomer ||
        startup.targetCustomer ||
        report?.customerPersonas ||
        "");
  const topChannels = sales
    ? [...sales.salesChannels].sort((a, b) => a.priority - b.priority).slice(0, 3)
    : [];

  // Section 4: Financials
  const runwayMonths = finance ? computeRunwayMonths(finance) : null;
  const maxBarValue = Math.max(
    1,
    ...milestoneMonths.flatMap((m) => [m.revenueUsd, m.expensesUsd])
  );

  // Section 5: Coordinator Recommendations & 30-Day Action Plan
  const strategicPriorities = report
    ? [...report.finalCoordinatorRecommendations.prioritizedActions]
        .sort((a, b) => a.priority - b.priority)
        .slice(0, 3)
    : [];
  const checklistItems = (() => {
    const explicit = report?.finalCoordinatorRecommendations.thirtyDayChecklist?.filter(
      (item) => item.trim().length > 0
    );
    if (explicit && explicit.length > 0) return explicit.slice(0, 3);
    const roadmapObjs =
      report?.executionRoadmap.flatMap((s) => s.objectives).filter((o) => o.trim().length > 0) ??
      [];
    return roadmapObjs.slice(0, 3);
  })();
  const riskCards = (() => {
    if (report && report.riskAssessment.topRisks.length > 0) {
      return report.riskAssessment.topRisks.slice(0, 4).map((r) => ({
        title: r.title,
        mitigation: r.mitigation,
      }));
    }
    const fallback = [
      ...(finance?.businessRisks.map((r) => ({ title: r.risk, mitigation: r.mitigation })) ?? []),
      ...(finance?.financialRisks.map((r) => ({ title: r.risk, mitigation: r.mitigation })) ?? []),
    ];
    return fallback.slice(0, 4);
  })();

  // Detailed 21-section appendix (collapsed by default)
  const toggleId = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const expandAll = () =>
    setExpandedIds(new Set(Array.from({ length: 21 }, (_, i) => i + 1)));
  const collapseAll = () => setExpandedIds(new Set([1]));

  const appendixSections: ReportSectionItem[] = report
    ? [
        { id: 1, title: "01. Executive Summary", content: <p>{report.executiveSummary}</p> },
        { id: 2, title: "02. Startup Idea Overview", content: <p>{report.startupIdeaOverview}</p> },
        {
          id: 3,
          title: "03. Problem and Proposed Solution",
          content: <p>{report.problemAndProposedSolution}</p>,
        },
        { id: 4, title: "04. Market Research", content: <p>{report.marketResearch}</p> },
        {
          id: 5,
          title: "05. TAM, SAM and SOM",
          content: (
            <div className="space-y-2">
              <p>{report.tamSamSom.narrative}</p>
              <p className="text-xs text-[#5E6857]">Note: {report.tamSamSom.confidenceNote}</p>
            </div>
          ),
        },
        { id: 6, title: "06. Competitor Analysis", content: <p>{report.competitorAnalysis}</p> },
        { id: 7, title: "07. Customer Personas", content: <p>{report.customerPersonas}</p> },
        { id: 8, title: "08. Customer Pain Points", content: <p>{report.customerPainPoints}</p> },
        {
          id: 9,
          title: "09. Product and MVP Blueprint",
          content: <p>{report.productAndMvpBlueprint}</p>,
        },
        { id: 10, title: "10. Prototype Concept", content: <p>{report.prototypeConcept}</p> },
        {
          id: 11,
          title: "11. Technology and Operations Plan",
          content: <p>{report.technologyAndOperationsPlan}</p>,
        },
        {
          id: 12,
          title: "12. Sales and Marketing Strategy",
          content: <p>{report.salesAndMarketingStrategy}</p>,
        },
        { id: 13, title: "13. Revenue Model", content: <p>{report.revenueModel}</p> },
        { id: 14, title: "14. Financial Analysis", content: <p>{report.financialAnalysis}</p> },
        { id: 15, title: "15. Break-Even Analysis", content: <p>{report.breakEvenAnalysis}</p> },
        {
          id: 16,
          title: "16. SWOT Analysis",
          content: (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-[#3B5914]">Strengths</p>
                <ul className="mt-1.5 space-y-1 text-xs text-[#464F40]">
                  {report.swotAnalysis.strengths.map((x) => (
                    <li key={x}>· {x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-amber-800">Weaknesses</p>
                <ul className="mt-1.5 space-y-1 text-xs text-[#464F40]">
                  {report.swotAnalysis.weaknesses.map((x) => (
                    <li key={x}>· {x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2F4511]">Opportunities</p>
                <ul className="mt-1.5 space-y-1 text-xs text-[#464F40]">
                  {report.swotAnalysis.opportunities.map((x) => (
                    <li key={x}>· {x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-rose-700">Threats</p>
                <ul className="mt-1.5 space-y-1 text-xs text-[#464F40]">
                  {report.swotAnalysis.threats.map((x) => (
                    <li key={x}>· {x}</li>
                  ))}
                </ul>
              </div>
            </div>
          ),
        },
        {
          id: 17,
          title: "17. Risk Assessment",
          content: (
            <p>
              Overall Risk Level:{" "}
              <strong className="text-[#111312]">{report.riskAssessment.overallRiskLevel}</strong> —{" "}
              {report.riskAssessment.summary}
            </p>
          ),
        },
        {
          id: 18,
          title: "18. Growth Opportunities",
          content: (
            <ul className="space-y-1.5">
              {report.growthOpportunities.map((g) => (
                <li key={g}>· {g}</li>
              ))}
            </ul>
          ),
        },
        {
          id: 19,
          title: "19. Startup Validation Score",
          content: (
            <div className="space-y-2">
              <p className="font-mono text-base font-bold text-[#4F6F1F] tabular-nums">
                {report.startupValidationScore.overallScore} / 100 —{" "}
                {report.startupValidationScore.verdictLabel}
              </p>
              <p className="text-xs text-[#5A6353]">{report.startupValidationScore.disclaimer}</p>
            </div>
          ),
        },
        {
          id: 20,
          title: "20. Final Coordinator Recommendations",
          content: <p>{report.finalCoordinatorRecommendations.synthesisNarrative}</p>,
        },
        {
          id: 21,
          title: "21. Step-by-Step Execution Roadmap",
          content: (
            <div className="divide-y divide-[#E6EEDC]">
              {report.executionRoadmap.map((step) => (
                <div key={step.stepNumber} className="py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#111312]">
                      Step {step.stepNumber}: {step.phaseTitle}
                    </span>
                    <span className="font-mono font-medium text-[#4F6F1F]">{step.timeframe}</span>
                  </div>
                  <p className="mt-1 text-[#525B4B]">Validation Gate: {step.validationGate}</p>
                </div>
              ))}
            </div>
          ),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Report Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4E2C0] bg-white px-6 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-[#111312]">
            {startup.briefJson?.startupTitle || "Startup Intelligence Report"}
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6353]">
            Structured multi-agent output report across all specialist agents
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadPdfReport(details)}
            className="btn-olive inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => downloadCsvReport(details)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D9AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => downloadJsonReport(details)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D9AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* 1. Market Research & Competitive Landscape */}
      <section className="rounded-3xl border border-[#D4E2C0] bg-white p-6 sm:p-8">
        <SectionCardHeader
          icon={Compass}
          title="Market Research & Competitive Landscape"
          agentLabel="Research Agent"
        />

        {/* 4 Market Sizing KPI Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "TAM (Total Market)", metric: tamMetric },
            { label: "SAM (Serviceable)", metric: samMetric },
            { label: "SOM (3-Yr Target)", metric: somMetric },
            { label: "Projected CAGR", metric: { main: cagrDisplay, note: null } },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-[#E2ECD3] bg-[#F8FBF4] p-5"
            >
              <p className="text-xs font-medium text-[#5E6857]">{card.label}</p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111312] tabular-nums">
                {card.metric.main}
              </p>
              {card.metric.note && (
                <p className="mt-1 text-xs font-medium leading-snug text-[#4E5847]">
                  ({card.metric.note})
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Key Market Trends */}
        <div className="mt-7">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
            Key Market Trends
          </h3>
          {marketTrends.length > 0 ? (
            <div className="mt-3 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {marketTrends.map((t) => (
                <div
                  key={t.trend}
                  className="flex items-start gap-3 rounded-xl border border-[#E2ECD3] bg-[#F8FBF4] px-4 py-3.5"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4F6F1F]" />
                  <p className="text-sm leading-snug text-[#222A1D]">{t.trend}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-[#E6EEDC] bg-[#FAFDF7] px-4 py-3 text-xs text-[#5A6353]">
              Market trend details are unavailable because the Market Research Agent did not complete for this run.
            </p>
          )}
        </div>

        {/* Competitor Table */}
        {competitors.length > 0 && (
          <div className="mt-7 overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2ECD3]">
                  <th className="pb-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
                    Competitor
                  </th>
                  <th className="pb-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
                    Positioning
                  </th>
                  <th className="pb-3 pr-4 text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
                    Strength
                  </th>
                  <th className="pb-3 text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
                    Opportunity Gap
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECF2E3] text-sm">
                {competitors.map((comp) => {
                  const strengthText = comp.strengths[0] || "Established category presence";
                  const gapText =
                    comp.opportunityGap?.trim() ||
                    comp.weaknesses.slice(0, 2).join(" & ") ||
                    "Unaddressed segment nuance";
                  return (
                    <tr key={comp.name}>
                      <td className="py-4 pr-4 align-top font-semibold text-[#111312]">
                        {comp.name}
                      </td>
                      <td className="py-4 pr-4 align-top text-[#4B5445]">{comp.positioning}</td>
                      <td className="py-4 pr-4 align-top text-[#4B5445]">{strengthText}</td>
                      <td className="py-4 align-top font-medium text-[#3B5914]">{gapText}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Product & MVP Execution Plan */}
      <section className="rounded-3xl border border-[#D4E2C0] bg-white p-6 sm:p-8">
        <SectionCardHeader
          icon={Layers}
          title="Product & MVP Execution Plan"
          agentLabel="Product Agent"
        />

        {valueProp && (
          <div className="mt-6 rounded-xl border border-[#DCE7CA] bg-[#F3F8EB] px-5 py-4 text-sm leading-relaxed text-[#222A1D]">
            <strong className="font-semibold text-[#3B5914]">Core Value Proposition:</strong>{" "}
            {valueProp}
          </div>
        )}

        {/* MVP Feature Cards */}
        {visibleFeatures.length > 0 ? (
          <div className="mt-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visibleFeatures.map((feat) => {
                const badge = priorityTag(feat.priority);
                return (
                  <div
                    key={feat.name}
                    className="rounded-2xl border border-[#E2ECD3] bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-sm font-bold text-[#111312]">
                        {feat.name}
                      </h3>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${badge.className}`}
                      >
                        {badge.code}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#525B4B]">
                      {feat.description}
                    </p>
                  </div>
                );
              })}
            </div>
            {sortedFeatures.length > 4 && (
              <div className="mt-3 text-right">
                <button
                  type="button"
                  onClick={() => setShowAllFeatures((v) => !v)}
                  className="text-xs font-semibold text-[#3B5914] hover:underline cursor-pointer"
                >
                  {showAllFeatures
                    ? "Show top 4 features"
                    : `Show all ${sortedFeatures.length} features`}
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-[#E6EEDC] bg-[#FAFDF7] px-4 py-3 text-xs text-[#5A6353]">
            MVP feature breakdown is unavailable because the Product &amp; Operations Agent did not complete for this run.
          </p>
        )}

        {/* 3-Column Development Roadmap */}
        {roadmapPhases.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {roadmapPhases.map((phase) => (
              <div
                key={phase.key}
                className="flex flex-col rounded-2xl border border-[#E2ECD3] bg-[#F8FBF4] p-5"
              >
                <span className="font-mono text-xs font-semibold text-[#4F6F1F]">
                  {phase.timeframe}
                </span>
                <h3 className="mt-2 font-display text-base font-bold leading-snug text-[#111312]">
                  {phase.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#525B4B]">{phase.summary}</p>
                {phase.bullets.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-xs leading-snug text-[#2E3629]">
                    {phase.bullets.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F6F1F]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Recommended Stack */}
        {stackTags.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[#5A6353]">Recommended Stack:</span>
            {stackTags.map((tag) => (
              <span
                key={tag}
                className="rounded-lg border border-[#DCE7CA] bg-[#F5F9EE] px-2.5 py-1 font-mono text-[11px] font-medium text-[#2E460F]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 3. Branding & Go-To-Market Strategy */}
      <section className="rounded-3xl border border-[#D4E2C0] bg-white p-6 sm:p-8">
        <SectionCardHeader
          icon={Megaphone}
          title="Branding & Go-To-Market Strategy"
          agentLabel="Marketing Agent"
        />

        {/* Brand Voice & Primary Buyer Persona */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#DCE7CA] bg-[#F4F9EC] p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B5914]">
              Brand Voice
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-[#222A1D]">
              {brandVoiceText || "Brand voice details unavailable for this run."}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2ECD3] bg-[#F8FBF4] p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#466619]">
              Primary Buyer Persona
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-[#222A1D]">
              {buyerPersonaText || "Primary buyer persona details unavailable for this run."}
            </p>
          </div>
        </div>

        {/* Top 3 Acquisition Channels */}
        {topChannels.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {topChannels.map((ch) => {
              const cacText =
                ch.estimatedCacLabel?.trim() ||
                (finance && finance.unitEconomics.cacUsd > 0
                  ? `${formatUsdCompact(finance.unitEconomics.cacUsd)} / customer (blended est.)`
                  : `${ch.expectedEfficiency} efficiency`);
              return (
                <div
                  key={ch.channel}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2ECD3] bg-white p-5"
                >
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#111312]">{ch.channel}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A6353]">{ch.role}</p>
                  </div>
                  <p className="mt-4 font-mono text-xs font-medium text-[#3B5914] tabular-nums">
                    Est. CAC: {cacText}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-[#E6EEDC] bg-[#FAFDF7] px-4 py-3 text-xs text-[#5A6353]">
            Go-to-market channel cards are unavailable because the Sales &amp; Marketing Agent did not complete for this run.
          </p>
        )}
      </section>

      {/* 4. Financial Projections & Seed Allocation */}
      <section className="rounded-3xl border border-[#D4E2C0] bg-white p-6 sm:p-8">
        <SectionCardHeader
          icon={TrendingUp}
          title="Financial Projections & Seed Allocation"
          agentLabel="Financial Agent"
        />

        {/* 4 Financial KPI Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#E2ECD3] bg-[#F8FBF4] p-5">
            <p className="text-xs font-medium text-[#5E6857]">Target Seed Ask</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111312] tabular-nums">
              {finance ? formatUsdCompact(finance.initialInvestmentUsd) : "Unavailable"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2ECD3] bg-[#F8FBF4] p-5">
            <p className="text-xs font-medium text-[#5E6857]">Projected Runway</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111312] tabular-nums">
              {runwayMonths !== null ? `${runwayMonths} mo` : "Unavailable"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2ECD3] bg-[#F8FBF4] p-5">
            <p className="text-xs font-medium text-[#5E6857]">Target LTV : CAC</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111312] tabular-nums">
              {finance ? `${Number(finance.unitEconomics.ltvCacRatio).toFixed(1)}x` : "Unavailable"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2ECD3] bg-[#F8FBF4] p-5">
            <p className="text-xs font-medium text-[#5E6857]">Gross Margin</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111312] tabular-nums">
              {finance ? `${Math.round(finance.pricingAssumptions.grossMarginPct)}%` : "Unavailable"}
            </p>
          </div>
        </div>

        {/* Monthly Revenue vs Burn + Seed Budget Allocation */}
        {finance ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Grouped Bar Chart */}
            <div className="rounded-2xl border border-[#E2ECD3] bg-white p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#111312]">
                  Monthly Revenue vs. Burn (USD)
                </h3>
                <div className="flex items-center gap-4 text-xs font-medium text-[#464F40]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#466619]" />
                    Revenue
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#9BB482]" />
                    Burn
                  </span>
                </div>
              </div>

              {milestoneMonths.length > 0 ? (
                <div className="mt-4">
                  <svg
                    viewBox="0 0 540 205"
                    className="w-full"
                    role="img"
                    aria-label="Monthly revenue versus burn comparison chart"
                  >
                    {milestoneMonths.map((m, idx) => {
                      const slotWidth = 500 / milestoneMonths.length;
                      const centerX = 20 + idx * slotWidth + slotWidth / 2;
                      const barW = Math.min(20, Math.max(12, slotWidth * 0.2));
                      const gap = 14;
                      const maxH = 128;
                      const baseY = 172;
                      const revH = Math.max(5, (m.revenueUsd / maxBarValue) * maxH);
                      const burnH = Math.max(5, (m.expensesUsd / maxBarValue) * maxH);
                      const revX = centerX - gap / 2 - barW;
                      const burnX = centerX + gap / 2;
                      const isHovered = hoveredMilestone === m.month;

                      return (
                        <g
                          key={m.month}
                          onMouseEnter={() => setHoveredMilestone(m.month)}
                          onMouseLeave={() => setHoveredMilestone(null)}
                          className="cursor-pointer"
                        >
                          <text
                            x={revX + barW / 2}
                            y={baseY - revH - 8}
                            textAnchor="middle"
                            fill="#355211"
                            fontSize="9.5"
                            fontWeight="600"
                            className="font-mono"
                          >
                            {formatUsdCompact(m.revenueUsd)}
                          </text>
                          <rect
                            x={revX}
                            y={baseY - revH}
                            width={barW}
                            height={revH}
                            rx="4"
                            fill={isHovered ? "#2D4211" : "#466619"}
                          />

                          <text
                            x={burnX + barW / 2}
                            y={baseY - burnH - 8}
                            textAnchor="middle"
                            fill="#5A7047"
                            fontSize="9.5"
                            fontWeight="600"
                            className="font-mono"
                          >
                            {formatUsdCompact(m.expensesUsd)}
                          </text>
                          <rect
                            x={burnX}
                            y={baseY - burnH}
                            width={barW}
                            height={burnH}
                            rx="4"
                            fill={isHovered ? "#7E9B63" : "#9BB482"}
                          />

                          <text
                            x={centerX}
                            y="194"
                            textAnchor="middle"
                            fill="#5E6857"
                            fontSize="10.5"
                            fontWeight="600"
                            className="font-mono"
                          >
                            M{m.month}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="mt-1 min-h-4 text-center font-mono text-[11px] text-[#5A6353] tabular-nums">
                    {(() => {
                      const active = milestoneMonths.find((r) => r.month === hoveredMilestone);
                      if (!active) return null;
                      return `Month ${active.month} · Revenue ${formatUsdCompact(
                        active.revenueUsd
                      )} · Burn ${formatUsdCompact(active.expensesUsd)} · Net ${formatUsdCompact(
                        active.netProfitUsd
                      )}`;
                    })()}
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-[#5A6353]">
                  Monthly projection rows are unavailable.
                </p>
              )}
            </div>

            {/* Seed Budget Allocation */}
            <div className="rounded-2xl border border-[#E2ECD3] bg-white p-5 lg:col-span-5">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                Seed Budget Allocation
              </h3>
              {allocationRows.length > 0 ? (
                <div className="mt-5 space-y-4">
                  {allocationRows.map((row, idx) => (
                    <div key={row.category}>
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span className="font-medium text-[#2E3629]">{row.category}</span>
                        <span className="shrink-0 font-mono font-semibold text-[#111312] tabular-nums">
                          {row.percentage}% · {formatUsdCompact(row.amountUsd)}
                        </span>
                      </div>
                      <div className="mt-2">
                        <AllocationProgressBar
                          percentage={row.percentage}
                          gradientId={`${gradientPrefix}-alloc-${idx}`}
                          label={`${row.category}: ${row.percentage}% (${formatUsdCompact(
                            row.amountUsd
                          )})`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-xs text-[#5A6353]">
                  Itemized startup cost allocation is unavailable.
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-[#E6EEDC] bg-[#FAFDF7] px-4 py-3 text-xs text-[#5A6353]">
            Financial projections are unavailable because the Financial &amp; Risk Agent did not complete for this run.
          </p>
        )}
      </section>

      {/* 5. Coordinator Recommendations & 30-Day Action Plan */}
      <section className="rounded-3xl border border-[#D4E2C0] bg-white p-6 sm:p-8">
        <SectionCardHeader
          icon={ShieldCheck}
          title="Coordinator Recommendations & 30-Day Action Plan"
          agentLabel="Coordinator Agent"
        />

        {/* Strategic Priorities + Next 30-Day Execution Checklist */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
              Strategic Priorities
            </h3>
            {strategicPriorities.length > 0 ? (
              <div className="mt-3 space-y-3">
                {strategicPriorities.map((act, idx) => (
                  <div
                    key={`${act.priority}-${act.action}`}
                    className="flex items-start gap-3.5 rounded-xl border border-[#DCE7CA] bg-[#F5F9EE] px-4 py-3.5"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#466619] font-mono text-xs font-bold text-white tabular-nums">
                      {idx + 1}
                    </span>
                    <p className="text-sm font-medium leading-snug text-[#1B2217]">{act.action}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-[#E6EEDC] bg-[#FAFDF7] px-4 py-3 text-xs text-[#5A6353]">
                Strategic priorities are unavailable for this run.
              </p>
            )}
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
              Next 30-Day Execution Checklist
            </h3>
            {checklistItems.length > 0 ? (
              <div className="mt-3 space-y-3">
                {checklistItems.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3.5 rounded-xl border border-[#E2ECD3] bg-[#F8FBF4] px-4 py-3.5"
                  >
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#4F6F1F]" />
                    <p className="text-sm leading-snug text-[#1B2217]">{item}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-[#E6EEDC] bg-[#FAFDF7] px-4 py-3 text-xs text-[#5A6353]">
                30-day execution checklist items are unavailable for this run.
              </p>
            )}
          </div>
        </div>

        {/* Risk & Mitigation Matrix */}
        {riskCards.length > 0 && (
          <div className="mt-7">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7463]">
              Risk &amp; Mitigation Matrix
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              {riskCards.map((risk) => (
                <div
                  key={risk.title}
                  className="rounded-xl border border-rose-200/90 bg-rose-50/55 p-4"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                    <p className="text-xs font-bold leading-snug text-rose-800">{risk.title}</p>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#4A3B3B]">
                    <strong className="font-semibold text-[#1E1B1B]">Mitigation:</strong>{" "}
                    {risk.mitigation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Collapsible Detailed 21-Section Appendix (preserves full narrative & audit notes) */}
      {report && (
        <div className="rounded-2xl border border-[#D4E2C0] bg-white">
          <button
            type="button"
            onClick={() => setShowAppendix((prev) => !prev)}
            className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-[#FAFDF7] cursor-pointer"
          >
            <div>
              <p className="font-display text-sm font-bold text-[#111312]">
                Detailed 21-Section Coordinator Appendix
              </p>
              <p className="mt-0.5 text-xs text-[#5A6353]">
                Full narrative breakdown, SWOT analysis, cross-agent reconciliation notes, and limitations
              </p>
            </div>
            {showAppendix ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#4F6F1F]" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-[#7A8472]" />
            )}
          </button>

          {showAppendix && (
            <div className="border-t border-[#E4ECDA] px-6 py-5 space-y-4">
              {report.contradictionsAndGapsResolved.length > 0 && (
                <div className="rounded-xl border border-[#CFE0B8] bg-[#EFF6E3]/65 p-4">
                  <h4 className="font-display text-xs font-bold text-[#283B0E]">
                    Coordinator Cross-Agent Audit &amp; Reconciliations
                  </h4>
                  <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#384430]">
                    {report.contradictionsAndGapsResolved.map((note) => (
                      <li key={note}>· {note}</li>
                    ))}
                  </ul>
                  {report.limitationsNotice && (
                    <p className="mt-2.5 border-t border-[#D6E4C2] pt-2.5 text-xs text-[#4C5744]">
                      <strong className="text-[#1F2A11]">Limitations:</strong>{" "}
                      {report.limitationsNotice}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={expandAll}
                  className="rounded-xl border border-[#C7D9AE] bg-white px-3 py-1 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] cursor-pointer"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="rounded-xl border border-[#C7D9AE] bg-white px-3 py-1 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] cursor-pointer"
                >
                  Collapse All
                </button>
              </div>

              <div className="divide-y divide-[#E4ECDA] rounded-xl border border-[#E2ECD3]">
                {appendixSections.map((section) => {
                  const isOpen = expandedIds.has(section.id);
                  return (
                    <div key={section.id}>
                      <button
                        type="button"
                        onClick={() => toggleId(section.id)}
                        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#FAFDF7] cursor-pointer"
                      >
                        <span className="font-display text-xs font-bold text-[#111312]">
                          {section.title}
                        </span>
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#4F6F1F]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#7A8472]" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-4 text-xs leading-relaxed text-[#3F4839]">
                          {section.content}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
