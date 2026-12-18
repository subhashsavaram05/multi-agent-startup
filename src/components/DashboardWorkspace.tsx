import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Bot,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompare,
  History,
  Loader2,
  Target,
} from "lucide-react";
import {
  AGENT_METADATA,
  type AgentKey,
  type CustomerResearchOutput,
  type FinancialRiskOutput,
  type MarketResearchOutput,
  type StartupDetailsResponse,
} from "../types/analysis";
import {
  downloadCsvReport,
  downloadJsonReport,
  downloadPdfReport,
  downloadServerMarkdown,
} from "../utils/exportReport";
import { AgentReportsView } from "./AgentReportsView";
import { FullReportView } from "./FullReportView";
import { RefinementWorkspace } from "./RefinementWorkspace";
import {
  CompetitorGapReportView,
  IdeaValidationReportView,
  ScenarioAnalysisReportView,
} from "./StrategicReportsView";

type DashboardTab =
  | "report"
  | "competitor_gap"
  | "scenarios"
  | "validation"
  | "agents"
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
  const { startup, agents } = details;
  const singleAgentKey: AgentKey | null =
    startup.selectedAgent && startup.selectedAgent !== "coordinator"
      ? startup.selectedAgent
      : null;
  const singleAgentMeta = singleAgentKey
    ? AGENT_METADATA.find((m) => m.key === singleAgentKey) ?? null
    : null;

  const [activeTab, setActiveTab] = useState<DashboardTab>(
    singleAgentKey ? "agents" : "report"
  );
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(singleAgentKey ? "agents" : "report");
  }, [startup.id, singleAgentKey]);

  const handleExportPdf = async () => {
    setExportingPdf(true);
    setPdfError(null);
    try {
      await downloadPdfReport(details);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Failed to generate PDF report.");
    } finally {
      setExportingPdf(false);
    }
  };

  const market =
    (agents.find((a) => a.agentKey === "market_research")?.outputJson as MarketResearchOutput) ??
    null;
  const customer =
    (agents.find((a) => a.agentKey === "customer_research")?.outputJson as CustomerResearchOutput) ??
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
        {
          id: "refine",
          label: "Refine & Versions",
          icon: History,
          metaText: `v${currentVersion}`,
        },
      ]
    : [
        { id: "report", label: "Final Report", icon: FileText },
        { id: "competitor_gap", label: "Competitor Gap", icon: Target },
        { id: "scenarios", label: "Scenario Analysis", icon: GitCompare },
        { id: "validation", label: "Idea Validation", icon: ClipboardCheck },
        {
          id: "refine",
          label: "Refine & Versions",
          icon: History,
          metaText: `v${currentVersion}`,
        },
      ];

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
                disabled={exportingPdf}
                onClick={() => void handleExportPdf()}
                className="flex items-center justify-between rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] px-3 py-2 text-xs font-medium text-[#222B1C] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3]/60 disabled:opacity-60 cursor-pointer disabled:cursor-wait"
              >
                <span>{exportingPdf ? "Generating PDF..." : "Download PDF Report"}</span>
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F6F1F]" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-[#4F6F1F]" />
                )}
              </button>
              {pdfError && (
                <p role="alert" className="text-[11px] leading-snug text-rose-700">
                  {pdfError}
                </p>
              )}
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
              Partial Analysis Notice ({completedAgents}/{totalAgents} Specialist Agents Completed)
            </p>
            <p className="mt-1 text-amber-900">
              {failedAgents.map((a) => `${a.agentName}: ${a.errorMessage || "Failed"}`).join(" · ")}.
              Sections relying on failed agents reflect available evidence without fabricated data.
            </p>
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

        {activeTab === "agents" && (
          <AgentReportsView
            agents={agents}
            startupId={startup.id}
            lockedAgentKey={singleAgentKey ?? undefined}
          />
        )}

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
