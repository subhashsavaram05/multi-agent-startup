import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart2,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompare,
  History,
  LayoutDashboard,
  Layers,
  Target,
  XCircle,
} from "lucide-react";
import {
  AGENT_METADATA,
  type AgentKey,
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
  downloadServerMarkdown,
} from "../utils/exportReport";
import { AgentReportsView } from "./AgentReportsView";
import { ChartsSuite } from "./ChartsSuite";
import { FullReportView } from "./FullReportView";
import { PrototypePreview } from "./PrototypePreview";
import { RefinementWorkspace } from "./RefinementWorkspace";
import {
  CompetitorGapReportView,
  IdeaValidationReportView,
  ScenarioAnalysisReportView,
} from "./StrategicReportsView";

type DashboardTab =
  | "overview"
  | "report"
  | "competitor_gap"
  | "scenarios"
  | "validation"
  | "charts"
  | "agents"
  | "prototype"
  | "refine";

interface DashboardWorkspaceProps {
  details: StartupDetailsResponse;
  onBackHome: () => void;
  onRefinementStarted: () => void;
}

export const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
  details,
  onBackHome,
  onRefinementStarted,
}) => {
  const { startup, agents, report } = details;
  const singleAgentKey: AgentKey | null =
    startup.selectedAgent && startup.selectedAgent !== "coordinator"
      ? startup.selectedAgent
      : null;
  const singleAgentMeta = singleAgentKey
    ? AGENT_METADATA.find((m) => m.key === singleAgentKey) ?? null
    : null;

  const [activeTab, setActiveTab] = useState<DashboardTab>(
    singleAgentKey ? "agents" : "overview"
  );

  useEffect(() => {
    setActiveTab(singleAgentKey ? "agents" : "overview");
  }, [startup.id, singleAgentKey]);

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

  const currentVersion = startup.currentVersion ?? 1;
  const totalAgents = singleAgentKey ? 1 : 5;
  const completedAgents = agents.filter(
    (a) => a.status === "completed" || a.status === "preserved"
  ).length;
  const failedAgents = agents.filter((a) => a.status === "failed");

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    metaText?: string;
  }> = singleAgentKey
    ? [
        {
          id: "agents",
          label: `${singleAgentMeta?.shortName ?? "Agent"} Report`,
          icon: Bot,
        },
        ...(singleAgentKey === "market_research"
          ? [{ id: "competitor_gap" as const, label: "Competitor Gap", icon: Target }]
          : []),
        ...(singleAgentKey === "financial_risk"
          ? [{ id: "scenarios" as const, label: "Scenario Analysis", icon: GitCompare }]
          : []),
        ...(singleAgentKey === "customer_research"
          ? [{ id: "validation" as const, label: "Idea Validation", icon: ClipboardCheck }]
          : []),
        ...(singleAgentKey === "product_operations" && product
          ? [{ id: "prototype" as const, label: "Prototype Preview", icon: Layers }]
          : []),
        {
          id: "refine",
          label: "Refine & Versions",
          icon: History,
          metaText: `v${currentVersion}`,
        },
      ]
    : [
        { id: "overview", label: "Executive Overview", icon: LayoutDashboard },
        { id: "report", label: "21-Section Report", icon: FileText },
        { id: "competitor_gap", label: "Competitor Gap", icon: Target },
        { id: "scenarios", label: "Scenario Analysis", icon: GitCompare },
        { id: "validation", label: "Idea Validation", icon: ClipboardCheck },
        { id: "charts", label: "Charts & Financials", icon: BarChart2 },
        { id: "agents", label: "5 Specialist Agents", icon: Bot },
        { id: "prototype", label: "Prototype Preview", icon: Layers },
        {
          id: "refine",
          label: "Refine & Versions",
          icon: History,
          metaText: `v${currentVersion}`,
        },
      ];

  const riskColor =
    report?.riskAssessment.overallRiskLevel === "Low"
      ? "text-[#355211]"
      : report?.riskAssessment.overallRiskLevel === "Moderate"
      ? "text-[#4F6F1F]"
      : report?.riskAssessment.overallRiskLevel === "Elevated"
      ? "text-amber-700"
      : "text-rose-700";

  return (
    <div className="flex flex-col gap-6 bg-[#F7FAF2] px-6 py-8 sm:px-10 lg:flex-row lg:px-14">
      {/* Left Workspace Sidebar */}
      <aside className="w-full shrink-0 lg:w-64">
        <div className="sticky top-24 rounded-2xl border border-[#D4E2C0] bg-white p-4">
          <button
            type="button"
            onClick={onBackHome}
            className="flex w-full items-center gap-2 rounded-xl border border-[#D8E4C7] bg-[#FAFDF7] px-3 py-2 text-xs font-semibold text-[#2E3D1C] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Startup Analyses</span>
          </button>

          <div className="mt-4 border-b border-[#E6EEDC] pb-3.5">
            <p className="text-[11px] font-semibold text-[#4F6F1F]">Active Evaluation</p>
            <h1 className="mt-1 font-display text-sm font-bold text-[#111312] leading-snug">
              {startup.briefJson?.startupTitle || "Startup Analysis"}
            </h1>
            <p className="mt-1 font-mono text-[11px] text-[#606A59] tabular-nums">
              {singleAgentMeta
                ? `${singleAgentMeta.shortName} · v${currentVersion}`
                : `${completedAgents}/${totalAgents} agents complete · v${currentVersion}`}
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
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "btn-olive text-white"
                      : "text-[#3D4637] hover:bg-[#F3F8EB] hover:text-[#111312]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {item.metaText && (
                    <span
                      className={`ml-auto font-mono text-[11px] tabular-nums ${
                        isActive ? "text-[#DCECC4]" : "text-[#697362]"
                      }`}
                    >
                      {item.metaText}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Export Actions */}
          <div className="mt-6 border-t border-[#E6EEDC] pt-4">
            <p className="text-[11px] font-semibold text-[#5A6353]">Export Analysis</p>
            <div className="mt-2.5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  void downloadServerMarkdown(
                    startup.id,
                    singleAgentKey ?? "final_report"
                  )
                }
                className="flex items-center justify-between rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] px-3 py-2 text-xs font-medium text-[#222B1C] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3]/60 cursor-pointer"
              >
                <span>Download Markdown (.md)</span>
                <FileText className="h-3.5 w-3.5 text-[#4F6F1F]" />
              </button>
              <button
                type="button"
                onClick={() => void downloadServerMarkdown(startup.id, "bundle")}
                className="flex items-center justify-between rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] px-3 py-2 text-xs font-medium text-[#222B1C] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3]/60 cursor-pointer"
              >
                <span>All Reports (.md)</span>
                <Download className="h-3.5 w-3.5 text-[#5A6353]" />
              </button>
              <button
                type="button"
                onClick={() => downloadPdfReport(details)}
                className="flex items-center justify-between rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] px-3 py-2 text-xs font-medium text-[#222B1C] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3]/60 cursor-pointer"
              >
                <span>Download PDF Report</span>
                <FileText className="h-3.5 w-3.5 text-[#4F6F1F]" />
              </button>
              <button
                type="button"
                onClick={() => downloadCsvReport(details)}
                className="flex items-center justify-between rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] px-3 py-2 text-xs font-medium text-[#222B1C] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3]/60 cursor-pointer"
              >
                <span>Download CSV Data</span>
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#5A6353]" />
              </button>
              <button
                type="button"
                onClick={() => downloadJsonReport(details)}
                className="flex items-center justify-between rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] px-3 py-2 text-xs font-medium text-[#222B1C] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3]/60 cursor-pointer"
              >
                <span>Download JSON Bundle</span>
                <Download className="h-3.5 w-3.5 text-[#5A6353]" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="min-w-0 flex-1 space-y-6">
        {failedAgents.length > 0 && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            <p className="font-semibold">
              Partial Analysis Notice ({completedAgents}/{totalAgents} Specialist{" "}
              {totalAgents === 1 ? "Agent" : "Agents"} Completed)
            </p>
            <p className="mt-1 text-amber-900">
              {failedAgents.map((a) => `${a.agentName}: ${a.errorMessage || "Failed"}`).join(" · ")}.
              Sections relying on failed agents reflect available evidence without fabricated data.
            </p>
          </div>
        )}

        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Top 4 Executive KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5">
                <p className="text-xs font-medium text-[#5A6353]">Startup Validation Score</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-bold text-[#4F6F1F] tabular-nums">
                    {report ? report.startupValidationScore.overallScore : "—"}
                  </span>
                  <span className="font-mono text-xs text-[#6E7866]">/ 100</span>
                </div>
                <p className="mt-1.5 text-xs font-medium text-[#30392A]">
                  {report?.startupValidationScore.verdictLabel || "Pending synthesis"}
                </p>
              </div>

              <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5">
                <p className="text-xs font-medium text-[#5A6353]">Serviceable Obtainable Market</p>
                <div className="mt-2 font-mono text-2xl font-bold text-[#111312] tabular-nums">
                  {market
                    ? market.marketSize.som.valueLabel
                    : report
                    ? `$${report.tamSamSom.somUsdMillions}M`
                    : "Unavailable"}
                </div>
                <p className="mt-1.5 text-xs text-[#5A6353]">
                  {market
                    ? `${market.marketSize.som.classification} · CAGR ${market.growthPotential.cagrEstimatePct}%`
                    : "Market sizing summary"}
                </p>
              </div>

              <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5">
                <p className="text-xs font-medium text-[#5A6353]">Modeled Initial CapEx & Break-Even</p>
                <div className="mt-2 font-mono text-2xl font-bold text-[#111312] tabular-nums">
                  {finance ? `$${finance.initialInvestmentUsd.toLocaleString()}` : "Unavailable"}
                </div>
                <p className="mt-1.5 text-xs text-[#5A6353] tabular-nums">
                  {finance
                    ? `${finance.breakEvenAnalysis.breakEvenCustomers} customers · LTV:CAC ${finance.unitEconomics.ltvCacRatio}x`
                    : "Financial model summary"}
                </p>
              </div>

              <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5">
                <p className="text-xs font-medium text-[#5A6353]">Risk Level & Agent Coverage</p>
                <div className={`mt-2 font-display text-2xl font-bold ${riskColor}`}>
                  {report?.riskAssessment.overallRiskLevel || "Pending"}
                </div>
                <p className="mt-1.5 font-mono text-xs text-[#5A6353] tabular-nums">
                  {completedAgents} of 5 agents completed
                </p>
              </div>
            </div>

            {/* Executive Summary + Agent Status Matrix */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 xl:col-span-8">
                <h2 className="font-display text-base font-bold text-[#111312]">
                  Coordinator Executive Summary
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#3F4839]">
                  {report?.executiveSummary ||
                    "Executive summary is unavailable for this run."}
                </p>

                {report && (
                  <div className="mt-6 grid grid-cols-1 gap-5 border-t border-[#E6EEDC] pt-5 md:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#3B5914]">
                        Key Opportunities
                      </h3>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#464F40]">
                        {report.keyOpportunities.map((opp) => (
                          <li key={opp}>· {opp}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-[#2E3D1C]">
                        Top Coordinator Recommendations
                      </h3>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#464F40]">
                        {report.finalCoordinatorRecommendations.prioritizedActions
                          .slice(0, 4)
                          .map((rec) => (
                            <li key={rec.priority}>
                              · <span className="font-semibold text-[#111312]">{rec.action}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6 xl:col-span-4">
                <h2 className="font-display text-base font-bold text-[#111312]">
                  Agent Completion Status
                </h2>
                <div className="mt-4 divide-y divide-[#E6EEDC]">
                  {AGENT_METADATA.map((meta) => {
                    const run = agents.find((a) => a.agentKey === meta.key);
                    const ok = run?.status === "completed" || run?.status === "preserved";
                    return (
                      <div
                        key={meta.key}
                        className="flex items-center justify-between py-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#1C2218]">{meta.name}</p>
                          <p className="text-[11px] text-[#66705F]">
                            {run?.attemptCount ? `Pass ${run.attemptCount}` : "Not run"}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            ok ? "text-[#3B5914]" : "text-rose-700"
                          }`}
                        >
                          {ok ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                              {run?.status === "preserved" ? "Preserved" : "Completed"}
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
                  <p className="mt-4 border-t border-[#E6EEDC] pt-3 text-[11px] leading-relaxed text-[#5E6857]">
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

        {activeTab === "competitor_gap" && (
          <CompetitorGapReportView
            startupId={startup.id}
            market={market}
            onGoRefine={() => setActiveTab("refine")}
          />
        )}

        {activeTab === "scenarios" && (
          <ScenarioAnalysisReportView
            startupId={startup.id}
            finance={finance}
            onGoRefine={() => setActiveTab("refine")}
          />
        )}

        {activeTab === "validation" && (
          <IdeaValidationReportView
            startupId={startup.id}
            customer={customer}
            onGoRefine={() => setActiveTab("refine")}
          />
        )}

        {activeTab === "charts" && (
          <ChartsSuite
            report={report}
            market={market}
            customer={customer}
            finance={finance}
          />
        )}

        {activeTab === "agents" && (
          <AgentReportsView
            agents={agents}
            startupId={startup.id}
            lockedAgentKey={singleAgentKey ?? undefined}
          />
        )}

        {activeTab === "prototype" && <PrototypePreview product={product} />}

        {activeTab === "refine" && (
          <RefinementWorkspace
            details={details}
            onRefinementStarted={onRefinementStarted}
          />
        )}
      </main>
    </div>
  );
};
