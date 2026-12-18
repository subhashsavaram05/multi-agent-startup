import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { fetchStartupDetails } from "../api/client";
import { AGENT_METADATA, type StartupDetailsResponse } from "../types/analysis";

interface AnalysisProgressViewProps {
  startupId: string;
  onComplete: (details: StartupDetailsResponse) => void;
  onBackToIntake: () => void;
}

const COORDINATOR_STAGES = [
  { key: "structuring", label: "01. Structuring Idea" },
  { key: "dispatching_agents", label: "02. Running 5 Agents" },
  { key: "auditing", label: "03. Auditing Consistency" },
  { key: "refining", label: "04. Targeted Refinements" },
  { key: "synthesizing", label: "05. Synthesizing Report" },
];

export const AnalysisProgressView: React.FC<AnalysisProgressViewProps> = ({
  startupId,
  onComplete,
  onBackToIntake,
}) => {
  const [details, setDetails] = useState<StartupDetailsResponse | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const onCompleteRef = React.useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let active = true;
    const startTime = Date.now();

    const timer = setInterval(() => {
      if (active) {
        setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
      }
    }, 1000);

    const poll = async () => {
      try {
        const data = await fetchStartupDetails(startupId);
        if (!active) return;
        setDetails(data);
        setPollError(null);

        const isSingle = Boolean(
          data.startup.selectedAgent && data.startup.selectedAgent !== "coordinator"
        );

        if (
          (data.startup.status === "completed" || data.startup.status === "partial") &&
          (Boolean(data.report) || isSingle)
        ) {
          clearInterval(pollTimer);
          clearInterval(timer);
          setTimeout(() => {
            if (active) {
              onCompleteRef.current(data);
            }
          }, 700);
        } else if (data.startup.status === "failed") {
          clearInterval(pollTimer);
          clearInterval(timer);
        }
      } catch (err) {
        if (!active) return;
        setPollError(err instanceof Error ? err.message : "Failed to fetch analysis status");
      }
    };

    void poll();
    const pollTimer = setInterval(poll, 1500);

    return () => {
      active = false;
      clearInterval(pollTimer);
      clearInterval(timer);
    };
  }, [startupId]);

  const startup = details?.startup;
  const agents = details?.agents ?? [];
  const selectedAgent = startup?.selectedAgent ?? "coordinator";
  const isSingleAgent = selectedAgent !== "coordinator";
  const visibleAgentMeta = isSingleAgent
    ? AGENT_METADATA.filter((m) => m.key === selectedAgent)
    : AGENT_METADATA;
  const activeSingleMeta = isSingleAgent ? visibleAgentMeta[0] : null;
  const totalAgents = visibleAgentMeta.length;

  const currentVersion = startup?.currentVersion ?? 1;
  const isRefinement = currentVersion > 1;
  const preservedCount = agents.filter((a) => a.status === "preserved").length;
  const completedCount = agents.filter(
    (a) => a.status === "completed" || a.status === "preserved"
  ).length;
  const failedCount = agents.filter((a) => a.status === "failed").length;
  const isFinished =
    startup?.status === "completed" ||
    startup?.status === "partial" ||
    startup?.status === "failed";
  const hasReport =
    Boolean(details?.report) ||
    (isSingleAgent && (startup?.status === "completed" || startup?.status === "partial"));

  const stages = isRefinement
    ? isSingleAgent
      ? [
          {
            key: "refining",
            label: `01. Refining ${activeSingleMeta?.shortName ?? "Agent"}`,
          },
        ]
      : [
          { key: "refining", label: "01. Regenerating Affected Agents" },
          { key: "synthesizing", label: "02. Re-Synthesizing Report" },
        ]
    : isSingleAgent
    ? [
        { key: "structuring", label: "01. Structuring Idea" },
        {
          key: "dispatching_agents",
          label: `02. Running ${activeSingleMeta?.shortName ?? "Agent"}`,
        },
      ]
    : COORDINATOR_STAGES;

  const stageGridClass =
    stages.length === 1
      ? "sm:grid-cols-1 max-w-md"
      : stages.length === 2
      ? "sm:grid-cols-2"
      : "sm:grid-cols-5";

  const stageIndex = stages.findIndex((s) => s.key === startup?.coordinatorStage);

  return (
    <main className="mx-auto max-w-[1160px] px-6 py-12 sm:px-10 lg:px-14">
      <div className="rounded-2xl border border-[#CFE0B8] bg-white p-7 sm:p-9">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E4ECDA] pb-6 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold text-[#4F6F1F]">
              {isRefinement
                ? `Version ${currentVersion} Refinement`
                : isSingleAgent
                ? "Live Specialist Agent Run"
                : "Live Multi-Agent Orchestration"}
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#111312]">
              {startup?.briefJson?.startupTitle || "Analyzing Startup Concept"}
            </h1>
            <p className="mt-1.5 text-sm text-[#4E5748]">
              {startup?.coordinatorStatus || "Connecting to coordinator pipeline..."}
            </p>
          </div>

          <div className="flex items-center gap-6 font-mono text-xs text-[#4C5546] tabular-nums shrink-0">
            <div>
              <span className="text-[#697362]">Elapsed</span>{" "}
              <span className="font-semibold text-[#111312]">{elapsedSeconds}s</span>
            </div>
            <div>
              <span className="text-[#697362]">
                {isSingleAgent ? "Agent Done" : "Agents Done"}
              </span>{" "}
              <span className="font-semibold text-[#111312]">
                {completedCount}/{totalAgents}
              </span>
            </div>
            {preservedCount > 0 && (
              <div>
                <span className="text-[#697362]">Preserved</span>{" "}
                <span className="font-semibold text-[#3B5914]">{preservedCount}</span>
              </div>
            )}
            {failedCount > 0 && (
              <div>
                <span className="text-rose-700">Failed</span>{" "}
                <span className="font-semibold text-rose-800">{failedCount}</span>
              </div>
            )}
          </div>
        </div>

        {/* Workflow Progression */}
        <div className="mt-6">
          <p className="text-xs font-semibold text-[#3B4435]">
            {isRefinement
              ? "Refinement Workflow"
              : isSingleAgent
              ? "Agent Workflow"
              : "Coordinator Workflow"}
          </p>
          <div className={`mt-3 grid grid-cols-1 gap-2.5 ${stageGridClass}`}>
            {stages.map((stage, idx) => {
              const isCompleted =
                startup?.coordinatorStage === "completed" ||
                (stageIndex !== -1 && idx < stageIndex);
              const isCurrent =
                startup?.coordinatorStage !== "completed" &&
                startup?.coordinatorStage !== "failed" &&
                stageIndex === idx;

              return (
                <div
                  key={stage.key}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    isCompleted
                      ? "border-[#B9D09A] bg-[#EFF6E3] text-[#283B0E]"
                      : isCurrent
                      ? "border-[#4F6F1F] bg-[#F5FAEC] text-[#111312]"
                      : "border-[#E4ECDA] bg-[#FAFDF7] text-[#6E7866]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{stage.label}</span>
                    {isCompleted ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#3F5D16] shrink-0" />
                    ) : isCurrent ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F6F1F] shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-[#9AA492] shrink-0" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Specialist Agent Live Grid */}
        <div className="mt-8">
          <p className="text-xs font-semibold text-[#3B4435]">
            {isSingleAgent ? "Selected Specialist Agent" : "Specialist Agent Tasks"}
          </p>
          <div
            className={`mt-3 grid grid-cols-1 gap-3.5 ${
              isSingleAgent ? "max-w-xl" : "md:grid-cols-2 lg:grid-cols-3"
            }`}
          >
            {visibleAgentMeta.map((meta) => {
              const run = agents.find((a) => a.agentKey === meta.key);
              const status = run?.status ?? "pending";

              let statusLabel = "Pending";
              let statusClass = "text-[#636D5C]";
              let borderClass = "border-[#E4ECDA] bg-[#FAFDF7]";
              let icon = <Clock className="h-4 w-4 text-[#8C9684]" />;

              if (status === "running") {
                statusLabel = "Analyzing";
                statusClass = "text-[#4F6F1F]";
                borderClass = "border-[#8FB060] bg-[#F4F9EB]";
                icon = <Loader2 className="h-4 w-4 animate-spin text-[#4F6F1F]" />;
              } else if (status === "refining") {
                statusLabel = "Refining Output";
                statusClass = "text-amber-800";
                borderClass = "border-amber-300 bg-amber-50/70";
                icon = <RefreshCw className="h-4 w-4 animate-spin text-amber-700" />;
              } else if (status === "preserved") {
                statusLabel = "Preserved (Unchanged)";
                statusClass = "text-[#3B5914]";
                borderClass = "border-[#D4E2C0] bg-[#F5F8F1]";
                icon = <ShieldCheck className="h-4 w-4 text-[#4F6F1F]" />;
              } else if (status === "completed") {
                statusLabel = "Completed";
                statusClass = "text-[#355012]";
                borderClass = "border-[#C4D7A8] bg-[#EFF6E3]/65";
                icon = <CheckCircle2 className="h-4 w-4 text-[#3F5D16]" />;
              } else if (status === "failed") {
                statusLabel = "Failed";
                statusClass = "text-rose-700";
                borderClass = "border-rose-300 bg-rose-50/80";
                icon = <XCircle className="h-4 w-4 text-rose-700" />;
              }

              const durationSec =
                run?.startedAt && run?.completedAt
                  ? Math.max(
                      1,
                      Math.round(
                        (new Date(run.completedAt).getTime() -
                          new Date(run.startedAt).getTime()) /
                          1000
                      )
                    )
                  : null;

              return (
                <div
                  key={meta.key}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${borderClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-bold text-[#111312]">
                        {meta.name}
                      </h2>
                      {icon}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#525B4B]">
                      {meta.focus}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-[#DFE8D3] pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${statusClass}`}>{statusLabel}</span>
                      <span className="font-mono text-[#656F5E] tabular-nums">
                        {durationSec !== null
                          ? `${durationSec}s · Pass ${run?.attemptCount ?? 1}`
                          : run?.attemptCount
                          ? `Pass ${run.attemptCount}`
                          : "Queued"}
                      </span>
                    </div>
                    {run?.errorMessage && (
                      <p className="mt-2 text-xs text-rose-800 leading-snug">
                        {run.errorMessage}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Error & Action Footer */}
        {pollError && (
          <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            Status polling encountered an error: {pollError}
          </div>
        )}

        {startup?.status === "failed" && (
          <div className="mt-6 rounded-xl border border-rose-300 bg-rose-50 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-rose-950">
                  Analysis Could Not Be Completed
                </p>
                <p className="mt-1 text-xs leading-relaxed text-rose-900">
                  {startup.errorMessage ||
                    "One or more upstream Gemini API calls failed. Please check your GEMINI_API_KEY configuration and try again."}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#E4ECDA] pt-6">
          <button
            type="button"
            onClick={onBackToIntake}
            className="rounded-xl border border-[#C7D9AE] bg-white px-4 py-2.5 text-xs font-semibold text-[#2E460F] transition-colors hover:bg-[#F3F8EB] cursor-pointer"
          >
            Back to Idea Intake
          </button>

          {isFinished && hasReport && details && (
            <button
              type="button"
              onClick={() => onComplete(details)}
              className="btn-olive inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all cursor-pointer"
            >
              <span>
                {isSingleAgent ? "Open Agent Report" : "Open Intelligence Dashboard"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </main>
  );
};
