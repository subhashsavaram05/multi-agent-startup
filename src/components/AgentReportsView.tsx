import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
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

interface AgentReportsViewProps {
  agents: AgentRunRecord[];
}

export const AgentReportsView: React.FC<AgentReportsViewProps> = ({ agents }) => {
  const [selectedKey, setSelectedKey] = useState<AgentKey>("market_research");

  const activeRun = agents.find((a) => a.agentKey === selectedKey);
  const activeMeta = AGENT_METADATA.find((m) => m.key === selectedKey)!;

  return (
    <div className="space-y-6">
      {/* Agent Tabs */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-800 bg-[#0D1424] p-2">
        {AGENT_METADATA.map((meta) => {
          const run = agents.find((a) => a.agentKey === meta.key);
          const isSelected = selectedKey === meta.key;
          return (
            <button
              key={meta.key}
              type="button"
              onClick={() => setSelectedKey(meta.key)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? "bg-indigo-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-slate-100"
              }`}
            >
              <span>{meta.name}</span>
              {run?.status === "completed" ? (
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${isSelected ? "text-indigo-100" : "text-emerald-400"}`}
                />
              ) : run?.status === "failed" ? (
                <AlertCircle
                  className={`h-3.5 w-3.5 ${isSelected ? "text-rose-200" : "text-rose-400"}`}
                />
              ) : (
                <Clock className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* Agent Status Header */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              {activeMeta.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">{activeMeta.focus}</p>
          </div>
          <div className="font-mono text-xs text-slate-400 tabular-nums">
            Status: <span className="capitalize text-slate-200">{activeRun?.status ?? "unknown"}</span>
            {activeRun?.attemptCount ? ` · Attempts: ${activeRun.attemptCount}` : ""}
          </div>
        </div>

        {activeRun?.status === "failed" || !activeRun?.outputJson ? (
          <div className="mt-5 rounded-lg border border-rose-500/35 bg-rose-950/25 p-5">
            <p className="text-sm font-semibold text-rose-200">
              Agent Output Unavailable
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-rose-200/90">
              {activeRun?.errorMessage ||
                "This specialist agent has not produced a completed output for this run."}
            </p>
          </div>
        ) : (
          <div className="mt-6">
            {selectedKey === "market_research" && (
              <MarketAgentPanel data={activeRun.outputJson as MarketResearchOutput} />
            )}
            {selectedKey === "customer_research" && (
              <CustomerAgentPanel data={activeRun.outputJson as CustomerResearchOutput} />
            )}
            {selectedKey === "product_operations" && (
              <ProductAgentPanel data={activeRun.outputJson as ProductOperationsOutput} />
            )}
            {selectedKey === "sales_marketing" && (
              <SalesAgentPanel data={activeRun.outputJson as SalesMarketingOutput} />
            )}
            {selectedKey === "financial_risk" && (
              <FinancialAgentPanel data={activeRun.outputJson as FinancialRiskOutput} />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const MarketAgentPanel: React.FC<{ data: MarketResearchOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-slate-300">
    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">Industry Overview</h3>
      <p className="mt-1.5 leading-relaxed">{data.industryOverview}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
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
          <div key={label} className="rounded-lg border border-slate-800 bg-[#080D1A] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-indigo-300">{label}</span>
              <span className="text-slate-400">{tier.classification}</span>
            </div>
            <p className="mt-1.5 font-mono text-lg font-semibold text-slate-100 tabular-nums">
              {tier.valueLabel}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{tier.methodology}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">Customer Demand</h3>
      <p className="mt-1.5 leading-relaxed">{data.customerDemand}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">Competitor Landscape</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2.5 pr-4">Competitor</th>
              <th className="py-2.5 pr-4">Positioning</th>
              <th className="py-2.5 pr-4">Pricing</th>
              <th className="py-2.5 pr-4 text-right">Presence</th>
              <th className="py-2.5 text-right">Diff.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {data.competitors.map((c) => (
              <tr key={c.name}>
                <td className="py-3 pr-4 font-medium text-slate-100">{c.name}</td>
                <td className="py-3 pr-4 text-slate-300">
                  {c.positioning}
                  <div className="mt-1 text-[11px] text-slate-500">{c.confidenceNote}</div>
                </td>
                <td className="py-3 pr-4 text-slate-300">{c.pricingModel}</td>
                <td className="py-3 pr-4 text-right font-mono tabular-nums">
                  {c.marketPresenceScore}/100
                </td>
                <td className="py-3 text-right font-mono tabular-nums">
                  {c.differentiationScore}/100
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-4">
        <h4 className="text-xs font-semibold text-emerald-400">Market Entry Opportunities</h4>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
          {data.entryOpportunities.map((o) => (
            <li key={o}>· {o}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-4">
        <h4 className="text-xs font-semibold text-amber-400">Market Threats</h4>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
          {data.marketThreats.map((t) => (
            <li key={t}>· {t}</li>
          ))}
        </ul>
      </div>
    </div>

    <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-4 text-xs text-slate-400">
      <span className="font-semibold text-slate-200">Data Limitations & Sources: </span>
      {data.dataLimitationsAndSources}
    </div>
  </div>
);

const CustomerAgentPanel: React.FC<{ data: CustomerResearchOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-slate-300">
    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">Customer Personas</h3>
      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.personas.map((p) => (
          <div key={p.name} className="rounded-lg border border-slate-800 bg-[#080D1A] p-4">
            <p className="font-semibold text-slate-100">{p.name}</p>
            <p className="text-xs text-indigo-300">
              {p.role} · {p.demographics}
            </p>
            <p className="mt-3 text-xs font-medium text-slate-200">Goals</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-400">
              {p.goals.map((g) => (
                <li key={g}>· {g}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs font-medium text-slate-200">Frustrations</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-400">
              {p.frustrations.map((f) => (
                <li key={f}>· {f}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Willingness-to-Pay Hypotheses
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        {data.willingnessToPay.map((w) => (
          <div key={w.tierLabel} className="rounded-lg border border-slate-800 bg-[#080D1A] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-100">{w.tierLabel}</span>
              <span className="text-slate-400">{w.confidence}</span>
            </div>
            <p className="mt-1 font-mono text-base font-semibold text-indigo-300 tabular-nums">
              ${w.monthlyPriceUsd}/mo
            </p>
            <p className="mt-1.5 text-xs text-slate-400">{w.rationale}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Practical Customer Interview Questions
      </h3>
      <div className="mt-3 space-y-2.5">
        {data.validationQuestions.map((q) => (
          <div key={q.question} className="rounded-lg border border-slate-800 bg-[#080D1A] p-3.5">
            <p className="text-xs font-medium text-slate-100">“{q.question}”</p>
            <p className="mt-1 text-[11px] text-slate-400">Tests: {q.whatItTests}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Validation Experiments
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {data.validationExperiments.map((exp) => (
          <div key={exp.experiment} className="rounded-lg border border-slate-800 bg-[#080D1A] p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-100">{exp.experiment}</span>
              <span className="font-mono text-slate-400">{exp.timeline}</span>
            </div>
            <p className="mt-1.5 text-slate-300">Hypothesis: {exp.hypothesis}</p>
            <p className="mt-1 text-emerald-400">Success Metric: {exp.successMetric}</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const ProductAgentPanel: React.FC<{ data: ProductOperationsOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-slate-300">
    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Product Concept & Unique Value Proposition
      </h3>
      <p className="mt-1.5 leading-relaxed">{data.productConcept}</p>
      <p className="mt-2 text-xs text-indigo-300">UVP: {data.uniqueValueProposition}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">Core Features</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2 pr-4">Feature</th>
              <th className="py-2 pr-4">Priority</th>
              <th className="py-2 pr-4">Complexity</th>
              <th className="py-2">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {data.coreFeatures.map((f) => (
              <tr key={f.name}>
                <td className="py-2.5 pr-4 font-medium text-slate-100">{f.name}</td>
                <td className="py-2.5 pr-4 text-indigo-300">{f.priority}</td>
                <td className="py-2.5 pr-4 text-slate-400">{f.complexity}</td>
                <td className="py-2.5 text-slate-300">{f.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-4 text-xs">
        <h4 className="font-semibold text-slate-100">Technology Stack</h4>
        <ul className="mt-2 space-y-1.5 text-slate-300">
          <li>· Frontend: {data.technologyRequirements.frontend}</li>
          <li>· Backend: {data.technologyRequirements.backend}</li>
          <li>· Data & AI: {data.technologyRequirements.dataAndAi}</li>
          <li>· Infrastructure: {data.technologyRequirements.infrastructure}</li>
        </ul>
      </div>
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-4 text-xs">
        <h4 className="font-semibold text-slate-100">Operations & Team</h4>
        <p className="mt-2 text-slate-300">{data.requiredResourcesAndOps.operationalWorkflow}</p>
        <p className="mt-2 text-slate-400">
          Roles: {data.requiredResourcesAndOps.initialTeamRoles.join(", ")}
        </p>
      </div>
    </div>
  </div>
);

const SalesAgentPanel: React.FC<{ data: SalesMarketingOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-slate-300">
    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">Brand Positioning</h3>
      <p className="mt-1.5 leading-relaxed">{data.brandPositioning}</p>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Pricing & Packaging Suggestions
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.pricingAndPackaging.map((tier) => (
          <div key={tier.tierName} className="rounded-lg border border-slate-800 bg-[#080D1A] p-4 text-xs">
            <p className="font-semibold text-slate-100">{tier.tierName}</p>
            <p className="mt-1 font-mono text-lg font-semibold text-indigo-300 tabular-nums">
              ${tier.monthlyPriceUsd}/mo
            </p>
            <p className="mt-1 text-slate-400">{tier.targetBuyer}</p>
            <ul className="mt-3 space-y-1 text-slate-300">
              {tier.includedFeatures.map((feat) => (
                <li key={feat}>· {feat}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Sample Promotional Messages
      </h3>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        {data.promotionalMessages.map((msg) => (
          <div key={msg.headline} className="rounded-lg border border-slate-800 bg-[#080D1A] p-4 text-xs">
            <p className="font-mono text-[11px] text-indigo-400">{msg.channel}</p>
            <p className="mt-1.5 font-semibold text-slate-100">{msg.headline}</p>
            <p className="mt-1.5 leading-relaxed text-slate-300">{msg.bodyCopy}</p>
            <p className="mt-2 font-medium text-emerald-400">CTA: {msg.cta}</p>
          </div>
        ))}
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Marketing Budget Assumptions (${data.marketingBudgetAssumptions.monthlyBudgetUsd}/mo)
      </h3>
      <p className="mt-1 text-xs text-slate-400">{data.marketingBudgetAssumptions.rationale}</p>
    </div>
  </div>
);

const FinancialAgentPanel: React.FC<{ data: FinancialRiskOutput }> = ({ data }) => (
  <div className="space-y-6 text-sm text-slate-300">
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3.5">
        <p className="text-xs text-slate-400">Initial Investment</p>
        <p className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
          ${data.initialInvestmentUsd.toLocaleString()}
        </p>
      </div>
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3.5">
        <p className="text-xs text-slate-400">CAC / LTV</p>
        <p className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
          ${data.unitEconomics.cacUsd} / ${data.unitEconomics.ltvUsd}
        </p>
      </div>
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3.5">
        <p className="text-xs text-slate-400">LTV : CAC Ratio</p>
        <p className="mt-1 font-mono text-base font-semibold text-indigo-300 tabular-nums">
          {data.unitEconomics.ltvCacRatio}x
        </p>
      </div>
      <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3.5">
        <p className="text-xs text-slate-400">Break-Even</p>
        <p className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
          {data.breakEvenAnalysis.breakEvenCustomers} cust. ({data.breakEvenAnalysis.breakEvenMonths}m)
        </p>
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">Startup Costs</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2 pr-4">Item</th>
              <th className="py-2 pr-4">Category</th>
              <th className="py-2 pr-4 text-right">Amount</th>
              <th className="py-2">Assumption Basis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {data.startupCosts.map((c) => (
              <tr key={c.item}>
                <td className="py-2 pr-4 font-medium text-slate-100">{c.item}</td>
                <td className="py-2 pr-4 text-slate-400">{c.category}</td>
                <td className="py-2 pr-4 text-right font-mono tabular-nums">
                  ${c.amountUsd.toLocaleString()}
                </td>
                <td className="py-2 text-slate-400">{c.assumptionNote}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div>
      <h3 className="font-display text-sm font-semibold text-slate-100">
        Explicit Financial Assumptions
      </h3>
      <ul className="mt-2 space-y-1 text-xs text-slate-400">
        {data.explicitAssumptions.map((a) => (
          <li key={a}>· {a}</li>
        ))}
      </ul>
    </div>
  </div>
);
