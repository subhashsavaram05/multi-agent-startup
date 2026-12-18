import React, { useEffect, useState } from "react";
import { fetchStartupDetails } from "../api/client";
import type {
  FinancialRiskOutput,
  StartupDetailsResponse,
} from "../types/analysis";
import { FullReportView } from "./FullReportView";
import { BrandMark } from "./TopBar";

declare global {
  interface Window {
    __PRINT_REPORT_READY__?: boolean;
    __PRINT_REPORT_ERROR__?: string;
  }
}

interface PrintableReportViewProps {
  startupId: string;
}

export const PrintableReportView: React.FC<PrintableReportViewProps> = ({ startupId }) => {
  const [details, setDetails] = useState<StartupDetailsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.style.background = "#ffffff";
    document.body.style.background = "#ffffff";
    let active = true;
    window.__PRINT_REPORT_READY__ = false;
    window.__PRINT_REPORT_ERROR__ = undefined;

    fetchStartupDetails(startupId)
      .then((data) => {
        if (!active) return;
        setDetails(data);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Failed to load startup report.";
        setError(msg);
        window.__PRINT_REPORT_ERROR__ = msg;
      });

    return () => {
      active = false;
    };
  }, [startupId]);

  useEffect(() => {
    if (!details) return;
    let cancelled = false;

    const waitReady = async () => {
      try {
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
        const images = Array.from(document.images);
        await Promise.all(
          images.map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((resolve) => {
                  img.addEventListener("load", () => resolve(), { once: true });
                  img.addEventListener("error", () => resolve(), { once: true });
                })
          )
        );
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
        if (!cancelled) {
          window.__PRINT_REPORT_READY__ = true;
        }
      } catch (err) {
        if (!cancelled) {
          window.__PRINT_REPORT_ERROR__ =
            err instanceof Error ? err.message : "Failed to render printable report.";
        }
      }
    };

    void waitReady();
    return () => {
      cancelled = true;
    };
  }, [details]);

  if (error) {
    return (
      <div className="mx-auto max-w-[1040px] p-10 text-sm text-rose-800">
        Could not load report for PDF export: {error}
      </div>
    );
  }

  if (!details) {
    return (
      <div className="mx-auto max-w-[1040px] p-10 text-sm text-[#4C5546]">
        Loading startup final report...
      </div>
    );
  }

  const { startup, agents, report } = details;
  const finance =
    (agents.find((a) => a.agentKey === "financial_risk")?.outputJson as FinancialRiskOutput) ??
    null;

  const completedAgents = agents.filter((a) => a.status === "completed").length;
  const title = startup.briefJson?.startupTitle || "Startup Intelligence Report";
  const generatedDate = new Date(startup.updatedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const riskColor =
    report?.riskAssessment.overallRiskLevel === "Low"
      ? "text-[#355211]"
      : report?.riskAssessment.overallRiskLevel === "Moderate"
      ? "text-[#4F6F1F]"
      : report?.riskAssessment.overallRiskLevel === "Elevated"
      ? "text-amber-700"
      : "text-rose-700";

  return (
    <div className="bg-white text-[#111312]">
      <div className="mx-auto w-[1040px] space-y-8 px-6 py-8">
        {/* ======================== TITLE PAGE ======================== */}
        <section className="pdf-page-break flex min-h-[1360px] flex-col justify-between rounded-3xl border border-[#CFE0B8] bg-white p-12">
          <div>
            <div className="flex items-center justify-between border-b border-[#E4ECDA] pb-6">
              <div className="flex items-center gap-3.5">
                <BrandMark className="h-11 w-11" />
                <div>
                  <p className="font-display text-xl font-bold tracking-tight text-[#111312]">
                    NextGents
                  </p>
                  <p className="text-xs text-[#5A6353]">
                    Multi-Agent Startup Intelligence &amp; Validation Platform
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-[#CFE0B8] bg-[#EFF6E3] px-4 py-1.5 font-mono text-xs font-semibold text-[#2F4511]">
                FINAL REPORT · {startup.status.toUpperCase()}
              </span>
            </div>

            <div className="mt-12">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#4F6F1F]">
                Multi-Agent Startup Final Report
              </p>
              <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight text-[#111312]">
                {title}
              </h1>
              <p className="mt-5 text-base leading-relaxed text-[#3F4839]">
                {startup.briefJson?.oneLineSummary || startup.idea}
              </p>
            </div>

            {/* Metadata Grid */}
            <div className="mt-10 grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A6353]">
                  Industry Sector
                </p>
                <p className="mt-1.5 font-display text-sm font-bold text-[#111312]">
                  {startup.briefJson?.inferredIndustry || startup.industry || "Inferred"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A6353]">
                  Target Geography
                </p>
                <p className="mt-1.5 font-display text-sm font-bold text-[#111312]">
                  {startup.briefJson?.inferredGeography || startup.targetLocation || "Global / Regional"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A6353]">
                  Primary Target Customer
                </p>
                <p className="mt-1.5 font-display text-sm font-bold text-[#111312]">
                  {startup.briefJson?.inferredTargetCustomer || startup.targetCustomer || "Early Adopters"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A6353]">
                  Budget Parameters
                </p>
                <p className="mt-1.5 font-display text-sm font-bold text-[#111312]">
                  {startup.briefJson?.budgetConstraintNote || startup.budget || "Lean Seed"}
                </p>
              </div>
            </div>

            {/* Key Headline Metrics */}
            <div className="mt-6 grid grid-cols-4 gap-4">
              <div className="rounded-2xl border border-[#CFE0B8] bg-[#EFF6E3]/70 p-5">
                <p className="text-xs font-medium text-[#3B5914]">Validation Score</p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#2F4511] tabular-nums">
                  {report ? `${report.startupValidationScore.overallScore}/100` : "—"}
                </p>
                <p className="mt-1 text-[11px] text-[#464F40]">
                  {report?.startupValidationScore.verdictLabel || "Synthesized"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-5">
                <p className="text-xs font-medium text-[#5A6353]">Estimation Cost</p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#111312] tabular-nums">
                  {finance
                    ? `$${finance.initialInvestmentUsd.toLocaleString()}`
                    : startup.briefJson?.budgetConstraintNote || startup.budget || "—"}
                </p>
                <p className="mt-1 text-[11px] text-[#5A6353]">Initial seed estimate</p>
              </div>
              <div className="rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-5">
                <p className="text-xs font-medium text-[#5A6353]">Overall Risk Level</p>
                <p className={`mt-2 font-display text-2xl font-bold ${riskColor}`}>
                  {report?.riskAssessment.overallRiskLevel || "—"}
                </p>
                <p className="mt-1 text-[11px] text-[#5A6353]">Cross-agent audited</p>
              </div>
              <div className="rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-5">
                <p className="text-xs font-medium text-[#5A6353]">Agent Coverage</p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#111312] tabular-nums">
                  {completedAgents}/5
                </p>
                <p className="mt-1 text-[11px] text-[#5A6353]">Specialist models</p>
              </div>
            </div>

            {/* Table of Contents */}
            <div className="mt-10 rounded-2xl border border-[#E1EAD4] bg-[#FAFDF7] p-6">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4F6F1F]">
                Final Report Contents
              </p>
              <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-2.5 text-sm text-[#2E3828]">
                <p>
                  <strong className="font-mono text-[#4F6F1F]">01.</strong> Market Research &amp;
                  Competitive Landscape
                </p>
                <p>
                  <strong className="font-mono text-[#4F6F1F]">02.</strong> Product &amp; MVP
                  Execution Plan
                </p>
                <p>
                  <strong className="font-mono text-[#4F6F1F]">03.</strong> Branding &amp;
                  Go-To-Market Strategy
                </p>
                <p>
                  <strong className="font-mono text-[#4F6F1F]">04.</strong> Financial Projections
                  &amp; Seed Allocation
                </p>
                <p className="col-span-2">
                  <strong className="font-mono text-[#4F6F1F]">05.</strong> Coordinator
                  Recommendations &amp; 30-Day Action Plan
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#E4ECDA] pt-6 text-xs text-[#5A6353]">
            <span>Generated on {generatedDate}</span>
            <span className="font-mono">ID: {startup.id}</span>
          </div>
        </section>

        {/* ======================== 5-CARD FINAL REPORT ======================== */}
        <FullReportView details={details} printMode />
      </div>
    </div>
  );
};
