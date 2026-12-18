import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Download, FileText } from "lucide-react";
import { fetchMarkdownReport } from "../api/client";
import {
  AGENT_METADATA,
  type AgentKey,
  type AgentRunRecord,
  type CustomerResearchOutput,
  type FinancialRiskOutput,
  type MarketResearchOutput,
  type ProductOperationsOutput,
  type SalesMarketingOutput,
} from "../types/analysis";
import { downloadMarkdownText, downloadServerMarkdown } from "../utils/exportReport";
import { MarkdownViewer } from "./MarkdownViewer";

interface AgentReportsViewProps {
  agents: AgentRunRecord[];
  startupId?: string;
  lockedAgentKey?: AgentKey;
}

export const AgentReportsView: React.FC<AgentReportsViewProps> = ({
  agents,
  startupId,
  lockedAgentKey,
}) => {
  const [selectedKey, setSelectedKey] = useState<AgentKey>(
    lockedAgentKey ?? "market_research"
  );
  const [viewMode, setViewMode] = useState<"structured" | "markdown">("structured");
  const [mdContent, setMdContent] = useState<string>("");
  const [mdFilename, setMdFilename] = useState<string>("agent-report.md");
  const [mdLoading, setMdLoading] = useState(false);
  const [mdError, setMdError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const effectiveKey = lockedAgentKey ?? selectedKey;
  const activeRun = agents.find((a) => a.agentKey === effectiveKey);
  const activeMeta = AGENT_METADATA.find((m) => m.key === effectiveKey)!;

  useEffect(() => {
    setMdError(null);
    if (viewMode !== "markdown") return;
    if (!activeRun?.outputJson) {
      setMdContent("");
      return;
    }
    if (activeRun.markdownReport) {
      setMdContent(activeRun.markdownReport);
      setMdFilename(`${effectiveKey.replace(/_/g, "-")}-report.md`);
      setMdLoading(false);
      return;
    }
    if (!startupId) {
      setMdContent("");
      setMdError("Markdown report is not available for this agent.");
      return;
    }

    let cancelled = false;
    setMdLoading(true);
    fetchMarkdownReport(startupId, effectiveKey)
      .then((res) => {
        if (cancelled) return;
        setMdContent(res.markdown);
        setMdFilename(res.filename);
      })
      .catch((err) => {
        if (cancelled) return;
        setMdError(err instanceof Error ? err.message : "Could not load Markdown report.");
      })
      .finally(() => {
        if (!cancelled) setMdLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [viewMode, effectiveKey, activeRun?.markdownReport, activeRun?.outputJson, startupId]);

  const handleDownloadMd = async () => {
    if (!activeRun?.outputJson) return;
    setDownloading(true);
    try {
      if (startupId) {
        await downloadServerMarkdown(startupId, effectiveKey);
      } else if (activeRun.markdownReport) {
        downloadMarkdownText(
          activeRun.markdownReport,
          `${effectiveKey.replace(/_/g, "-")}-report.md`
        );
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Agent Tabs (only shown when viewing a multi-agent coordinator run) */}
      {!lockedAgentKey && (
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#D4E2C0] bg-white p-2">
        {AGENT_METADATA.map((meta) => {
          const run = agents.find((a) => a.agentKey === meta.key);
          const isSelected = effectiveKey === meta.key;
          return (
            <button
              key={meta.key}
              type="button"
              onClick={() => setSelectedKey(meta.key)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? "btn-olive text-white"
                  : "text-[#3D4637] hover:bg-[#F3F8EB] hover:text-[#111312]"
              }`}
            >
              <span>{meta.name}</span>
              {run?.status === "completed" || run?.status === "preserved" ? (
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${isSelected ? "text-[#DCECC4]" : "text-[#4F6F1F]"}`}
                />
              ) : run?.status === "failed" ? (
                <AlertCircle
                  className={`h-3.5 w-3.5 ${isSelected ? "text-rose-200" : "text-rose-700"}`}
                />
              ) : (
                <Clock className="h-3.5 w-3.5 text-[#7A8472]" />
              )}
            </button>
          );
        })}
      </div>
      )}

      {/* Agent Status Header */}
      <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6EEDC] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111312]">
              {activeMeta.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6353]">{activeMeta.focus}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-mono text-xs text-[#5A6353] tabular-nums">
              Status:{" "}
              <span className="font-semibold capitalize text-[#111312]">
                {activeRun?.status ?? "unknown"}
              </span>
              {activeRun?.attemptCount ? ` · Attempts: ${activeRun.attemptCount}` : ""}
            </div>
            {activeRun?.outputJson !== null && activeRun?.outputJson !== undefined && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-[#C7D9AE] bg-[#FAFDF7] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode("structured")}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === "structured"
                        ? "btn-olive text-white"
                        : "text-[#3D4637] hover:text-[#111312]"
                    }`}
                  >
                    Structured
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("markdown")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === "markdown"
                        ? "btn-olive text-white"
                        : "text-[#3D4637] hover:text-[#111312]"
                    }`}
                  >
                    <FileText className="h-3 w-3" />
                    <span>Markdown</span>
                  </button>
                </div>
                {viewMode === "structured" && (
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownloadMd}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#C7D9AE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    <span>{downloading ? "Saving..." : "Download .md"}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {!activeRun?.outputJson || (activeRun.status === "failed" && !activeRun.outputJson) ? (
          <div className="mt-5 rounded-xl border border-rose-300 bg-rose-50 p-5">
            <p className="text-sm font-semibold text-rose-950">
              Agent Output Unavailable
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-rose-900">
              {activeRun?.errorMessage ||
                "This specialist agent has not produced a completed output for this run."}
            </p>
          </div>
        ) : viewMode === "markdown" ? (
          <div className="mt-5">
            <MarkdownViewer
              markdown={mdContent}
              filename={mdFilename}
              title={`${activeMeta.name} Report`}
              loading={mdLoading}
              error={mdError}
            />
          </div>
        ) : (
          <div className="mt-6">
            {effectiveKey === "market_research" && (
              <MarketAgentPanel data={activeRun.outputJson as MarketResearchOutput} />
            )}
            {effectiveKey === "customer_research" && (
              <CustomerAgentPanel data={activeRun.outputJson as CustomerResearchOutput} />
            )}
            {effectiveKey === "product_operations" && (
              <ProductAgentPanel data={activeRun.outputJson as ProductOperationsOutput} />
            )}
            {effectiveKey === "sales_marketing" && (
              <SalesAgentPanel data={activeRun.outputJson as SalesMarketingOutput} />
            )}
            {effectiveKey === "financial_risk" && (
              <FinancialAgentPanel data={activeRun.outputJson as FinancialRiskOutput} />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const MarketAgentPanel: React.FC<{ data: MarketResearchOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-[#3F4839]">
    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">Industry Overview</h3>
      <p className="mt-1.5 leading-relaxed">{data.industryOverview}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Market Sizing (TAM / SAM / SOM)
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
        {(
          [
            ["TAM", data.marketSize.tam],
            ["SAM", data.marketSize.sam],
            ["SOM", data.marketSize.som],
          ] as const
        ).map(([label, tier]) => (
          <div key={label} className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#4F6F1F]">{label}</span>
              <span className="text-[#5A6353]">{tier.classification}</span>
            </div>
            <p className="mt-1.5 font-mono text-lg font-bold text-[#111312] tabular-nums">
              {tier.valueLabel}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#525B4B]">{tier.methodology}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">Customer Demand</h3>
      <p className="mt-1.5 leading-relaxed">{data.customerDemand}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">Competitor Landscape</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
            <tr>
              <th className="py-2.5 pr-4 font-semibold">Competitor</th>
              <th className="py-2.5 pr-4 font-semibold">Positioning</th>
              <th className="py-2.5 pr-4 font-semibold">Pricing</th>
              <th className="py-2.5 pr-4 text-right font-semibold">Presence</th>
              <th className="py-2.5 text-right font-semibold">Diff.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8EFE0]">
            {data.competitors.map((c) => (
              <tr key={c.name} className="hover:bg-[#FAFDF7]">
                <td className="py-3 pr-4 font-semibold text-[#111312]">{c.name}</td>
                <td className="py-3 pr-4 text-[#3F4839]">
                  {c.positioning}
                  <div className="mt-1 text-[11px] text-[#66705F]">{c.confidenceNote}</div>
                </td>
                <td className="py-3 pr-4 text-[#3F4839]">{c.pricingModel}</td>
                <td className="py-3 pr-4 text-right font-mono text-[#111312] tabular-nums">
                  {c.marketPresenceScore}/100
                </td>
                <td className="py-3 text-right font-mono text-[#111312] tabular-nums">
                  {c.differentiationScore}/100
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div className="grid grid-cols-1 gap-5 border-t border-[#E6EEDC] pt-5 md:grid-cols-2">
      <div>
        <h4 className="text-xs font-semibold text-[#3B5914]">Market Entry Opportunities</h4>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#464F40]">
          {data.entryOpportunities.map((o) => (
            <li key={o}>· {o}</li>
          ))}
        </ul>
      </div>
      <div>
        <h4 className="text-xs font-semibold text-amber-800">Market Threats</h4>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#464F40]">
          {data.marketThreats.map((t) => (
            <li key={t}>· {t}</li>
          ))}
        </ul>
      </div>
    </div>

    <div className="border-t border-[#E6EEDC] pt-4 text-xs text-[#555F4E]">
      <span className="font-semibold text-[#111312]">Data Limitations & Sources: </span>
      {data.dataLimitationsAndSources}
    </div>
  </div>
);

const CustomerAgentPanel: React.FC<{ data: CustomerResearchOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-[#3F4839]">
    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">Customer Personas</h3>
      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.personas.map((p) => (
          <div key={p.name} className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-4">
            <p className="font-bold text-[#111312]">{p.name}</p>
            <p className="text-xs font-medium text-[#4F6F1F]">
              {p.role} · {p.demographics}
            </p>
            <p className="mt-3 text-xs font-semibold text-[#1F2719]">Goals</p>
            <ul className="mt-1 space-y-1 text-xs text-[#525B4B]">
              {p.goals.map((g) => (
                <li key={g}>· {g}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs font-semibold text-[#1F2719]">Frustrations</p>
            <ul className="mt-1 space-y-1 text-xs text-[#525B4B]">
              {p.frustrations.map((f) => (
                <li key={f}>· {f}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Willingness-to-Pay Hypotheses
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        {data.willingnessToPay.map((w) => (
          <div key={w.tierLabel} className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#111312]">{w.tierLabel}</span>
              <span className="text-[#5A6353]">{w.confidence}</span>
            </div>
            <p className="mt-1 font-mono text-base font-bold text-[#4F6F1F] tabular-nums">
              ${w.monthlyPriceUsd}/mo
            </p>
            <p className="mt-1.5 text-xs text-[#525B4B]">{w.rationale}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Practical Customer Interview Questions
      </h3>
      <div className="mt-3 divide-y divide-[#E6EEDC] border-t border-[#E6EEDC]">
        {data.validationQuestions.map((q) => (
          <div key={q.question} className="py-3">
            <p className="text-xs font-semibold text-[#111312]">“{q.question}”</p>
            <p className="mt-1 text-[11px] text-[#5A6353]">Tests: {q.whatItTests}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Validation Experiments
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {data.validationExperiments.map((exp) => (
          <div key={exp.experiment} className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#111312]">{exp.experiment}</span>
              <span className="font-mono text-[#5A6353]">{exp.timeline}</span>
            </div>
            <p className="mt-1.5 text-[#3F4839]">Hypothesis: {exp.hypothesis}</p>
            <p className="mt-1 font-medium text-[#355211]">Success Metric: {exp.successMetric}</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const ProductAgentPanel: React.FC<{ data: ProductOperationsOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-[#3F4839]">
    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Product Concept & Unique Value Proposition
      </h3>
      <p className="mt-1.5 leading-relaxed">{data.productConcept}</p>
      <p className="mt-2 text-xs font-semibold text-[#4F6F1F]">UVP: {data.uniqueValueProposition}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">Core Features</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
            <tr>
              <th className="py-2 pr-4 font-semibold">Feature</th>
              <th className="py-2 pr-4 font-semibold">Priority</th>
              <th className="py-2 pr-4 font-semibold">Complexity</th>
              <th className="py-2 font-semibold">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8EFE0]">
            {data.coreFeatures.map((f) => (
              <tr key={f.name} className="hover:bg-[#FAFDF7]">
                <td className="py-2.5 pr-4 font-semibold text-[#111312]">{f.name}</td>
                <td className="py-2.5 pr-4 font-medium text-[#4F6F1F]">{f.priority}</td>
                <td className="py-2.5 pr-4 text-[#5A6353]">{f.complexity}</td>
                <td className="py-2.5 text-[#3F4839]">{f.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div className="grid grid-cols-1 gap-5 border-t border-[#E6EEDC] pt-5 md:grid-cols-2 text-xs">
      <div>
        <h4 className="font-bold text-[#111312]">Technology Stack</h4>
        <ul className="mt-2 space-y-1.5 text-[#464F40]">
          <li>· Frontend: {data.technologyRequirements.frontend}</li>
          <li>· Backend: {data.technologyRequirements.backend}</li>
          <li>· Data & AI: {data.technologyRequirements.dataAndAi}</li>
          <li>· Infrastructure: {data.technologyRequirements.infrastructure}</li>
        </ul>
      </div>
      <div>
        <h4 className="font-bold text-[#111312]">Operations & Team</h4>
        <p className="mt-2 text-[#464F40]">{data.requiredResourcesAndOps.operationalWorkflow}</p>
        <p className="mt-2 text-[#5A6353]">
          Roles: {data.requiredResourcesAndOps.initialTeamRoles.join(", ")}
        </p>
      </div>
    </div>
  </div>
);

const SalesAgentPanel: React.FC<{ data: SalesMarketingOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-[#3F4839]">
    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">Brand Positioning</h3>
      <p className="mt-1.5 leading-relaxed">{data.brandPositioning}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Pricing & Packaging Suggestions
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.pricingAndPackaging.map((tier) => (
          <div key={tier.tierName} className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-4 text-xs">
            <p className="font-bold text-[#111312]">{tier.tierName}</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#4F6F1F] tabular-nums">
              ${tier.monthlyPriceUsd}/mo
            </p>
            <p className="mt-1 text-[#5A6353]">{tier.targetBuyer}</p>
            <ul className="mt-3 space-y-1 text-[#464F40]">
              {tier.includedFeatures.map((feat) => (
                <li key={feat}>· {feat}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Sample Promotional Messages
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        {data.promotionalMessages.map((msg) => (
          <div key={msg.headline} className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-4 text-xs">
            <p className="font-mono text-[11px] font-medium text-[#4F6F1F]">{msg.channel}</p>
            <p className="mt-1.5 font-bold text-[#111312]">{msg.headline}</p>
            <p className="mt-1.5 leading-relaxed text-[#464F40]">{msg.bodyCopy}</p>
            <p className="mt-2 font-semibold text-[#355211]">CTA: {msg.cta}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Marketing Budget Assumptions (${data.marketingBudgetAssumptions.monthlyBudgetUsd}/mo)
      </h3>
      <p className="mt-1 text-xs text-[#5A6353]">{data.marketingBudgetAssumptions.rationale}</p>
    </div>
  </div>
);

const FinancialAgentPanel: React.FC<{ data: FinancialRiskOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-[#3F4839]">
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5">
        <p className="text-xs font-medium text-[#5A6353]">Initial Investment</p>
        <p className="mt-1 font-mono text-base font-bold text-[#111312] tabular-nums">
          ${data.initialInvestmentUsd.toLocaleString()}
        </p>
      </div>
      <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5">
        <p className="text-xs font-medium text-[#5A6353]">CAC / LTV</p>
        <p className="mt-1 font-mono text-base font-bold text-[#111312] tabular-nums">
          ${data.unitEconomics.cacUsd} / ${data.unitEconomics.ltvUsd}
        </p>
      </div>
      <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5">
        <p className="text-xs font-medium text-[#5A6353]">LTV : CAC Ratio</p>
        <p className="mt-1 font-mono text-base font-bold text-[#4F6F1F] tabular-nums">
          {data.unitEconomics.ltvCacRatio}x
        </p>
      </div>
      <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5">
        <p className="text-xs font-medium text-[#5A6353]">Break-Even</p>
        <p className="mt-1 font-mono text-base font-bold text-[#111312] tabular-nums">
          {data.breakEvenAnalysis.breakEvenCustomers} cust. ({data.breakEvenAnalysis.breakEvenMonths}m)
        </p>
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">Startup Costs</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#DCE6CE] text-[#5A6353]">
            <tr>
              <th className="py-2 pr-4 font-semibold">Item</th>
              <th className="py-2 pr-4 font-semibold">Category</th>
              <th className="py-2 pr-4 text-right font-semibold">Amount</th>
              <th className="py-2 font-semibold">Assumption Basis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8EFE0]">
            {data.startupCosts.map((c) => (
              <tr key={c.item} className="hover:bg-[#FAFDF7]">
                <td className="py-2.5 pr-4 font-semibold text-[#111312]">{c.item}</td>
                <td className="py-2.5 pr-4 text-[#5A6353]">{c.category}</td>
                <td className="py-2.5 pr-4 text-right font-mono text-[#111312] tabular-nums">
                  ${c.amountUsd.toLocaleString()}
                </td>
                <td className="py-2.5 text-[#525B4B]">{c.assumptionNote}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-bold text-[#111312]">
        Explicit Financial Assumptions
      </h3>
      <ul className="mt-2 space-y-1 text-xs text-[#525B4B]">
        {data.explicitAssumptions.map((a) => (
          <li key={a}>· {a}</li>
        ))}
      </ul>
    </div>
  </div>
);
