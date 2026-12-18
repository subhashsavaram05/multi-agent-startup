import React, { useState } from "react";
import { ChevronDown, ChevronRight, Download, FileSpreadsheet, FileText } from "lucide-react";
import type { StartupDetailsResponse } from "../types/analysis";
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

export const FullReportView: React.FC<FullReportViewProps> = ({ details }) => {
  const report = details.report;
  const [expandedIds, setExpandedIds] = useState<Set<number>>(
    () => new Set(Array.from({ length: 21 }, (_, idx) => idx + 1))
  );

  if (!report) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center text-sm text-slate-400">
        Consolidated Coordinator Report is not available for this run.
      </div>
    );
  }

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

  const sections: ReportSectionItem[] = [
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
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3">
              <p className="text-xs text-slate-400">TAM</p>
              <p className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                ${report.tamSamSom.tamUsdMillions}M
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3">
              <p className="text-xs text-slate-400">SAM</p>
              <p className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                ${report.tamSamSom.samUsdMillions}M
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3">
              <p className="text-xs text-slate-400">SOM</p>
              <p className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                ${report.tamSamSom.somUsdMillions}M
              </p>
            </div>
          </div>
          <p>{report.tamSamSom.narrative}</p>
          <p className="text-xs text-slate-400">Note: {report.tamSamSom.confidenceNote}</p>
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
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-emerald-400">Strengths</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-300">
              {report.swotAnalysis.strengths.map((x) => (
                <li key={x}>· {x}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-amber-400">Weaknesses</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-300">
              {report.swotAnalysis.weaknesses.map((x) => (
                <li key={x}>· {x}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-indigo-400">Opportunities</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-300">
              {report.swotAnalysis.opportunities.map((x) => (
                <li key={x}>· {x}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-rose-400">Threats</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-300">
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
        <div className="space-y-3">
          <p>
            Overall Risk Level:{" "}
            <strong className="text-slate-100">{report.riskAssessment.overallRiskLevel}</strong> —{" "}
            {report.riskAssessment.summary}
          </p>
          <div className="space-y-2">
            {report.riskAssessment.topRisks.map((r) => (
              <div key={r.title} className="rounded-lg border border-slate-800 bg-[#080D1A] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">
                    [{r.category}] {r.title}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    L:{r.likelihood}/10 · I:{r.impact}/10
                  </span>
                </div>
                <p className="mt-1 text-slate-400">Mitigation: {r.mitigation}</p>
              </div>
            ))}
          </div>
        </div>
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
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-lg font-semibold text-indigo-300 tabular-nums">
              {report.startupValidationScore.overallScore} / 100 —{" "}
              {report.startupValidationScore.verdictLabel}
            </span>
          </div>
          <p className="text-xs text-slate-400">{report.startupValidationScore.disclaimer}</p>
        </div>
      ),
    },
    {
      id: 20,
      title: "20. Final Coordinator Recommendations",
      content: (
        <div className="space-y-3">
          <p>{report.finalCoordinatorRecommendations.synthesisNarrative}</p>
          <div className="space-y-2">
            {report.finalCoordinatorRecommendations.prioritizedActions.map((act) => (
              <div
                key={act.priority}
                className="rounded-lg border border-slate-800 bg-[#080D1A] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">
                    P{act.priority}: {act.action}
                  </span>
                  <span className="text-indigo-300">{act.ownerFocus}</span>
                </div>
                <p className="mt-1 text-slate-400">{act.rationale}</p>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 21,
      title: "21. Step-by-Step Execution Roadmap",
      content: (
        <div className="space-y-3">
          {report.executionRoadmap.map((step) => (
            <div
              key={step.stepNumber}
              className="rounded-lg border border-slate-800 bg-[#080D1A] p-3.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-100">
                  Step {step.stepNumber}: {step.phaseTitle}
                </span>
                <span className="font-mono text-indigo-300">{step.timeframe}</span>
              </div>
              <ul className="mt-2 space-y-1 text-slate-300">
                {step.objectives.map((obj) => (
                  <li key={obj}>· {obj}</li>
                ))}
              </ul>
              <p className="mt-2 text-emerald-400">Validation Gate: {step.validationGate}</p>
            </div>
          ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0D1424] p-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-50">
            Consolidated 21-Section Coordinator Report
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Synthesized across five specialist agents with cross-agent consistency checks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            Collapse All
          </button>
          <button
            type="button"
            onClick={() => downloadPdfReport(details)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => downloadCsvReport(details)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => downloadJsonReport(details)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Coordinator Reconciliation Notes */}
      {report.contradictionsAndGapsResolved.length > 0 && (
        <div className="rounded-xl border border-indigo-500/30 bg-[#0D1424] p-5">
          <h3 className="font-display text-sm font-semibold text-indigo-300">
            Coordinator Cross-Agent Audit & Reconciliations
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-300">
            {report.contradictionsAndGapsResolved.map((note) => (
              <li key={note}>· {note}</li>
            ))}
          </ul>
          {report.limitationsNotice && (
            <p className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-400">
              <strong className="text-slate-300">Limitations:</strong> {report.limitationsNotice}
            </p>
          )}
        </div>
      )}

      {/* 21 Expandable Sections */}
      <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#0D1424]">
        {sections.map((section) => {
          const isOpen = expandedIds.has(section.id);
          return (
            <div key={section.id}>
              <button
                type="button"
                onClick={() => toggleId(section.id)}
                className="flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-slate-900/50 cursor-pointer"
              >
                <span className="font-display text-sm font-semibold text-slate-100">
                  {section.title}
                </span>
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                )}
              </button>
              {isOpen && (
                <div className="px-6 pb-5 text-sm leading-relaxed text-slate-300">
                  {section.content}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
