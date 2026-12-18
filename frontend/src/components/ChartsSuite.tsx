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

const ProgressBar: React.FC<{ valuePct: number; fill: string; label?: string }> = ({
  valuePct,
  fill,
  label,
}) => {
  const clamped = Math.min(100, Math.max(0, valuePct));
  return (
    <svg
      viewBox="0 0 100 4"
      preserveAspectRatio="none"
      className="h-2 w-full overflow-hidden rounded-full"
      role="img"
      aria-label={label ?? `${Math.round(clamped)}%`}
    >
      <rect x="0" y="0" width="100" height="4" rx="2" fill="#E8EFE0" />
      <rect x="0" y="0" width={clamped} height="4" rx="2" fill={fill} />
    </svg>
  );
};

const EmptyChartNotice: React.FC<{ title: string; reason: string }> = ({ title, reason }) => (
  <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
    <h3 className="font-display text-base font-bold text-[#111312]">{title}</h3>
    <p className="mt-2 text-xs text-[#5A6353]">{reason}</p>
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
        { key: "Optimistic", ...finance.scenarios.optimistic, color: "#355211" },
        { key: "Moderate", ...finance.scenarios.moderate, color: "#5C8324" },
        { key: "Pessimistic", ...finance.scenarios.pessimistic, color: "#B45309" },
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

  // Customer segment stacked SVG cumulative offsets
  const segmentColors = ["#2F4511", "#4F6F1F", "#7EA444", "#B3C992"];
  const segmentDotClasses = ["bg-[#2F4511]", "bg-[#4F6F1F]", "bg-[#7EA444]", "bg-[#B3C992]"];
  const segmentTotal = Math.max(
    1,
    (customer?.targetSegments ?? []).reduce((acc, s) => acc + s.estimatedSharePct, 0)
  );
  let runningX = 0;
  const stackedSegments = (customer?.targetSegments ?? []).map((seg, idx) => {
    const w = (seg.estimatedSharePct / segmentTotal) * 100;
    const x = runningX;
    runningX += w;
    return { seg, x, w, fill: segmentColors[idx % segmentColors.length] };
  });

  return (
    <div className="space-y-6">
      {/* Row 1: Startup Validation Score Chart & TAM/SAM/SOM */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* 1. Startup Validation Score Chart */}
        <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 xl:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#111312]">
                Startup Validation Score Breakdown
              </h3>
              <p className="mt-0.5 text-xs text-[#5A6353]">
                Weighted 0–100 evaluation across seven structural dimensions
              </p>
            </div>
            {report && (
              <div className="font-mono text-lg font-bold text-[#4F6F1F] tabular-nums">
                {report.startupValidationScore.overallScore} / 100
              </div>
            )}
          </div>

          {report ? (
            <div className="mt-5 space-y-3.5">
              {criteriaRows.map((c) => (
                <div key={c.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1B2117]">{c.label}</span>
                    <span className="font-mono text-[#4C5546] tabular-nums">
                      {c.score}/100 · Weight {c.weightPct}%
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar
                      valuePct={c.score}
                      fill="#4F6F1F"
                      label={`${c.label}: ${c.score} out of 100`}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#5E6857]">{c.explanation}</p>
                </div>
              ))}
              <p className="mt-4 border-t border-[#E6EEDC] pt-3 text-[11px] leading-relaxed text-[#5E6857]">
                {report.startupValidationScore.disclaimer}
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#5A6353]">Validation score data unavailable.</p>
          )}
        </div>

        {/* 2. TAM / SAM / SOM Visualization */}
        <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 xl:col-span-5">
          <h3 className="font-display text-base font-bold text-[#111312]">
            TAM / SAM / SOM Market Sizing
          </h3>
          <p className="mt-0.5 text-xs text-[#5A6353]">
            Nested market opportunity tiers in USD (labeled estimates)
          </p>

          {tamVal > 0 ? (
            <div className="mt-5 flex flex-col items-center">
              <svg viewBox="0 0 280 220" className="h-52 w-full max-w-[280px]">
                <circle
                  cx="140"
                  cy="110"
                  r="95"
                  fill="#EFF6E3"
                  stroke="#B8CF97"
                  strokeWidth="1.5"
                />
                <circle
                  cx="140"
                  cy="132"
                  r={Math.max(36, Math.min(72, 95 * Math.sqrt(samVal / Math.max(1, tamVal))))}
                  fill="#D6E6BE"
                  stroke="#7EA444"
                  strokeWidth="1.5"
                />
                <circle
                  cx="140"
                  cy="154"
                  r={Math.max(18, Math.min(44, 95 * Math.sqrt(somVal / Math.max(1, tamVal))))}
                  fill="#4F6F1F"
                  stroke="#2F4511"
                  strokeWidth="1.5"
                />
                <text x="140" y="34" textAnchor="middle" fill="#2F4511" fontSize="11" fontWeight="600">
                  TAM {formatMillions(tamVal)}
                </text>
                <text x="140" y="88" textAnchor="middle" fill="#23340C" fontSize="11" fontWeight="600">
                  SAM {formatMillions(samVal)}
                </text>
                <text x="140" y="158" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="600">
                  SOM {formatMillions(somVal)}
                </text>
              </svg>

              <div className="mt-3 w-full space-y-2 border-t border-[#E6EEDC] pt-3 text-xs">
                {market && (
                  <>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#5A6353]">TAM ({market.marketSize.tam.classification})</span>
                      <span className="font-mono font-semibold text-[#111312] tabular-nums">
                        {market.marketSize.tam.valueLabel}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#5A6353]">SAM ({market.marketSize.sam.classification})</span>
                      <span className="font-mono font-semibold text-[#111312] tabular-nums">
                        {market.marketSize.sam.valueLabel}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#5A6353]">SOM ({market.marketSize.som.classification})</span>
                      <span className="font-mono font-semibold text-[#111312] tabular-nums">
                        {market.marketSize.som.valueLabel}
                      </span>
                    </div>
                  </>
                )}
                {report && (
                  <p className="pt-1 text-[11px] leading-relaxed text-[#5E6857]">
                    {report.tamSamSom.confidenceNote}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#5A6353]">Market sizing data unavailable.</p>
          )}
        </div>
      </div>

      {/* Row 2: Market Opportunity Trends & Competitor Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 3. Market Opportunity & Trend Impact Chart */}
        {market ? (
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-base font-bold text-[#111312]">
              Market Opportunity & Trend Impact
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6353]">
              Estimated CAGR {market.growthPotential.cagrEstimatePct}% ({market.growthPotential.timeframe}) · {market.growthPotential.classification}
            </p>
            <div className="mt-5 space-y-3.5">
              {market.marketTrends.map((t) => (
                <div key={t.trend}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-[#1D2418]">{t.trend}</span>
                    <span className="font-mono text-[#5A6353] tabular-nums shrink-0">
                      {t.impactScore}/10 · {t.classification}
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar
                      valuePct={t.impactScore * 10}
                      fill="#5C8324"
                      label={`${t.trend}: ${t.impactScore} out of 10`}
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
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-base font-bold text-[#111312]">
              Competitor Positioning Matrix
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6353]">
              Market Presence (X) vs Strategic Differentiation (Y)
            </p>

            <div className="mt-4">
              <svg viewBox="0 0 420 240" className="w-full">
                <rect x="48" y="16" width="350" height="184" fill="#FAFDF7" stroke="#D4E2C0" />
                <line x1="223" y1="16" x2="223" y2="200" stroke="#DCE6CE" strokeDasharray="4 4" />
                <line x1="48" y1="108" x2="398" y2="108" stroke="#DCE6CE" strokeDasharray="4 4" />

                <text x="223" y="224" textAnchor="middle" fill="#5A6353" fontSize="10">
                  Market Presence Score (0–100)
                </text>
                <text
                  x="16"
                  y="108"
                  textAnchor="middle"
                  fill="#5A6353"
                  fontSize="10"
                  transform="rotate(-90 16 108)"
                >
                  Differentiation (0–100)
                </text>

                {market.competitors.map((c, idx) => {
                  const cx = 48 + (c.marketPresenceScore / 100) * 350;
                  const cy = 200 - (c.differentiationScore / 100) * 184;
                  const isHovered = hoveredComp === c.name;
                  const palette = ["#2F4511", "#4F6F1F", "#7EA444", "#B45309", "#4B5563"];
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
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={Math.min(345, cx + 10)}
                        y={Math.max(28, cy + 4)}
                        fill="#1D2418"
                        fontSize="10"
                        fontWeight="600"
                      >
                        {c.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
              {hoveredComp && (
                <div className="mt-2 rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] p-2.5 text-xs text-[#3F4839]">
                  {(() => {
                    const comp = market.competitors.find((c) => c.name === hoveredComp);
                    if (!comp) return null;
                    return (
                      <span>
                        <strong className="text-[#111312]">{comp.name}:</strong>{" "}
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
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 lg:col-span-5">
            <h3 className="font-display text-base font-bold text-[#111312]">
              Customer Segment Distribution
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6353]">
              Estimated addressable segment share & urgency score (1–10)
            </p>

            {/* Proportional stacked bar via SVG */}
            <svg
              viewBox="0 0 100 8"
              preserveAspectRatio="none"
              className="mt-5 h-4 w-full overflow-hidden rounded-lg"
              role="img"
              aria-label="Customer segment distribution"
            >
              <rect x="0" y="0" width="100" height="8" fill="#E8EFE0" />
              {stackedSegments.map(({ seg, x, w, fill }) => (
                <rect key={seg.segmentName} x={x} y="0" width={w} height="8" fill={fill}>
                  <title>{`${seg.segmentName}: ${seg.estimatedSharePct}%`}</title>
                </rect>
              ))}
            </svg>

            <div className="mt-5 space-y-3">
              {customer.targetSegments.map((seg, idx) => (
                <div
                  key={seg.segmentName}
                  className="border-b border-[#E8EFE0] pb-2.5 last:border-0"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 font-semibold text-[#111312]">
                      <span
                        className={`h-2.5 w-2.5 rounded-sm ${
                          segmentDotClasses[idx % segmentDotClasses.length]
                        }`}
                      />
                      {seg.segmentName}
                    </span>
                    <span className="font-mono text-[#4C5546] tabular-nums shrink-0">
                      {seg.estimatedSharePct}% · Urgency {seg.urgencyScore}/10
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#5E6857]">{seg.description}</p>
                </div>
              ))}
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
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#111312]">
                  12-Month Revenue vs Operating Expenses
                </h3>
                <p className="mt-0.5 text-xs text-[#5A6353]">
                  Moderate baseline monthly projection (USD, modeled assumptions)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium text-[#464F40]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#4F6F1F]" /> Revenue
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#C6D2B8]" /> Expenses
                </span>
              </div>
            </div>

            <div className="mt-4">
              <svg viewBox="0 0 560 220" className="w-full">
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 185 - ratio * 155;
                  return (
                    <g key={ratio}>
                      <line x1="56" y1={y} x2="544" y2={y} stroke="#E8EFE0" strokeWidth="1" />
                      <text
                        x="50"
                        y={y + 3}
                        textAnchor="end"
                        fill="#636D5C"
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
                        fill={hoveredMonth === m.month ? "#2F4511" : "#4F6F1F"}
                      />
                      <rect
                        x={groupX + 15}
                        y={185 - expH}
                        width="13"
                        height={Math.max(2, expH)}
                        rx="2"
                        fill="#C6D2B8"
                      />
                      <text
                        x={groupX + 14}
                        y="204"
                        textAnchor="middle"
                        fill="#5A6353"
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
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] px-3 py-2 font-mono text-xs text-[#1D2418] tabular-nums">
                  {(() => {
                    const row = projections.find((p) => p.month === hoveredMonth);
                    if (!row) return null;
                    return (
                      <>
                        <span className="font-semibold">Month {row.month}</span>
                        <span>Customers: {row.customers}</span>
                        <span>Revenue: {formatUsdCompact(row.revenueUsd)}</span>
                        <span>Expenses: {formatUsdCompact(row.expensesUsd)}</span>
                        <span
                          className={`font-semibold ${
                            row.netProfitUsd >= 0 ? "text-[#355211]" : "text-amber-800"
                          }`}
                        >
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
        {/* 7. Break-Even Chart */}
        {finance && projections.length > 0 ? (
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#111312]">
                  Break-Even & Cumulative Cashflow Curve
                </h3>
                <p className="mt-0.5 text-xs text-[#5A6353]">
                  Break-even target: {finance.breakEvenAnalysis.breakEvenCustomers} active customers (~{finance.breakEvenAnalysis.breakEvenMonths} months)
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-[#4C5546] tabular-nums">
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
                      <line
                        x1="56"
                        y1={zeroY}
                        x2="544"
                        y2={zeroY}
                        stroke="#4F6F1F"
                        strokeDasharray="4 4"
                        strokeWidth="1.2"
                      />
                      <text x="50" y={zeroY + 3} textAnchor="end" fill="#4F6F1F" fontSize="9.5" fontWeight="600">
                        $0
                      </text>
                      <text x="50" y="24" textAnchor="end" fill="#636D5C" fontSize="9.5">
                        {formatUsdCompact(maxCash)}
                      </text>
                      <text x="50" y="176" textAnchor="end" fill="#636D5C" fontSize="9.5">
                        {formatUsdCompact(minCash)}
                      </text>

                      <polyline
                        fill="none"
                        stroke="#2F4511"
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
                              fill={m.cumulativeCashflowUsd >= 0 ? "#4F6F1F" : "#B45309"}
                              stroke="#FFFFFF"
                              strokeWidth="1.5"
                            />
                            <text
                              x={x}
                              y="196"
                              textAnchor="middle"
                              fill="#5A6353"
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
              <p className="mt-2 text-[11px] leading-relaxed text-[#5E6857]">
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
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 lg:col-span-5">
            <h3 className="font-display text-base font-bold text-[#111312]">
              Monthly Operating Expense Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6353]">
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
                          <span className="font-medium text-[#1D2418]">
                            {exp.category}{" "}
                            <span className="text-[#66705F]">({exp.type})</span>
                          </span>
                          <span className="font-mono text-[#4C5546] tabular-nums">
                            {formatUsdCompact(exp.monthlyUsd)}/mo ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1.5">
                          <ProgressBar
                            valuePct={pct}
                            fill={exp.type === "Fixed" ? "#2F4511" : "#7EA444"}
                            label={`${exp.category}: ${pct}%`}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="mt-4 flex justify-between border-t border-[#E6EEDC] pt-3 font-mono text-xs font-semibold text-[#111312] tabular-nums">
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
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-base font-bold text-[#111312]">
              Year-1 Financial Scenario Comparison
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6353]">
              Optimistic vs Moderate vs Pessimistic Year-1 Revenue & Costs
            </p>

            <div className="mt-5 space-y-5">
              {scenarioEntries.map((sc) => (
                <div
                  key={sc.key}
                  className="space-y-2 border-b border-[#E8EFE0] pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#111312]">
                      {sc.key} Case ({sc.endMonthCustomers} M12 customers)
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        sc.year1NetUsd >= 0 ? "text-[#355211]" : "text-amber-800"
                      }`}
                    >
                      Net: {formatUsdCompact(sc.year1NetUsd)}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="w-16 text-[#5A6353]">Revenue</span>
                      <div className="flex-1">
                        <ProgressBar
                          valuePct={(sc.year1RevenueUsd / maxScenarioVal) * 100}
                          fill={sc.color}
                        />
                      </div>
                      <span className="w-16 text-right font-mono font-medium text-[#111312] tabular-nums">
                        {formatUsdCompact(sc.year1RevenueUsd)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="w-16 text-[#5A6353]">Costs</span>
                      <div className="flex-1">
                        <ProgressBar
                          valuePct={(sc.year1CostsUsd / maxScenarioVal) * 100}
                          fill="#B8C5A8"
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-[#4C5546] tabular-nums">
                        {formatUsdCompact(sc.year1CostsUsd)}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#5E6857]">{sc.keyAssumptions}</p>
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
          <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
            <h3 className="font-display text-base font-bold text-[#111312]">
              Risk Assessment Matrix (Likelihood × Impact)
            </h3>
            <p className="mt-0.5 text-xs text-[#5A6353]">
              Hover any risk node to inspect category and mitigation plan
            </p>

            <div className="mt-4">
              <svg viewBox="0 0 420 230" className="w-full">
                <rect x="46" y="14" width="356" height="176" fill="#FAFDF7" stroke="#D4E2C0" />
                <rect x="224" y="14" width="178" height="88" fill="#FEF2F2" />
                <line x1="224" y1="14" x2="224" y2="190" stroke="#DCE6CE" strokeDasharray="4 4" />
                <line x1="46" y1="102" x2="402" y2="102" stroke="#DCE6CE" strokeDasharray="4 4" />

                <text x="224" y="216" textAnchor="middle" fill="#5A6353" fontSize="10">
                  Likelihood (1–10)
                </text>
                <text
                  x="15"
                  y="102"
                  textAnchor="middle"
                  fill="#5A6353"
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
                    severity >= 50 ? "#B91C1C" : severity >= 25 ? "#D97706" : "#4F6F1F";

                  return (
                    <g
                      key={`${r.title}-${idx}`}
                      onMouseEnter={() => setHoveredRisk(r.title)}
                      onMouseLeave={() => setHoveredRisk(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={cx} cy={cy} r="6.5" fill={fill} stroke="#FFFFFF" strokeWidth="2" />
                    </g>
                  );
                })}
              </svg>

              {hoveredRisk ? (
                <div className="mt-2 rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] p-3 text-xs">
                  {(() => {
                    const risk = combinedRisks.find((r) => r.title === hoveredRisk);
                    if (!risk) return null;
                    return (
                      <div>
                        <p className="font-semibold text-[#111312]">
                          {risk.category} · {risk.title} (L:{risk.likelihood}/10 · I:{risk.impact}/10)
                        </p>
                        <p className="mt-1 text-[#525B4B]">Mitigation: {risk.mitigation}</p>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-[#66705F]">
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
        <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
          <h3 className="font-display text-base font-bold text-[#111312]">
            SWOT Strategic Matrix
          </h3>
          <p className="mt-0.5 text-xs text-[#5A6353]">
            Synthesized internal strengths/weaknesses and external opportunities/threats
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#C7DAA9] bg-[#F4F9EB] p-4">
              <p className="text-xs font-bold text-[#355211]">Strengths</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#384430]">
                {report.swotAnalysis.strengths.map((s) => (
                  <li key={s}>· {s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <p className="text-xs font-bold text-amber-900">Weaknesses</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#4E4230]">
                {report.swotAnalysis.weaknesses.map((w) => (
                  <li key={w}>· {w}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-[#D4E2C0] bg-[#FAFDF7] p-4">
              <p className="text-xs font-bold text-[#2F4511]">Opportunities</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#384430]">
                {report.swotAnalysis.opportunities.map((o) => (
                  <li key={o}>· {o}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
              <p className="text-xs font-bold text-rose-900">Threats</p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#4D3434]">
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
