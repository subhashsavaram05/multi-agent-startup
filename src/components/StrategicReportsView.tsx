import React, { useEffect, useState } from "react";
import { AlertTriangle, Download, FileText, RefreshCw } from "lucide-react";
import { fetchMarkdownReport } from "../api/client";
import type {
  CustomerResearchOutput,
  DetailedScenarioItem,
  FinancialRiskOutput,
  MarkdownReportKey,
  MarketResearchOutput,
} from "../types/analysis";
import { downloadServerMarkdown } from "../utils/exportReport";
import { MarkdownViewer } from "./MarkdownViewer";

function formatUsd(value: number, showSign = false): string {
  const abs = Math.abs(Math.round(value)).toLocaleString();
  if (value < 0) return `-$${abs}`;
  if (showSign && value > 0) return `+$${abs}`;
  return `$${abs}`;
}

function formatCompactUsd(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  return `${sign}$${Math.round(abs)}`;
}

function useReportMarkdown(startupId: string, reportKey: MarkdownReportKey, active: boolean) {
  const [markdown, setMarkdown] = useState("");
  const [filename, setFilename] = useState(`${reportKey}.md`);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMarkdown("");
    setError(null);
  }, [startupId, reportKey]);

  useEffect(() => {
    if (!active || markdown) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchMarkdownReport(startupId, reportKey)
      .then((res) => {
        if (cancelled) return;
        setMarkdown(res.markdown);
        setFilename(res.filename);
        setTitle(res.title);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load Markdown report.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active, markdown, startupId, reportKey]);

  return { markdown, filename, title, loading, error };
}

interface ReportHeaderBarProps {
  title: string;
  subtitle: string;
  viewMode: "structured" | "markdown";
  onChangeMode: (mode: "structured" | "markdown") => void;
  onDownload: () => void;
  downloading?: boolean;
}

const ReportHeaderBar: React.FC<ReportHeaderBarProps> = ({
  title,
  subtitle,
  viewMode,
  onChangeMode,
  onDownload,
  downloading = false,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4E2C0] bg-white p-5">
    <div className="min-w-0 flex-1">
      <h2 className="font-display text-lg font-bold text-[#111312]">{title}</h2>
      <p className="mt-0.5 text-xs text-[#5A6353]">{subtitle}</p>
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <div className="inline-flex rounded-xl border border-[#C7D9AE] bg-[#FAFDF7] p-0.5 text-xs">
        <button
          type="button"
          onClick={() => onChangeMode("structured")}
          className={`rounded-lg px-3 py-1.5 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            viewMode === "structured"
              ? "btn-olive text-white"
              : "text-[#3D4637] hover:text-[#111312]"
          }`}
        >
          Structured View
        </button>
        <button
          type="button"
          onClick={() => onChangeMode("markdown")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            viewMode === "markdown"
              ? "btn-olive text-white"
              : "text-[#3D4637] hover:text-[#111312]"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Markdown</span>
        </button>
      </div>
      {viewMode === "structured" && (
        <button
          type="button"
          disabled={downloading}
          onClick={onDownload}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D9AE] bg-white px-3.5 py-2 text-xs font-semibold text-[#2E460F] transition-colors hover:bg-[#F3F8EB] disabled:opacity-60 whitespace-nowrap cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{downloading ? "Exporting..." : "Download .md"}</span>
        </button>
      )}
    </div>
  </div>
);

interface EmptyReportCardProps {
  title: string;
  message: string;
  onGoRefine?: () => void;
}

const EmptyReportCard: React.FC<EmptyReportCardProps> = ({ title, message, onGoRefine }) => (
  <div className="rounded-2xl border border-[#D4E2C0] bg-white p-8 text-center">
    <h2 className="font-display text-base font-bold text-[#111312]">{title}</h2>
    <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#5A6353]">{message}</p>
    {onGoRefine && (
      <button
        type="button"
        onClick={onGoRefine}
        className="btn-olive mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        <span>Open Refine &amp; Regenerate</span>
      </button>
    )}
  </div>
);

function severityTextClass(level: string): string {
  if (level === "High") return "font-semibold text-rose-700";
  if (level === "Medium" || level === "Moderate") return "font-semibold text-amber-800";
  return "font-semibold text-[#3B5914]";
}

// ============================================================================
// 1. COMPETITOR GAP ANALYSIS REPORT VIEW
// ============================================================================

interface CompetitorGapReportViewProps {
  startupId: string;
  market: MarketResearchOutput | null;
  onGoRefine?: () => void;
}

export const CompetitorGapReportView: React.FC<CompetitorGapReportViewProps> = ({
  startupId,
  market,
  onGoRefine,
}) => {
  const [viewMode, setViewMode] = useState<"structured" | "markdown">("structured");
  const [typeFilter, setTypeFilter] = useState<"All" | "Direct" | "Indirect">("All");
  const [downloading, setDownloading] = useState(false);

  const md = useReportMarkdown(startupId, "competitor_gap", viewMode === "markdown");

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadServerMarkdown(startupId, "competitor_gap");
    } finally {
      setDownloading(false);
    }
  };

  const gap = market?.competitorGapAnalysis;
  if (!market || !gap) {
    return (
      <EmptyReportCard
        title="Competitor Gap Analysis Unavailable"
        message="This analysis does not yet include a Competitor Gap Analysis from the Market Research Agent. Run a refinement targeting the Market Research Agent to generate it."
        onGoRefine={onGoRefine}
      />
    );
  }

  const filteredMatrix =
    typeFilter === "All"
      ? gap.comparisonMatrix
      : gap.comparisonMatrix.filter((row) => row.competitorType === typeFilter);

  const directCount = gap.comparisonMatrix.filter((r) => r.competitorType === "Direct").length;
  const indirectCount = gap.comparisonMatrix.filter((r) => r.competitorType === "Indirect").length;

  return (
    <div className="space-y-6">
      <ReportHeaderBar
        title="Competitor Gap Analysis Report"
        subtitle={`Market Research Agent · ${directCount} Direct · ${indirectCount} Indirect · ${gap.marketGaps.length} Market Gaps Identified`}
        viewMode={viewMode}
        onChangeMode={setViewMode}
        onDownload={handleDownload}
        downloading={downloading}
      />

      {viewMode === "markdown" ? (
        <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5">
          <MarkdownViewer
            markdown={md.markdown}
            filename={md.filename}
            title={md.title}
            loading={md.loading}
            error={md.error}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Overview */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-sm font-bold text-[#111312]">
              1. Competitor Overview
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#3F4839]">{gap.overview}</p>
          </section>

          {/* Competitor Comparison Matrix */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#111312]">
                  2. Competitor Comparison Matrix
                </h3>
                <p className="mt-0.5 text-xs text-[#5A6353]">
                  Direct and indirect competitors compared across pricing, features, and target buyers
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-[#C7D9AE] bg-[#FAFDF7] p-0.5 text-xs">
                {(["All", "Direct", "Indirect"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTypeFilter(option)}
                    className={`rounded-lg px-3 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      typeFilter === option
                        ? "btn-olive text-white"
                        : "text-[#3D4637] hover:text-[#111312]"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Competitor</th>
                    <th className="py-2.5 pr-4 font-semibold">Pricing</th>
                    <th className="py-2.5 pr-4 font-semibold">Target Customers</th>
                    <th className="py-2.5 pr-4 font-semibold">Key Features</th>
                    <th className="py-2.5 pr-4 font-semibold">Primary Strength</th>
                    <th className="py-2.5 font-semibold">Primary Weakness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EFE0]">
                  {filteredMatrix.map((row) => (
                    <tr key={`${row.competitorName}-${row.competitorType}`} className="hover:bg-[#FAFDF7]">
                      <td className="py-3 pr-4 align-top">
                        <p className="font-semibold text-[#111312]">{row.competitorName}</p>
                        <p className="mt-0.5 text-[11px] font-medium text-[#4F6F1F]">
                          {row.competitorType}
                        </p>
                      </td>
                      <td className="py-3 pr-4 align-top text-[#3F4839]">{row.pricing}</td>
                      <td className="py-3 pr-4 align-top text-[#3F4839]">{row.targetCustomers}</td>
                      <td className="py-3 pr-4 align-top text-[#464F40]">
                        {row.keyFeatures.join(" · ")}
                      </td>
                      <td className="py-3 pr-4 align-top text-[#2F4511]">{row.primaryStrength}</td>
                      <td className="py-3 align-top text-amber-900">{row.primaryWeakness}</td>
                    </tr>
                  ))}
                  {filteredMatrix.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-xs text-[#66705F]">
                        No {typeFilter.toLowerCase()} competitors listed in this matrix.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Strengths & Weaknesses from Competitor Profiles */}
          {market.competitors.length > 0 && (
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                3. Detailed Strengths &amp; Weaknesses
              </h3>
              <div className="mt-4 divide-y divide-[#E6EEDC]">
                {market.competitors.map((comp) => (
                  <div key={comp.name} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-[#111312]">
                        {comp.name}
                        {comp.competitorType ? (
                          <span className="ml-2 text-xs font-medium text-[#4F6F1F]">
                            · {comp.competitorType}
                          </span>
                        ) : null}
                      </p>
                      <span className="font-mono text-[11px] text-[#5A6353] tabular-nums">
                        Presence {comp.marketPresenceScore}/100 · Differentiation{" "}
                        {comp.differentiationScore}/100
                      </span>
                    </div>
                    {comp.productsAndServices && (
                      <p className="mt-1 text-xs text-[#4C5546]">{comp.productsAndServices}</p>
                    )}
                    <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-xl bg-[#FAFDF7] px-4 py-3 text-xs">
                        <p className="font-semibold text-[#355211]">Strengths</p>
                        <ul className="mt-1.5 space-y-1 text-[#3F4839]">
                          {comp.strengths.map((s) => (
                            <li key={s}>· {s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-[#FAFDF7] px-4 py-3 text-xs">
                        <p className="font-semibold text-amber-800">Weaknesses</p>
                        <ul className="mt-1.5 space-y-1 text-[#3F4839]">
                          {comp.weaknesses.map((w) => (
                            <li key={w}>· {w}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Underserved Needs & Market Gaps */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                4. Underserved Customer Needs
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {gap.underservedNeeds.map((item) => (
                  <div key={item.need} className="py-3 text-xs first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-[#111312]">{item.need}</p>
                      <span className={severityTextClass(item.severity)}>
                        {item.severity} Severity
                      </span>
                    </div>
                    <p className="mt-1 text-[#4F6F1F]">Segment: {item.affectedSegment}</p>
                    <p className="mt-1 leading-relaxed text-[#464F40]">
                      {item.whyCompetitorsMissIt}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                5. Market Gaps &amp; Opportunities
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {gap.marketGaps.map((item) => (
                  <div key={item.gapTitle} className="py-3 text-xs first:pt-0 last:pb-0">
                    <p className="font-semibold text-[#111312]">{item.gapTitle}</p>
                    <p className="mt-1 leading-relaxed text-[#3F4839]">{item.description}</p>
                    <p className="mt-1.5 text-[11px] text-[#5A6353]">
                      <span className="font-semibold text-[#355211]">Opportunity:</span>{" "}
                      {item.opportunitySizeNote} ·{" "}
                      <span className="font-semibold text-[#355211]">Basis:</span>{" "}
                      {item.evidenceBasis}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Differentiating Features & Competitive Advantages */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-sm font-bold text-[#111312]">
              6. Competitive Advantages &amp; Recommended Differentiating Features
            </h3>
            {gap.competitiveAdvantages.length > 0 && (
              <ul className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-[#FAFDF7] p-4 text-xs text-[#384132] md:grid-cols-2">
                {gap.competitiveAdvantages.map((adv) => (
                  <li key={adv}>· {adv}</li>
                ))}
              </ul>
            )}

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Recommended Feature</th>
                    <th className="py-2 pr-4 font-semibold">Priority</th>
                    <th className="py-2 pr-4 font-semibold">Gap Addressed</th>
                    <th className="py-2 font-semibold">Competitor Comparison</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EFE0]">
                  {gap.differentiatingFeatures.map((feat) => (
                    <tr key={feat.feature} className="hover:bg-[#FAFDF7]">
                      <td className="py-2.5 pr-4 font-semibold text-[#111312]">{feat.feature}</td>
                      <td className="py-2.5 pr-4 font-medium text-[#4F6F1F] whitespace-nowrap">
                        {feat.priority}
                      </td>
                      <td className="py-2.5 pr-4 text-[#3F4839]">{feat.solvesGap}</td>
                      <td className="py-2.5 text-[#525B4B]">{feat.competitorComparison}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Strategic Recommendations & Research Sources */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                7. Strategic Recommendations
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {gap.strategicRecommendations.map((rec) => (
                  <div key={rec.recommendation} className="py-3 text-xs first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-[#111312]">{rec.recommendation}</p>
                      <span className="font-mono text-[11px] text-[#4F6F1F]">{rec.horizon}</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-[#464F40]">{rec.rationale}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                8. Research Sources &amp; Verification Status
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {gap.researchSources.map((src) => (
                  <div key={src.source} className="py-3 text-xs first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-[#111312]">{src.source}</p>
                      <span className="text-[11px] font-medium text-[#5A6353]">{src.type}</span>
                    </div>
                    <p className="mt-1 text-[#525B4B]">{src.note}</p>
                  </div>
                ))}
              </div>
              {market.dataLimitationsAndSources && (
                <p className="mt-4 border-t border-[#E6EEDC] pt-3 text-[11px] leading-relaxed text-[#5E6857]">
                  <span className="font-semibold text-[#111312]">Note:</span>{" "}
                  {market.dataLimitationsAndSources}
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. FINANCIAL SCENARIO ANALYSIS REPORT VIEW
// ============================================================================

const ScenarioGroupedBarChart: React.FC<{ items: DetailedScenarioItem[] }> = ({ items }) => {
  const width = 680;
  const height = 240;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = items.flatMap((s) => [
    s.monthlyRevenueUsd,
    s.grossProfitMonthlyUsd,
    s.netProfitMonthlyUsd,
    0,
  ]);
  const rawMax = Math.max(...allValues, 1000);
  const rawMin = Math.min(...allValues, 0);
  const maxVal = rawMax * 1.15;
  const minVal = rawMin < 0 ? rawMin * 1.2 : 0;
  const span = Math.max(maxVal - minVal, 1);

  const yOf = (val: number) => padTop + ((maxVal - val) / span) * plotH;
  const yZero = yOf(0);

  const ticks = [minVal, minVal + span * 0.33, minVal + span * 0.66, maxVal];
  const groupWidth = plotW / items.length;
  const barWidth = Math.min(34, (groupWidth - 44) / 3);
  const barGap = 8;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-5 text-xs text-[#4C5546]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#4F6F1F]" />
          Monthly Revenue
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#8FB060]" />
          Gross Profit
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#263C0B]" />
          Net Profit (Rose = Loss)
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[500px]"
          role="img"
          aria-label="Grouped bar chart comparing monthly revenue, gross profit, and net profit or loss across optimistic, realistic, and pessimistic scenarios"
        >
          {ticks.map((tick, idx) => {
            const y = yOf(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-[#E4ECDA]"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#646E5D] font-mono text-[10px]"
                >
                  {formatCompactUsd(tick)}
                </text>
              </g>
            );
          })}

          {/* Zero baseline */}
          <line
            x1={padLeft}
            y1={yZero}
            x2={width - padRight}
            y2={yZero}
            className="stroke-[#9EB284]"
            strokeWidth={1.25}
          />

          {items.map((item, gIdx) => {
            const groupCenter = padLeft + groupWidth * gIdx + groupWidth / 2;
            const totalBarsW = barWidth * 3 + barGap * 2;
            const startX = groupCenter - totalBarsW / 2;
            const series = [
              { key: "rev", val: item.monthlyRevenueUsd, fill: "fill-[#4F6F1F]" },
              { key: "gp", val: item.grossProfitMonthlyUsd, fill: "fill-[#8FB060]" },
              {
                key: "net",
                val: item.netProfitMonthlyUsd,
                fill: item.netProfitMonthlyUsd >= 0 ? "fill-[#263C0B]" : "fill-rose-600",
              },
            ];

            return (
              <g key={item.label}>
                {series.map((bar, bIdx) => {
                  const x = startX + bIdx * (barWidth + barGap);
                  const yVal = yOf(bar.val);
                  const rectY = Math.min(yVal, yZero);
                  const rectH = Math.max(Math.abs(yZero - yVal), 2);
                  return (
                    <g key={bar.key}>
                      <rect
                        x={x}
                        y={rectY}
                        width={barWidth}
                        height={rectH}
                        rx={3}
                        className={bar.fill}
                      />
                      <text
                        x={x + barWidth / 2}
                        y={bar.val >= 0 ? rectY - 5 : rectY + rectH + 11}
                        textAnchor="middle"
                        className="fill-[#384132] font-mono text-[9px]"
                      >
                        {formatCompactUsd(bar.val)}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={groupCenter}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-[#111312] text-[12px] font-semibold"
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface ScenarioAnalysisReportViewProps {
  startupId: string;
  finance: FinancialRiskOutput | null;
  onGoRefine?: () => void;
}

export const ScenarioAnalysisReportView: React.FC<ScenarioAnalysisReportViewProps> = ({
  startupId,
  finance,
  onGoRefine,
}) => {
  const [viewMode, setViewMode] = useState<"structured" | "markdown">("structured");
  const [downloading, setDownloading] = useState(false);

  const md = useReportMarkdown(startupId, "scenario_analysis", viewMode === "markdown");

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadServerMarkdown(startupId, "scenario_analysis");
    } finally {
      setDownloading(false);
    }
  };

  const dsa = finance?.detailedScenarioAnalysis;
  if (!finance || !dsa) {
    return (
      <EmptyReportCard
        title="Financial Scenario Analysis Unavailable"
        message="This analysis does not yet include Optimistic, Realistic, and Pessimistic scenario modeling. Run a refinement targeting the Financial & Risk Agent to generate it."
        onGoRefine={onGoRefine}
      />
    );
  }

  const ordered: DetailedScenarioItem[] = [dsa.optimistic, dsa.realistic, dsa.pessimistic];

  return (
    <div className="space-y-6">
      <ReportHeaderBar
        title="Financial Scenario Analysis Report"
        subtitle="Financial & Risk Agent · Deterministic arithmetic across Optimistic, Realistic, and Pessimistic models"
        viewMode={viewMode}
        onChangeMode={setViewMode}
        onDownload={handleDownload}
        downloading={downloading}
      />

      {viewMode === "markdown" ? (
        <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5">
          <MarkdownViewer
            markdown={md.markdown}
            filename={md.filename}
            title={md.title}
            loading={md.loading}
            error={md.error}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Transparency Disclaimer */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#CFE0B8] bg-[#EFF6E3]/70 p-4 text-xs text-[#2E3B23]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#4F6F1F]" />
            <div>
              <p className="font-semibold text-[#111312]">
                Modeled Assumptions — Not Verified Market Data
              </p>
              <p className="mt-0.5 leading-relaxed">{dsa.methodologyDisclaimer}</p>
            </div>
          </div>

          {/* 3 Scenario KPI Columns */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {ordered.map((s) => (
              <div
                key={s.label}
                className={`rounded-2xl border p-5 ${
                  s.label === "Realistic"
                    ? "border-[#8FB060] bg-[#F7FBF0]"
                    : "border-[#D4E2C0] bg-white"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#111312]">
                    {s.label} Scenario
                  </h3>
                  <span className="font-mono text-[11px] text-[#5A6353] tabular-nums">
                    {s.estimatedCustomers.toLocaleString()} cust.
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#111312] tabular-nums">
                  {formatUsd(s.monthlyRevenueUsd)}
                  <span className="ml-1 text-xs font-normal text-[#5A6353]">/mo</span>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#E4ECDA] pt-3 font-mono text-xs tabular-nums">
                  <span className={s.netProfitMonthlyUsd >= 0 ? "font-semibold text-[#355211]" : "font-semibold text-rose-700"}>
                    Net {formatUsd(s.netProfitMonthlyUsd, true)}/mo
                  </span>
                  <span className="text-[#9AA492]">·</span>
                  <span className="text-[#4C5546]">
                    BE: {s.breakEvenCustomers} cust. (
                    {s.breakEvenMonths !== null ? `${s.breakEvenMonths}m` : "Not reached"})
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Summary & Visual Comparison */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-sm font-bold text-[#111312]">
              Monthly Run-Rate Comparison (Revenue, Gross Profit &amp; Net)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#464F40]">{dsa.comparisonSummary}</p>
            <div className="mt-5">
              <ScenarioGroupedBarChart items={ordered} />
            </div>
          </section>

          {/* Monthly Run-Rate Comparison Table */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-sm font-bold text-[#111312]">
              Monthly Unit &amp; P&amp;L Comparison Table
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Metric</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Optimistic</th>
                    <th className="py-2.5 px-4 text-right font-semibold text-[#2E460F]">
                      Realistic
                    </th>
                    <th className="py-2.5 pl-4 text-right font-semibold">Pessimistic</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EFE0] font-mono tabular-nums">
                  {[
                    {
                      label: "Estimated Customers",
                      values: ordered.map((s) => s.estimatedCustomers.toLocaleString()),
                    },
                    {
                      label: "ARPU (Monthly)",
                      values: ordered.map((s) => formatUsd(s.arpuMonthlyUsd)),
                    },
                    {
                      label: "Gross Margin %",
                      values: ordered.map((s) => `${s.grossMarginPct.toFixed(1)}%`),
                    },
                    {
                      label: "Monthly Revenue (Customers × ARPU)",
                      values: ordered.map((s) => formatUsd(s.monthlyRevenueUsd)),
                      bold: true,
                    },
                    {
                      label: "Cost of Goods Sold (COGS)",
                      values: ordered.map((s) => formatUsd(s.cogsMonthlyUsd)),
                    },
                    {
                      label: "Gross Profit (Revenue − COGS)",
                      values: ordered.map((s) => formatUsd(s.grossProfitMonthlyUsd)),
                      bold: true,
                    },
                    {
                      label: "Operating Expenses (OpEx)",
                      values: ordered.map((s) => formatUsd(s.operatingExpensesMonthlyUsd)),
                    },
                    {
                      label: "Marketing Expenses",
                      values: ordered.map((s) => formatUsd(s.marketingExpensesMonthlyUsd)),
                    },
                    {
                      label: "Net Profit / Loss",
                      values: ordered.map((s) => formatUsd(s.netProfitMonthlyUsd, true)),
                      bold: true,
                      signedNums: ordered.map((s) => s.netProfitMonthlyUsd),
                    },
                    {
                      label: "Break-Even Customers",
                      values: ordered.map((s) => s.breakEvenCustomers.toLocaleString()),
                    },
                    {
                      label: "Est. Break-Even Months",
                      values: ordered.map((s) =>
                        s.breakEvenMonths !== null ? `${s.breakEvenMonths} mo` : "Not reached"
                      ),
                    },
                  ].map((row) => (
                    <tr key={row.label} className="hover:bg-[#FAFDF7]">
                      <td className="py-2.5 pr-4 font-sans text-[#1F2719] font-medium">
                        {row.label}
                      </td>
                      {row.values.map((val, idx) => {
                        const signed = row.signedNums?.[idx];
                        const color =
                          signed !== undefined
                            ? signed >= 0
                              ? "text-[#355211]"
                              : "text-rose-700"
                            : "text-[#111312]";
                        return (
                          <td
                            key={idx}
                            className={`py-2.5 px-4 text-right last:pl-4 last:pr-0 ${
                              row.bold ? "font-bold" : ""
                            } ${color}`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Year-1 Cumulative Comparison */}
            <h4 className="mt-6 font-display text-sm font-bold text-[#111312]">
              Year-1 Cumulative Comparison
            </h4>
            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Metric</th>
                    <th className="py-2 px-4 text-right font-semibold">Optimistic</th>
                    <th className="py-2 px-4 text-right font-semibold text-[#2E460F]">Realistic</th>
                    <th className="py-2 pl-4 text-right font-semibold">Pessimistic</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EFE0] font-mono tabular-nums">
                  <tr className="hover:bg-[#FAFDF7]">
                    <td className="py-2.5 pr-4 font-sans font-medium text-[#1F2719]">
                      Year-1 Total Revenue
                    </td>
                    {ordered.map((s) => (
                      <td key={s.label} className="py-2.5 px-4 text-right last:pr-0 text-[#111312]">
                        {formatUsd(s.year1RevenueUsd)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-[#FAFDF7]">
                    <td className="py-2.5 pr-4 font-sans font-medium text-[#1F2719]">
                      Year-1 Total Costs
                    </td>
                    {ordered.map((s) => (
                      <td key={s.label} className="py-2.5 px-4 text-right last:pr-0 text-[#111312]">
                        {formatUsd(s.year1CostsUsd)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-[#FAFDF7]">
                    <td className="py-2.5 pr-4 font-sans font-semibold text-[#111312]">
                      Year-1 Net Profit / Loss
                    </td>
                    {ordered.map((s) => (
                      <td
                        key={s.label}
                        className={`py-2.5 px-4 text-right font-bold last:pr-0 ${
                          s.year1NetUsd >= 0 ? "text-[#355211]" : "text-rose-700"
                        }`}
                      >
                        {formatUsd(s.year1NetUsd, true)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Per-Scenario Assumptions, Break-Even & Financial Risks */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {ordered.map((s) => (
              <section
                key={s.label}
                className="flex flex-col rounded-2xl border border-[#D4E2C0] bg-white p-5 text-xs"
              >
                <h3 className="font-display text-sm font-bold text-[#111312]">
                  {s.label} — Details &amp; Risks
                </h3>
                <p className="mt-2 rounded-lg bg-[#FAFDF7] px-3 py-2 leading-relaxed text-[#384132]">
                  <span className="font-semibold text-[#2E460F]">Break-Even:</span>{" "}
                  {s.breakEvenSummary}
                </p>

                <p className="mt-4 font-semibold text-[#111312]">Key Assumptions</p>
                <ul className="mt-1.5 space-y-1 text-[#464F40]">
                  {s.assumptions.map((a) => (
                    <li key={a}>· {a}</li>
                  ))}
                </ul>

                <p className="mt-4 font-semibold text-rose-800">Financial Risks</p>
                <ul className="mt-1.5 space-y-1 text-[#464F40]">
                  {s.financialRisks.map((r) => (
                    <li key={r}>· {r}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Sensitivity Drivers & Recommendations */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6 text-xs">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                Key Sensitivity Drivers
              </h3>
              <ul className="mt-3 space-y-1.5 leading-relaxed text-[#3F4839]">
                {dsa.keySensitivityDrivers.map((d) => (
                  <li key={d}>· {d}</li>
                ))}
              </ul>
            </section>
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6 text-xs">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                Financial Recommendations
              </h3>
              <ul className="mt-3 space-y-1.5 leading-relaxed text-[#3F4839]">
                {dsa.recommendations.map((r) => (
                  <li key={r}>· {r}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. STARTUP IDEA VALIDATION REPORT VIEW
// ============================================================================

interface IdeaValidationReportViewProps {
  startupId: string;
  customer: CustomerResearchOutput | null;
  onGoRefine?: () => void;
}

export const IdeaValidationReportView: React.FC<IdeaValidationReportViewProps> = ({
  startupId,
  customer,
  onGoRefine,
}) => {
  const [viewMode, setViewMode] = useState<"structured" | "markdown">("structured");
  const [downloading, setDownloading] = useState(false);

  const md = useReportMarkdown(startupId, "idea_validation", viewMode === "markdown");

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadServerMarkdown(startupId, "idea_validation");
    } finally {
      setDownloading(false);
    }
  };

  const val = customer?.startupIdeaValidation;
  if (!customer || !val) {
    return (
      <EmptyReportCard
        title="Startup Idea Validation Unavailable"
        message="This analysis does not yet include a Startup Idea Validation report from the Customer Research Agent. Run a refinement targeting the Customer Research Agent to generate it."
        onGoRefine={onGoRefine}
      />
    );
  }

  return (
    <div className="space-y-6">
      <ReportHeaderBar
        title="Startup Idea Validation Report"
        subtitle={`Customer Research Agent · ${val.genuineProblemAssessment.verdict} · ${val.problemSolutionFit.fitRating}`}
        viewMode={viewMode}
        onChangeMode={setViewMode}
        onDownload={handleDownload}
        downloading={downloading}
      />

      {viewMode === "markdown" ? (
        <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5">
          <MarkdownViewer
            markdown={md.markdown}
            filename={md.filename}
            title={md.title}
            loading={md.loading}
            error={md.error}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Evidence-Honesty Notice */}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/75 p-4 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Evidence Honesty Notice</p>
              <p className="mt-0.5 leading-relaxed">
                {val.genuineProblemAssessment.evidenceDisclaimer}
              </p>
            </div>
          </div>

          {/* 1. Problem Validation Report */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                1. Problem Validation Report
              </h3>
              <span className="text-xs font-semibold text-[#4F6F1F]">
                {val.genuineProblemAssessment.verdict}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#3F4839]">
              {val.genuineProblemAssessment.summary}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#525B4B]">
              <span className="font-semibold text-[#111312]">Why It Matters:</span>{" "}
              {val.genuineProblemAssessment.whyItMatters}
            </p>

            {/* Severity & Frequency Table */}
            <h4 className="mt-5 text-xs font-bold text-[#111312]">
              Problem Severity &amp; Frequency
            </h4>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Problem</th>
                    <th className="py-2 pr-4 text-right font-semibold">Severity</th>
                    <th className="py-2 pr-4 font-semibold">Frequency</th>
                    <th className="py-2 pr-4 font-semibold">Impact of Inaction</th>
                    <th className="py-2 font-semibold">Current Alternative</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EFE0]">
                  {val.problemSeverityAndFrequency.map((p) => (
                    <tr key={p.problem} className="hover:bg-[#FAFDF7]">
                      <td className="py-2.5 pr-4 font-semibold text-[#111312]">{p.problem}</td>
                      <td className="py-2.5 pr-4 text-right font-mono font-semibold text-[#4F6F1F] tabular-nums">
                        {p.severityScore}/10
                      </td>
                      <td className="py-2.5 pr-4 text-[#3F4839] whitespace-nowrap">
                        {p.frequency}
                      </td>
                      <td className="py-2.5 pr-4 text-[#464F40]">{p.impactOfInaction}</td>
                      <td className="py-2.5 text-[#525B4B]">{p.currentAlternative}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Existing Alternatives Table */}
            <h4 className="mt-6 text-xs font-bold text-[#111312]">
              Existing Alternatives &amp; Competitors
            </h4>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Alternative</th>
                    <th className="py-2 pr-4 font-semibold">Type</th>
                    <th className="py-2 pr-4 font-semibold">Strengths</th>
                    <th className="py-2 pr-4 font-semibold">Limitations</th>
                    <th className="py-2 font-semibold">Switching Friction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EFE0]">
                  {val.existingAlternatives.map((alt) => (
                    <tr key={alt.alternative} className="hover:bg-[#FAFDF7]">
                      <td className="py-2.5 pr-4 font-semibold text-[#111312]">
                        {alt.alternative}
                      </td>
                      <td className="py-2.5 pr-4 text-[#5A6353] whitespace-nowrap">{alt.type}</td>
                      <td className="py-2.5 pr-4 text-[#2F4511]">{alt.strengths}</td>
                      <td className="py-2.5 pr-4 text-[#464F40]">{alt.limitations}</td>
                      <td className={`py-2.5 whitespace-nowrap ${severityTextClass(alt.switchingFriction)}`}>
                        {alt.switchingFriction}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Target Customer Analysis & WTP */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6 text-xs">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                2. Target Customer Analysis
              </h3>
              <dl className="mt-3 divide-y divide-[#E6EEDC]">
                <div className="py-2.5 first:pt-0">
                  <dt className="font-semibold text-[#355211]">Primary Buyer</dt>
                  <dd className="mt-0.5 text-[#3F4839]">{val.targetCustomerAnalysis.primaryBuyer}</dd>
                </div>
                <div className="py-2.5">
                  <dt className="font-semibold text-[#355211]">End User</dt>
                  <dd className="mt-0.5 text-[#3F4839]">{val.targetCustomerAnalysis.endUser}</dd>
                </div>
                <div className="py-2.5">
                  <dt className="font-semibold text-[#355211]">Early Adopter Profile</dt>
                  <dd className="mt-0.5 text-[#3F4839]">
                    {val.targetCustomerAnalysis.earlyAdopterProfile}
                  </dd>
                </div>
                <div className="py-2.5 last:pb-0">
                  <dt className="font-semibold text-[#355211]">Reachability</dt>
                  <dd className="mt-0.5 text-[#3F4839]">
                    {val.targetCustomerAnalysis.reachabilityNote}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6 text-xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#111312]">
                  Willingness-to-Pay Assessment
                </h3>
                <span className="text-[11px] font-medium text-[#5A6353]">
                  {val.willingnessToPayAssessment.validationStatus}
                </span>
              </div>
              <p className="mt-2 leading-relaxed text-[#3F4839]">
                {val.willingnessToPayAssessment.summary}
              </p>
              <p className="mt-2.5 text-[#4C5546]">
                Pricing Sensitivity:{" "}
                <span className={severityTextClass(val.willingnessToPayAssessment.pricingSensitivity)}>
                  {val.willingnessToPayAssessment.pricingSensitivity}
                </span>
              </p>
              <p className="mt-3 font-semibold text-[#111312]">Key Signals to Test</p>
              <ul className="mt-1.5 space-y-1 text-[#464F40]">
                {val.willingnessToPayAssessment.keySignalsToTest.map((sig) => (
                  <li key={sig}>· {sig}</li>
                ))}
              </ul>
            </section>
          </div>

          {/* 3. Problem-Solution Fit */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                3. Problem-Solution Fit Assessment
              </h3>
              <span className="font-semibold text-[#4F6F1F]">
                {val.problemSolutionFit.fitRating}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#3F4839]">
              {val.problemSolutionFit.summary}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl bg-[#FAFDF7] p-4">
                <p className="font-semibold text-[#111312]">Key Fit Assumptions</p>
                <ul className="mt-1.5 space-y-1 text-[#464F40]">
                  {val.problemSolutionFit.keyAssumptions.map((a) => (
                    <li key={a}>· {a}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl bg-[#FAFDF7] p-4">
                <p className="font-semibold text-amber-800">Biggest Fit Risk</p>
                <p className="mt-1.5 leading-relaxed text-[#3F4839]">
                  {val.problemSolutionFit.biggestFitRisk}
                </p>
              </div>
            </div>
          </section>

          {/* 4. Critical Assumptions & PMF Assumptions */}
          <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-sm font-bold text-[#111312]">
              4. Critical Assumptions &amp; Product-Market Fit Assumptions
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">PMF Assumption</th>
                    <th className="py-2 pr-4 font-semibold">Risk</th>
                    <th className="py-2 pr-4 font-semibold">How to Test</th>
                    <th className="py-2 font-semibold">Falsification Criteria</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EFE0]">
                  {val.productMarketFitAssumptions.map((item) => (
                    <tr key={item.assumption} className="hover:bg-[#FAFDF7]">
                      <td className="py-2.5 pr-4 font-semibold text-[#111312]">
                        {item.assumption}
                      </td>
                      <td className={`py-2.5 pr-4 whitespace-nowrap ${severityTextClass(item.riskLevel)}`}>
                        {item.riskLevel}
                      </td>
                      <td className="py-2.5 pr-4 text-[#3F4839]">{item.howToTest}</td>
                      <td className="py-2.5 text-[#525B4B]">{item.falsificationCriteria}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {val.criticalAssumptions.length > 0 && (
              <div className="mt-5 border-t border-[#E6EEDC] pt-4">
                <h4 className="text-xs font-bold text-[#111312]">
                  Prioritized Critical Assumptions
                </h4>
                <div className="mt-2 divide-y divide-[#E8EFE0] text-xs">
                  {val.criticalAssumptions.map((ca) => (
                    <div
                      key={ca.assumption}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-2"
                    >
                      <span className="text-[#111312]">
                        <span className="font-mono font-semibold text-[#4F6F1F] tabular-nums">
                          P{ca.validationPriority}
                        </span>{" "}
                        · {ca.assumption}
                      </span>
                      <span className="text-[11px] text-[#5A6353]">
                        {ca.category} ·{" "}
                        <span className={severityTextClass(ca.riskLevel)}>{ca.riskLevel}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 5. Customer Interview Questions & 6. Validation Experiments */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                5. Customer Interview Questions
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {customer.validationQuestions.map((q) => (
                  <div key={q.question} className="py-3 text-xs first:pt-0 last:pb-0">
                    <p className="font-semibold text-[#111312]">“{q.question}”</p>
                    <p className="mt-1 text-[11px] text-[#5A6353]">Tests: {q.whatItTests}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                6. Validation Experiments
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {customer.validationExperiments.map((exp) => (
                  <div key={exp.experiment} className="py-3 text-xs first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-[#111312]">{exp.experiment}</p>
                      <span className="font-mono text-[11px] text-[#5A6353]">{exp.timeline}</span>
                    </div>
                    <p className="mt-1 text-[#3F4839]">Hypothesis: {exp.hypothesis}</p>
                    <p className="mt-1 font-medium text-[#355211]">
                      Success Metric: {exp.successMetric}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 7. Risks & Recommendations + 8. Evidence Gaps */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6 text-xs">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                7. Risks &amp; Recommendations
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {val.majorBusinessRisks.map((r) => (
                  <div key={r.risk} className="py-2.5 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-[#111312]">
                        {r.category} · {r.risk}
                      </span>
                      <span className={severityTextClass(r.severity)}>{r.severity}</span>
                    </div>
                    <p className="mt-1 text-[#464F40]">Mitigation: {r.mitigation}</p>
                  </div>
                ))}
              </div>
              {val.recommendations.length > 0 && (
                <div className="mt-4 border-t border-[#E6EEDC] pt-3">
                  <p className="font-semibold text-[#355211]">Recommended Next Steps</p>
                  <ul className="mt-1.5 space-y-1 text-[#3F4839]">
                    {val.recommendations.map((rec) => (
                      <li key={rec}>· {rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6 text-xs">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                8. Evidence Gaps
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC]">
                {val.evidenceGaps.map((g) => (
                  <div key={g.gap} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-semibold text-[#111312]">{g.gap}</p>
                    <p className="mt-1 text-[#464F40]">Why it matters: {g.whyItMatters}</p>
                    <p className="mt-1 font-medium text-[#355211]">
                      How to gather evidence: {g.howToGatherEvidence}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
