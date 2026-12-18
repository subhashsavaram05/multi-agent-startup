import React, { useState } from "react";
import {
  ArrowLeft,
  BarChart2,
  Bot,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Layers,
  XCircle,
} from "lucide-react";
import {
  AGENT_METADATA,
  type CustomerResearchOutput,
  type FinancialRiskOutput,
  type MarketResearchOutput,
  type ProductOperationsOutput,
  type StartupDetailsResponse,
} from "../types/analysis";
import {
  downloadCsvReport,
  downloadJsonReport,
  downloadPdfReport,
} from "../utils/exportReport";
import { AgentReportsView } from "./AgentReportsView";
import { ChartsSuite } from "./ChartsSuite";
import { FullReportView } from "./FullReportView";
import { PrototypePreview } from "./PrototypePreview";

type DashboardTab = "overview" | "report" | "charts" | "agents" | "prototype";

interface DashboardWorkspaceProps {
  details: StartupDetailsResponse;
  onBackHome: () => void;
}

export const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
  details,
  onBackHome,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");

  const { startup, agents, report } = details;
  const market =
    (agents.find((a) => a.agentKey === "market_research")?.outputJson as MarketResearchOutput) ??
    null;
  const customer =
    (agents.find((a) => a.agentKey === "customer_research")?.outputJson as CustomerResearchOutput) ??
    null;
  const product =
    (agents.find((a) => a.agentKey === "product_operations")?.outputJson as ProductOperationsOutput) ??
    null;
  const finance =
    (agents.find((a) => a.agentKey === "financial_risk")?.outputJson as FinancialRiskOutput) ??
    null;

  const completedAgents = agents.filter((a) => a.status === "completed").length;
  const failedAgents = agents.filter((a) => a.status === "failed");

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: "Executive Overview", icon: LayoutDashboard },
    { id: "report", label: "21-Section Report", icon: FileText },
    { id: "charts", label: "Charts & Financials", icon: BarChart2 },
    { id: "agents", label: "5 Specialist Agents", icon: Bot },
    { id: "prototype", label: "Prototype Preview", icon: Layers },
  ];

  const riskColor =
    report?.riskAssessment.overallRiskLevel === "Low"
      ? "text-emerald-400"
      : report?.riskAssessment.overallRiskLevel === "Moderate"
      ? "text-sky-400"
      : report?.riskAssessment.overallRiskLevel === "Elevated"
      ? "text-amber-400"
      : "text-rose-400";

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-6 py-8 lg:flex-row">
      {/* Left Workspace Sidebar */}
      <aside className="w-full shrink-0 lg:w-64">
        <div className="sticky top-24 rounded-xl border border-slate-800 bg-[#0D1424] p-4">
          <button
            type="button"
            onClick={onBackHome}
            className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-[#080D1A] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Startup Analyses</span>
          </button>

          <div className="mt-4 border-b border-slate-800 pb-3">
            <p className="text-[11px] font-medium text-slate-400">Active Evaluation</p>
            <h1 className="mt-1 font-display text-sm font-semibold text-slate-100 leading-snug">
              {startup.briefJson?.startupTitle || "Startup Analysis"}
            </h1>
            <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
              {completedAgents}/5 agents complete
            </p>
          </div>

          <nav aria-label="Dashboard sections" className="mt-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-indigo-600 text-white"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Export Actions */}
          <div className="mt-6 border-t border-slate-800 pt-4">
            <p className="text-[11px] font-medium text-slate-400">Export Analysis</p>
            <div className="mt-2.5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => downloadPdfReport(details)}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080D1A] px-3 py-2 text-xs text-slate-200 transition-colors hover:border-indigo-500/50 cursor-pointer"
              >
                <span>Download PDF Report</span>
                <FileText className="h-3.5 w-3.5 text-indigo-400" />
              </button>
              <button
                type="button"
                onClick={() => downloadCsvReport(details)}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080D1A] px-3 py-2 text-xs text-slate-200 transition-colors hover:border-indigo-500/50 cursor-pointer"
              >
                <span>Download CSV Data</span>
                <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => downloadJsonReport(details)}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080D1A] px-3 py-2 text-xs text-slate-200 transition-colors hover:border-indigo-500/50 cursor-pointer"
              >
                <span>Download JSON Bundle</span>
                <Download className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="min-w-0 flex-1 space-y-6">
        {failedAgents.length > 0 && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-4 text-xs text-amber-200">
            <p className="font-semibold">
              Partial Analysis Notice ({completedAgents}/5 Specialist Agents Completed)
            </p>
            <p className="mt-1 text-amber-200/90">
              {failedAgents.map((a) => `${a.agentName}: ${a.errorMessage || "Failed"}`).join(" · ")}.
              Sections relying on failed agents reflect available evidence without fabricated data.
            </p>
          </div>
        )}

        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Top 4 Executive KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
                <p className="text-xs text-slate-400">Startup Validation Score</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-semibold text-indigo-300 tabular-nums">
                    {report ? report.startupValidationScore.overallScore : "—"}
                  </span>
                  <span className="font-mono text-xs text-slate-500">/ 100</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">
                  {report?.startupValidationScore.verdictLabel || "Pending synthesis"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
                <p className="text-xs text-slate-400">Serviceable Obtainable Market</p>
                <div className="mt-2 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
                  {market
                    ? market.marketSize.som.valueLabel
                    : report
                    ? `$${report.tamSamSom.somUsdMillions}M`
                    : "Unavailable"}
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  {market
                    ? `${market.marketSize.som.classification} · CAGR ${market.growthPotential.cagrEstimatePct}%`
                    : "Market sizing summary"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
                <p className="text-xs text-slate-400">Modeled Initial CapEx & Break-Even</p>
                <div className="mt-2 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
                  {finance ? `$${finance.initialInvestmentUsd.toLocaleString()}` : "Unavailable"}
                </div>
                <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
                  {finance
                    ? `${finance.breakEvenAnalysis.breakEvenCustomers} customers · LTV:CAC ${finance.unitEconomics.ltvCacRatio}x`
                    : "Financial model summary"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
                <p className="text-xs text-slate-400">Risk Level & Agent Coverage</p>
                <div className={`mt-2 font-display text-2xl font-semibold ${riskColor}`}>
                  {report?.riskAssessment.overallRiskLevel || "Pending"}
                </div>
                <p className="mt-1.5 font-mono text-xs text-slate-400 tabular-nums">
                  {completedAgents} of 5 agents completed
                </p>
              </div>
            </div>

            {/* Executive Summary + Agent Status Matrix */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 xl:col-span-8">
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Coordinator Executive Summary
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  {report?.executiveSummary ||
                    "Executive summary is unavailable for this run."}
                </p>

                {report && (
                  <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-800 pt-5 md:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold text-emerald-400">
                        Key Opportunities
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                        {report.keyOpportunities.map((opp) => (
                          <li key={opp}>· {opp}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-indigo-300">
                        Top Coordinator Recommendations
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                        {report.finalCoordinatorRecommendations.prioritizedActions
                          .slice(0, 4)
                          .map((rec) => (
                            <li key={rec.priority}>
                              · <span className="font-medium text-slate-100">{rec.action}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 xl:col-span-4">
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Agent Completion Status
                </h2>
                <div className="mt-4 divide-y divide-slate-800/80">
                  {AGENT_METADATA.map((meta) => {
                    const run = agents.find((a) => a.agentKey === meta.key);
                    const ok = run?.status === "completed";
                    return (
                      <div
                        key={meta.key}
                        className="flex items-center justify-between py-3 text-xs"
                      >
                        <div>
                          <p className="font-medium text-slate-200">{meta.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {run?.attemptCount ? `Pass ${run.attemptCount}` : "Not run"}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            ok ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {ok ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3.5 w-3.5" /> {run?.status ?? "Failed"}
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {report && (
                  <p className="mt-4 border-t border-slate-800 pt-3 text-[11px] leading-relaxed text-slate-400">
                    {report.startupValidationScore.disclaimer}
                  </p>
                )}
              </div>
            </div>

            {/* Key Charts Preview on Executive Overview */}
            <ChartsSuite
              report={report}
              market={market}
              customer={customer}
              finance={finance}
            />
          </div>
        )}

        {activeTab === "report" && <FullReportView details={details} />}

        {activeTab === "charts" && (
          <ChartsSuite
            report={report}
            market={market}
            customer={customer}
            finance={finance}
          />
        )}

        {activeTab === "agents" && <AgentReportsView agents={agents} />}

        {activeTab === "prototype" && <PrototypePreview product={product} />}
      </main>
    </div>
  );
};
