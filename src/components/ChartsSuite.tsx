import React, { useState } from "react";
import type {
  CoordinatorReport,
  CustomerResearchOutput,
  FinancialRiskOutput,
  MarketResearchOutput,
} from "../types/analysis";

interface ChartsSuiteProps {
  report: CoordinatorReport | null;
  market: MarketResearchOutput | null;
  customer: CustomerResearchOutput | null;
  finance: FinancialRiskOutput | null;
}

function formatUsdCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${Math.round(abs)}`;
}

function formatMillions(millions: number): string {
  if (millions >= 1000) return `$${(millions / 1000).toFixed(2)}B`;
  if (millions >= 1) return `$${millions.toFixed(1)}M`;
  return `$${(millions * 1000).toFixed(0)}K`;
}

const EmptyChartNotice: React.FC<{ title: string; reason: string }> = ({ title, reason }) => (
  <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
    <h3 className="font-display text-base font-semibold text-slate-100">{title}</h3>
    <p className="mt-2 text-xs text-slate-400">{reason}</p>
  </div>
);

export const ChartsSuite: React.FC<ChartsSuiteProps> = ({
  report,
  market,
  customer,
  finance,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [hoveredComp, setHoveredComp] = useState<string | null>(null);
  const [hoveredRisk, setHoveredRisk] = useState<string | null>(null);

  const criteriaRows = report
    ? [
        { label: "Market Opportunity", ...report.startupValidationScore.criteria.marketOpportunity },
        {
          label: "Customer Problem Strength",
          ...report.startupValidationScore.criteria.customerProblemStrength,
        },
        { label: "Product Feasibility", ...report.startupValidationScore.criteria.productFeasibility },
        {
          label: "Competitive Differentiation",
          ...report.startupValidationScore.criteria.competitiveDifferentiation,
        },
        { label: "Revenue Potential", ...report.startupValidationScore.criteria.revenuePotential },
        { label: "Financial Viability", ...report.startupValidationScore.criteria.financialViability },
        {
          label: "Execution Feasibility",
          ...report.startupValidationScore.criteria.executionDifficulty,
        },
      ]
    : [];

  // Financial projection bounds
  const projections = finance?.monthlyProjections12M ?? [];
  const maxRevExp = Math.max(
    1,
    ...projections.flatMap((m) => [m.revenueUsd, m.expensesUsd])
  );
  const cashValues = projections.map((m) => m.cumulativeCashflowUsd);
  const minCash = Math.min(0, ...cashValues);
  const maxCash = Math.max(1, ...cashValues);
  const cashSpan = Math.max(1, maxCash - minCash);

  // Scenario bounds
  const scenarioEntries = finance
    ? [
        { key: "Optimistic", ...finance.scenarios.optimistic, color: "#10B981" },
        { key: "Moderate", ...finance.scenarios.moderate, color: "#6366F1" },
        { key: "Pessimistic", ...finance.scenarios.pessimistic, color: "#F59E0B" },
      ]
    : [];
  const maxScenarioVal = Math.max(
    1,
    ...scenarioEntries.flatMap((s) => [s.year1RevenueUsd, s.year1CostsUsd])
  );

  // Risk matrix points
  const combinedRisks = [
    ...(finance?.financialRisks.map((r) => ({
      title: r.risk,
      category: "Financial",
      likelihood: r.likelihoodScore,
      impact: r.impactScore,
      mitigation: r.mitigation,
    })) ?? []),
    ...(finance?.businessRisks.map((r) => ({
      title: r.risk,
      category: r.category,
      likelihood: r.likelihoodScore,
      impact: r.impactScore,
      mitigation: r.mitigation,
    })) ?? []),
  ];

  // Market opportunity metrics
  const tamVal = report?.tamSamSom.tamUsdMillions ?? market?.marketSize.tam.numericUsdMillions ?? 0;
  const samVal = report?.tamSamSom.samUsdMillions ?? market?.marketSize.sam.numericUsdMillions ?? 0;
  const somVal = report?.tamSamSom.somUsdMillions ?? market?.marketSize.som.numericUsdMillions ?? 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Startup Validation Score Chart & TAM/SAM/SOM */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* 1. Startup Validation Score Chart */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 xl:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Startup Validation Score Breakdown
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Weighted 0–100 evaluation across seven structural dimensions
              </p>
            </div>
            {report && (
              <div className="font-mono text-lg font-semibold text-indigo-300 tabular-nums">
                {report.startupValidationScore.overallScore} / 100
              </div>
            )}
          </div>

          {report ? (
            <div className="mt-5 space-y-3.5">
              {criteriaRows.map((c) => (
                <div key={c.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{c.label}</span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {c.score}/100 · Weight {c.weightPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, c.score))}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{c.explanation}</p>
                </div>
              ))}
              <p className="mt-4 border-t border-slate-800 pt-3 text-[11px] leading-relaxed text-slate-400">
                {report.startupValidationScore.disclaimer}
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-400">Validation score data unavailable.</p>
          )}
        </div>

        {/* 2. TAM / SAM / SOM Visualization */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 xl:col-span-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            TAM / SAM / SOM Market Sizing
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Nested market opportunity tiers in USD (labeled estimates)
          </p>

          {tamVal > 0 ? (
            <div className="mt-5 flex flex-col items-center">
              <svg viewBox="0 0 280 220" className="h-52 w-full max-w-[280px]">
                <circle
                  cx="140"
                  cy="110"
                  r="95"
                  fill="rgba(59, 130, 246, 0.12)"
                  stroke="#3B82F6"
                  strokeWidth="1.5"
                />
                <circle
                  cx="140"
                  cy="132"
                  r={Math.max(36, Math.min(72, 95 * Math.sqrt(samVal / Math.max(1, tamVal))))}
                  fill="rgba(99, 102, 241, 0.22)"
                  stroke="#6366F1"
                  strokeWidth="1.5"
                />
                <circle
                  cx="140"
                  cy="154"
                  r={Math.max(18, Math.min(44, 95 * Math.sqrt(somVal / Math.max(1, tamVal))))}
                  fill="rgba(16, 185, 129, 0.28)"
                  stroke="#10B981"
                  strokeWidth="1.5"
                />
                <text x="140" y="34" textAnchor="middle" fill="#93C5FD" fontSize="11" fontWeight="600">
                  TAM {formatMillions(tamVal)}
                </text>
                <text x="140" y="88" textAnchor="middle" fill="#C7D2FE" fontSize="11" fontWeight="600">
                  SAM {formatMillions(samVal)}
                </text>
                <text x="140" y="158" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontWeight="600">
                  SOM {formatMillions(somVal)}
                </text>
              </svg>

              <div className="mt-3 w-full space-y-2 border-t border-slate-800 pt-3 text-xs">
                {market && (
                  <>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">TAM ({market.marketSize.tam.classification})</span>
                      <span className="font-mono text-slate-200 tabular-nums">{market.marketSize.tam.valueLabel}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">SAM ({market.marketSize.sam.classification})</span>
                      <span className="font-mono text-slate-200 tabular-nums">{market.marketSize.sam.valueLabel}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">SOM ({market.marketSize.som.classification})</span>
                      <span className="font-mono text-slate-200 tabular-nums">{market.marketSize.som.valueLabel}</span>
                    </div>
                  </>
                )}
                {report && (
                  <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
                    {report.tamSamSom.confidenceNote}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-400">Market sizing data unavailable.</p>
          )}
        </div>
      </div>

      {/* Row 2: Market Opportunity Trends & Competitor Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 3. Market Opportunity & Trend Impact Chart */}
        {market ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Market Opportunity & Trend Impact
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Estimated CAGR {market.growthPotential.cagrEstimatePct}% ({market.growthPotential.timeframe}) · {market.growthPotential.classification}
                </p>
              </div>
            </div>
            <div className="mt-5 space-y-3.5">
              {market.marketTrends.map((t) => (
                <div key={t.trend}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-200">{t.trend}</span>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      {t.impactScore}/10 · {t.classification}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${Math.min(100, t.impactScore * 10)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <EmptyChartNotice
            title="Market Opportunity & Trend Impact"
            reason="Market Research Agent did not complete for this run."
          />
        )}

        {/* 4. Competitor Comparison Chart */}
        {market && market.competitors.length > 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Competitor Positioning Matrix
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Market Presence (X) vs Strategic Differentiation (Y)
            </p>

            <div className="mt-4">
              <svg viewBox="0 0 420 240" className="w-full">
                {/* Grid */}
                <rect x="48" y="16" width="350" height="184" fill="#080D1A" stroke="#1E293B" />
                <line x1="223" y1="16" x2="223" y2="200" stroke="#1E293B" strokeDasharray="4 4" />
                <line x1="48" y1="108" x2="398" y2="108" stroke="#1E293B" strokeDasharray="4 4" />

                <text x="223" y="224" textAnchor="middle" fill="#64748B" fontSize="10">
                  Market Presence Score (0–100)
                </text>
                <text
                  x="16"
                  y="108"
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10"
                  transform="rotate(-90 16 108)"
                >
                  Differentiation (0–100)
                </text>

                {market.competitors.map((c, idx) => {
                  const cx = 48 + (c.marketPresenceScore / 100) * 350;
                  const cy = 200 - (c.differentiationScore / 100) * 184;
                  const isHovered = hoveredComp === c.name;
                  const palette = ["#6366F1", "#38BDF8", "#10B981", "#F59E0B", "#EC4899"];
                  const color = palette[idx % palette.length];
                  return (
                    <g
                      key={c.name}
                      onMouseEnter={() => setHoveredComp(c.name)}
                      onMouseLeave={() => setHoveredComp(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 8 : 6}
                        fill={color}
                        stroke="#0F172A"
                        strokeWidth="1.5"
                      />
                      <text
                        x={Math.min(350, cx + 10)}
                        y={Math.max(28, cy + 4)}
                        fill="#E2E8F0"
                        fontSize="10"
                        fontWeight="500"
                      >
                        {c.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
              {hoveredComp && (
                <div className="mt-2 rounded-lg border border-slate-800 bg-[#080D1A] p-2.5 text-xs text-slate-300">
                  {(() => {
                    const comp = market.competitors.find((c) => c.name === hoveredComp);
                    if (!comp) return null;
                    return (
                      <span>
                        <strong className="text-slate-100">{comp.name}:</strong>{" "}
                        {comp.positioning} (Presence {comp.marketPresenceScore}/100, Diff{" "}
                        {comp.differentiationScore}/100)
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        ) : (
          <EmptyChartNotice
            title="Competitor Positioning Matrix"
            reason="Competitor comparison data unavailable."
          />
        )}
      </div>

      {/* Row 3: Customer Segment Chart & 12-Month Revenue Projection */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 5. Customer Segment Chart */}
        {customer ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 lg:col-span-5">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Customer Segment Distribution
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Estimated addressable segment share & urgency score (1–10)
            </p>

            {/* Proportional stacked bar */}
            <div className="mt-5 flex h-4 w-full overflow-hidden rounded-lg bg-slate-800">
              {customer.targetSegments.map((seg, idx) => {
                const colors = ["bg-indigo-500", "bg-blue-500", "bg-emerald-500", "bg-amber-500"];
                return (
                  <div
                    key={seg.segmentName}
                    className={colors[idx % colors.length]}
                    style={{ width: `${seg.estimatedSharePct}%` }}
                    title={`${seg.segmentName}: ${seg.estimatedSharePct}%`}
                  />
                );
              })}
            </div>

            <div className="mt-5 space-y-3">
              {customer.targetSegments.map((seg, idx) => {
                const dots = ["bg-indigo-500", "bg-blue-500", "bg-emerald-500", "bg-amber-500"];
                return (
                  <div
                    key={seg.segmentName}
                    className="border-b border-slate-800/80 pb-2.5 last:border-0"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-100">
                        <span className={`h-2.5 w-2.5 rounded-sm ${dots[idx % dots.length]}`} />
                        {seg.segmentName}
                      </span>
                      <span className="font-mono text-slate-300 tabular-nums shrink-0">
                        {seg.estimatedSharePct}% · Urgency {seg.urgencyScore}/10
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{seg.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="lg:col-span-5">
            <EmptyChartNotice
              title="Customer Segment Distribution"
              reason="Customer Research Agent did not complete for this run."
            />
          </div>
        )}

        {/* 6. Revenue Projection Chart (12M Revenue vs Expenses) */}
        {finance && projections.length > 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100">
                  12-Month Revenue vs Operating Expenses
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Moderate baseline monthly projection (USD, modeled assumptions)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" /> Revenue
                </span>
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" /> Expenses
                </span>
              </div>
            </div>

            <div className="mt-4">
              <svg viewBox="0 0 560 220" className="w-full">
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 185 - ratio * 155;
                  return (
                    <g key={ratio}>
                      <line x1="56" y1={y} x2="544" y2={y} stroke="#1E293B" strokeWidth="1" />
                      <text
                        x="50"
                        y={y + 3}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize="9.5"
                        className="font-mono"
                      >
                        {formatUsdCompact(maxRevExp * ratio)}
                      </text>
                    </g>
                  );
                })}

                {projections.map((m, idx) => {
                  const groupX = 64 + idx * 40;
                  const revH = (m.revenueUsd / maxRevExp) * 155;
                  const expH = (m.expensesUsd / maxRevExp) * 155;
                  return (
                    <g
                      key={m.month}
                      onMouseEnter={() => setHoveredMonth(m.month)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={groupX}
                        y={185 - revH}
                        width="13"
                        height={Math.max(2, revH)}
                        rx="2"
                        fill={hoveredMonth === m.month ? "#818CF8" : "#6366F1"}
                      />
                      <rect
                        x={groupX + 15}
                        y={185 - expH}
                        width="13"
                        height={Math.max(2, expH)}
                        rx="2"
                        fill="#475569"
                      />
                      <text
                        x={groupX + 14}
                        y="204"
                        textAnchor="middle"
                        fill="#94A3B8"
                        fontSize="9.5"
                        className="font-mono"
                      >
                        M{m.month}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {hoveredMonth !== null && (
                <div className="mt-2 flex flex-wrap items-center justify-between rounded-lg border border-slate-800 bg-[#080D1A] px-3 py-2 font-mono text-xs text-slate-200 tabular-nums">
                  {(() => {
                    const row = projections.find((p) => p.month === hoveredMonth);
                    if (!row) return null;
                    return (
                      <>
                        <span>Month {row.month}</span>
                        <span>Customers: {row.customers}</span>
                        <span>Revenue: {formatUsdCompact(row.revenueUsd)}</span>
                        <span>Expenses: {formatUsdCompact(row.expensesUsd)}</span>
                        <span className={row.netProfitUsd >= 0 ? "text-emerald-400" : "text-amber-400"}>
                          Net: {formatUsdCompact(row.netProfitUsd)}
                        </span>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="lg:col-span-7">
            <EmptyChartNotice
              title="12-Month Revenue vs Operating Expenses"
              reason="Financial & Risk Agent did not complete for this run."
            />
          </div>
        )}
      </div>

      {/* Row 4: Break-Even Trajectory & Expense Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 7. Break-Even Chart (Cumulative Cashflow Curve) */}
        {finance && projections.length > 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Break-Even & Cumulative Cashflow Curve
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Break-even target: {finance.breakEvenAnalysis.breakEvenCustomers} active customers (~{finance.breakEvenAnalysis.breakEvenMonths} months)
                </p>
              </div>
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                Initial CapEx: {formatUsdCompact(finance.initialInvestmentUsd)}
              </span>
            </div>

            <div className="mt-4">
              <svg viewBox="0 0 560 210" className="w-full">
                {(() => {
                  const zeroY = 20 + ((maxCash - 0) / cashSpan) * 155;
                  const points = projections
                    .map((m, idx) => {
                      const x = 64 + idx * 42;
                      const y = 20 + ((maxCash - m.cumulativeCashflowUsd) / cashSpan) * 155;
                      return `${x},${y}`;
                    })
                    .join(" ");

                  return (
                    <>
                      {/* Zero break-even line */}
                      <line
                        x1="56"
                        y1={zeroY}
                        x2="544"
                        y2={zeroY}
                        stroke="#10B981"
                        strokeDasharray="4 4"
                        strokeWidth="1.2"
                      />
                      <text x="50" y={zeroY + 3} textAnchor="end" fill="#10B981" fontSize="9.5">
                        $0
                      </text>
                      <text x="50" y="24" textAnchor="end" fill="#64748B" fontSize="9.5">
                        {formatUsdCompact(maxCash)}
                      </text>
                      <text x="50" y="176" textAnchor="end" fill="#64748B" fontSize="9.5">
                        {formatUsdCompact(minCash)}
                      </text>

                      <polyline
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="2.5"
                        points={points}
                      />

                      {projections.map((m, idx) => {
                        const x = 64 + idx * 42;
                        const y = 20 + ((maxCash - m.cumulativeCashflowUsd) / cashSpan) * 155;
                        return (
                          <g key={m.month}>
                            <circle
                              cx={x}
                              cy={y}
                              r="4"
                              fill={m.cumulativeCashflowUsd >= 0 ? "#10B981" : "#38BDF8"}
                            />
                            <text
                              x={x}
                              y="196"
                              textAnchor="middle"
                              fill="#94A3B8"
                              fontSize="9.5"
                              className="font-mono"
                            >
                              M{m.month}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                {finance.breakEvenAnalysis.formulaExplanation}
              </p>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-7">
            <EmptyChartNotice
              title="Break-Even & Cumulative Cashflow Curve"
              reason="Financial projections unavailable."
            />
          </div>
        )}

        {/* 8. Expense Breakdown Chart */}
        {finance ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 lg:col-span-5">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Monthly Operating Expense Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Fixed vs variable monthly burn structure
            </p>

            {(() => {
              const totalOpex = Math.max(
                1,
                finance.monthlyOperatingExpenses.reduce((s, e) => s + e.monthlyUsd, 0)
              );
              return (
                <div className="mt-5 space-y-3">
                  {finance.monthlyOperatingExpenses.map((exp) => {
                    const pct = Math.round((exp.monthlyUsd / totalOpex) * 100);
                    return (
                      <div key={exp.category}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-200">
                            {exp.category}{" "}
                            <span className="text-slate-500">({exp.type})</span>
                          </span>
                          <span className="font-mono text-slate-300 tabular-nums">
                            {formatUsdCompact(exp.monthlyUsd)}/mo ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              exp.type === "Fixed" ? "bg-indigo-500" : "bg-sky-500"
                            }`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="mt-4 flex justify-between border-t border-slate-800 pt-3 font-mono text-xs text-slate-200 tabular-nums">
                    <span>Total Modeled Monthly Burn</span>
                    <span>{formatUsdCompact(totalOpex)}/mo</span>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="lg:col-span-5">
            <EmptyChartNotice
              title="Monthly Operating Expense Breakdown"
              reason="Expense breakdown unavailable."
            />
          </div>
        )}
      </div>

      {/* Row 5: Scenario Comparison Chart & Risk Assessment Matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 9. Scenario Comparison Chart */}
        {finance ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Year-1 Financial Scenario Comparison
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Optimistic vs Moderate vs Pessimistic Year-1 Revenue & Costs
            </p>

            <div className="mt-5 space-y-5">
              {scenarioEntries.map((sc) => (
                <div key={sc.key} className="space-y-2 border-b border-slate-800/80 pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-100">
                      {sc.key} Case ({sc.endMonthCustomers} M12 customers)
                    </span>
                    <span
                      className={`font-mono font-medium tabular-nums ${
                        sc.year1NetUsd >= 0 ? "text-emerald-400" : "text-amber-400"
                      }`}
                    >
                      Net: {formatUsdCompact(sc.year1NetUsd)}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="w-16 text-slate-400">Revenue</span>
                      <div className="h-2 flex-1 rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(sc.year1RevenueUsd / maxScenarioVal) * 100}%`,
                            backgroundColor: sc.color,
                          }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-slate-200 tabular-nums">
                        {formatUsdCompact(sc.year1RevenueUsd)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="w-16 text-slate-400">Costs</span>
                      <div className="h-2 flex-1 rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-slate-500"
                          style={{
                            width: `${(sc.year1CostsUsd / maxScenarioVal) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-slate-300 tabular-nums">
                        {formatUsdCompact(sc.year1CostsUsd)}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">{sc.keyAssumptions}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <EmptyChartNotice
            title="Year-1 Financial Scenario Comparison"
            reason="Scenario modeling unavailable."
          />
        )}

        {/* 10. Risk Assessment Chart */}
        {combinedRisks.length > 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Risk Assessment Matrix (Likelihood × Impact)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Hover any risk node to inspect category and mitigation plan
            </p>

            <div className="mt-4">
              <svg viewBox="0 0 420 230" className="w-full">
                <rect x="46" y="14" width="356" height="176" fill="#080D1A" stroke="#1E293B" />
                {/* High severity zone tint */}
                <rect x="224" y="14" width="178" height="88" fill="rgba(239, 68, 68, 0.08)" />
                <line x1="224" y1="14" x2="224" y2="190" stroke="#1E293B" strokeDasharray="4 4" />
                <line x1="46" y1="102" x2="402" y2="102" stroke="#1E293B" strokeDasharray="4 4" />

                <text x="224" y="216" textAnchor="middle" fill="#64748B" fontSize="10">
                  Likelihood (1–10)
                </text>
                <text
                  x="15"
                  y="102"
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10"
                  transform="rotate(-90 15 102)"
                >
                  Impact (1–10)
                </text>

                {combinedRisks.map((r, idx) => {
                  const jitter = ((idx % 3) - 1) * 4;
                  const cx = 46 + ((r.likelihood - 0.5) / 10) * 356 + jitter;
                  const cy = 190 - ((r.impact - 0.5) / 10) * 176 + jitter;
                  const severity = r.likelihood * r.impact;
                  const fill =
                    severity >= 50 ? "#EF4444" : severity >= 25 ? "#F59E0B" : "#38BDF8";

                  return (
                    <g
                      key={`${r.title}-${idx}`}
                      onMouseEnter={() => setHoveredRisk(r.title)}
                      onMouseLeave={() => setHoveredRisk(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={cx} cy={cy} r="6.5" fill={fill} stroke="#0F172A" strokeWidth="1.5" />
                    </g>
                  );
                })}
              </svg>

              {hoveredRisk ? (
                <div className="mt-2 rounded-lg border border-slate-800 bg-[#080D1A] p-3 text-xs">
                  {(() => {
                    const risk = combinedRisks.find((r) => r.title === hoveredRisk);
                    if (!risk) return null;
                    return (
                      <div>
                        <p className="font-semibold text-slate-100">
                          [{risk.category}] {risk.title} (L:{risk.likelihood}/10 · I:{risk.impact}/10)
                        </p>
                        <p className="mt-1 text-slate-400">Mitigation: {risk.mitigation}</p>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-slate-500">
                  {combinedRisks.length} tracked financial and operational risks plotted.
                </p>
              )}
            </div>
          </div>
        ) : (
          <EmptyChartNotice
            title="Risk Assessment Matrix"
            reason="Risk matrix data unavailable."
          />
        )}
      </div>

      {/* Row 6: 11. SWOT 2x2 Matrix */}
      {report && (
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
          <h3 className="font-display text-base font-semibold text-slate-100">
            SWOT Strategic Matrix
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Synthesized internal strengths/weaknesses and external opportunities/threats
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-emerald-500/25 bg-[#080D1A] p-4">
              <p className="text-xs font-semibold text-emerald-400">Strengths</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-300">
                {report.swotAnalysis.strengths.map((s) => (
                  <li key={s}>· {s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-amber-500/25 bg-[#080D1A] p-4">
              <p className="text-xs font-semibold text-amber-400">Weaknesses</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-300">
                {report.swotAnalysis.weaknesses.map((w) => (
                  <li key={w}>· {w}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-indigo-500/25 bg-[#080D1A] p-4">
              <p className="text-xs font-semibold text-indigo-400">Opportunities</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-300">
                {report.swotAnalysis.opportunities.map((o) => (
                  <li key={o}>· {o}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-rose-500/25 bg-[#080D1A] p-4">
              <p className="text-xs font-semibold text-rose-400">Threats</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-300">
                {report.swotAnalysis.threats.map((t) => (
                  <li key={t}>· {t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
