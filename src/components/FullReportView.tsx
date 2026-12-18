import React, { useState } from "react";
import { ChevronDown, ChevronRight, Download, FileSpreadsheet, FileText } from "lucide-react";
import type { StartupDetailsResponse } from "../types/analysis";
import {
  downloadCsvReport,
  downloadJsonReport,
  downloadPdfReport,
  downloadServerMarkdown,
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
      <div className="rounded-2xl border border-[#D4E2C0] bg-white p-8 text-center text-sm text-[#5A6353]">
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
            <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5">
              <p className="text-xs font-medium text-[#5A6353]">TAM</p>
              <p className="mt-1 font-mono text-base font-bold text-[#111312] tabular-nums">
                ${report.tamSamSom.tamUsdMillions}M
              </p>
            </div>
            <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5">
              <p className="text-xs font-medium text-[#5A6353]">SAM</p>
              <p className="mt-1 font-mono text-base font-bold text-[#111312] tabular-nums">
                ${report.tamSamSom.samUsdMillions}M
              </p>
            </div>
            <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5">
              <p className="text-xs font-medium text-[#5A6353]">SOM</p>
              <p className="mt-1 font-mono text-base font-bold text-[#111312] tabular-nums">
                ${report.tamSamSom.somUsdMillions}M
              </p>
            </div>
          </div>
          <p>{report.tamSamSom.narrative}</p>
          <p className="text-xs text-[#5E6857]">Note: {report.tamSamSom.confidenceNote}</p>
        </div>
      ),
    },
    {
      id: 6,
      title: "06. Competitor Analysis",
      content: (
        <div className="space-y-3">
          <p>{report.competitorAnalysis}</p>
          {report.competitorGapSummary && (
            <div className="rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] p-4 text-xs leading-relaxed text-[#333D2B]">
              <p className="font-semibold text-[#2E460F]">Integrated Competitor Gap Summary</p>
              <p className="mt-1">{report.competitorGapSummary}</p>
            </div>
          )}
        </div>
      ),
    },
    { id: 7, title: "07. Customer Personas", content: <p>{report.customerPersonas}</p> },
    {
      id: 8,
      title: "08. Customer Pain Points",
      content: (
        <div className="space-y-3">
          <p>{report.customerPainPoints}</p>
          {report.ideaValidationSummary && (
            <div className="rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] p-4 text-xs leading-relaxed text-[#333D2B]">
              <p className="font-semibold text-[#2E460F]">Integrated Idea Validation Summary</p>
              <p className="mt-1">{report.ideaValidationSummary}</p>
            </div>
          )}
        </div>
      ),
    },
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
    {
      id: 14,
      title: "14. Financial Analysis",
      content: (
        <div className="space-y-3">
          <p>{report.financialAnalysis}</p>
          {report.scenarioAnalysisSummary && (
            <div className="rounded-xl border border-[#DCE6CE] bg-[#FAFDF7] p-4 text-xs leading-relaxed text-[#333D2B]">
              <p className="font-semibold text-[#2E460F]">Integrated Scenario Analysis Summary</p>
              <p className="mt-1">{report.scenarioAnalysisSummary}</p>
            </div>
          )}
        </div>
      ),
    },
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
        <div className="space-y-3">
          <p>
            Overall Risk Level:{" "}
            <strong className="text-[#111312]">{report.riskAssessment.overallRiskLevel}</strong> —{" "}
            {report.riskAssessment.summary}
          </p>
          <div className="divide-y divide-[#E6EEDC] border-t border-[#E6EEDC]">
            {report.riskAssessment.topRisks.map((r) => (
              <div key={r.title} className="py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#111312]">
                    {r.category} · {r.title}
                  </span>
                  <span className="font-mono text-[#5A6353] tabular-nums">
                    L:{r.likelihood}/10 · I:{r.impact}/10
                  </span>
                </div>
                <p className="mt-1 text-[#525B4B]">Mitigation: {r.mitigation}</p>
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
            <span className="font-mono text-lg font-bold text-[#4F6F1F] tabular-nums">
              {report.startupValidationScore.overallScore} / 100 —{" "}
              {report.startupValidationScore.verdictLabel}
            </span>
          </div>
          <p className="text-xs text-[#5A6353]">{report.startupValidationScore.disclaimer}</p>
        </div>
      ),
    },
    {
      id: 20,
      title: "20. Final Coordinator Recommendations",
      content: (
        <div className="space-y-3">
          <p>{report.finalCoordinatorRecommendations.synthesisNarrative}</p>
          <div className="divide-y divide-[#E6EEDC] border-t border-[#E6EEDC]">
            {report.finalCoordinatorRecommendations.prioritizedActions.map((act) => (
              <div key={act.priority} className="py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#111312]">
                    P{act.priority}: {act.action}
                  </span>
                  <span className="font-medium text-[#4F6F1F]">{act.ownerFocus}</span>
                </div>
                <p className="mt-1 text-[#525B4B]">{act.rationale}</p>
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
        <div className="divide-y divide-[#E6EEDC] border-t border-[#E6EEDC]">
          {report.executionRoadmap.map((step) => (
            <div key={step.stepNumber} className="py-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#111312]">
                  Step {step.stepNumber}: {step.phaseTitle}
                </span>
                <span className="font-mono font-medium text-[#4F6F1F]">{step.timeframe}</span>
              </div>
              <ul className="mt-2 space-y-1 text-[#464F40]">
                {step.objectives.map((obj) => (
                  <li key={obj}>· {obj}</li>
                ))}
              </ul>
              <p className="mt-2 font-medium text-[#355211]">
                Validation Gate: {step.validationGate}
              </p>
            </div>
          ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4E2C0] bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#111312]">
            Consolidated 21-Section Coordinator Report
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6353]">
            Synthesized across five specialist agents with cross-agent consistency checks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="rounded-xl border border-[#C7D9AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] cursor-pointer"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-xl border border-[#C7D9AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] cursor-pointer"
          >
            Collapse All
          </button>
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
            onClick={() => void downloadServerMarkdown(details.startup.id, "final_report")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D9AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Markdown</span>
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

      {/* Coordinator Reconciliation Notes */}
      {report.contradictionsAndGapsResolved.length > 0 && (
        <div className="rounded-2xl border border-[#CFE0B8] bg-[#EFF6E3]/65 p-5">
          <h3 className="font-display text-sm font-bold text-[#283B0E]">
            Coordinator Cross-Agent Audit & Reconciliations
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#384430]">
            {report.contradictionsAndGapsResolved.map((note) => (
              <li key={note}>· {note}</li>
            ))}
          </ul>
          {report.limitationsNotice && (
            <p className="mt-3 border-t border-[#D6E4C2] pt-3 text-xs text-[#4C5744]">
              <strong className="text-[#1F2A11]">Limitations:</strong> {report.limitationsNotice}
            </p>
          )}
        </div>
      )}

      {/* 21 Expandable Sections */}
      <div className="divide-y divide-[#E4ECDA] rounded-2xl border border-[#D4E2C0] bg-white">
        {sections.map((section) => {
          const isOpen = expandedIds.has(section.id);
          return (
            <div key={section.id}>
              <button
                type="button"
                onClick={() => toggleId(section.id)}
                className="flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-[#FAFDF7] cursor-pointer"
              >
                <span className="font-display text-sm font-bold text-[#111312]">
                  {section.title}
                </span>
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-[#4F6F1F]" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-[#7A8472]" />
                )}
              </button>
              {isOpen && (
                <div className="px-6 pb-5 text-sm leading-relaxed text-[#3F4839]">
                  {section.content}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {/* Preserved Agent Highlights & Missing Information */}
      {((report.preservedAgentHighlights && report.preservedAgentHighlights.length > 0) ||
        (report.missingInformationAndEvidenceGaps &&
          report.missingInformationAndEvidenceGaps.length > 0)) && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {report.preservedAgentHighlights && report.preservedAgentHighlights.length > 0 && (
            <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#111312]">
                Preserved Individual Agent Highlights
              </h3>
              <div className="mt-3 divide-y divide-[#E6EEDC] text-xs">
                {report.preservedAgentHighlights.map((item) => (
                  <div key={item.agentName} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="font-semibold text-[#2E460F]">{item.agentName}</p>
                    <p className="mt-0.5 leading-relaxed text-[#3F4839]">{item.keyTakeaway}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          {report.missingInformationAndEvidenceGaps &&
            report.missingInformationAndEvidenceGaps.length > 0 && (
              <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
                <h3 className="font-display text-sm font-bold text-[#111312]">
                  Missing Information &amp; Evidence Gaps
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#3F4839]">
                  {report.missingInformationAndEvidenceGaps.map((gapItem) => (
                    <li key={gapItem}>· {gapItem}</li>
                  ))}
                </ul>
              </section>
            )}
        </div>
      )}
    </div>
  );
};
