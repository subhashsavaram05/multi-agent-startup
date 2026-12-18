import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Loader2, RefreshCw, XCircle } from "lucide-react";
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

        if (
          (data.startup.status === "completed" || data.startup.status === "partial") &&
          data.report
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
  const completedCount = agents.filter((a) => a.status === "completed").length;
  const failedCount = agents.filter((a) => a.status === "failed").length;
  const isFinished =
    startup?.status === "completed" ||
    startup?.status === "partial" ||
    startup?.status === "failed";
  const hasReport = Boolean(details?.report);

  const stageIndex = COORDINATOR_STAGES.findIndex(
    (s) => s.key === startup?.coordinatorStage
  );

  return (
    <main className="mx-auto max-w-[1160px] px-6 py-12">
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-7">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-medium text-indigo-400">
              Live Multi-Agent Orchestration
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-slate-50">
              {startup?.briefJson?.startupTitle || "Analyzing Startup Concept"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              {startup?.coordinatorStatus || "Connecting to coordinator pipeline..."}
            </p>
          </div>

          <div className="flex items-center gap-6 font-mono text-xs text-slate-300 tabular-nums shrink-0">
            <div>
              <span className="text-slate-500">Elapsed</span>{" "}
              <span className="font-semibold text-slate-100">{elapsedSeconds}s</span>
            </div>
            <div>
              <span className="text-slate-500">Agents Done</span>{" "}
              <span className="font-semibold text-slate-100">{completedCount}/5</span>
            </div>
            {failedCount > 0 && (
              <div>
                <span className="text-rose-400">Failed</span>{" "}
                <span className="font-semibold text-rose-300">{failedCount}</span>
              </div>
            )}
          </div>
        </div>

        {/* Coordinator Stage Progression */}
        <div className="mt-6">
          <p className="text-xs font-medium text-slate-400">Coordinator Workflow</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
            {COORDINATOR_STAGES.map((stage, idx) => {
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
                  className={`rounded-lg border px-3 py-2.5 text-xs ${
                    isCompleted
                      ? "border-emerald-500/40 bg-emerald-950/20 text-emerald-200"
                      : isCurrent
                      ? "border-indigo-500 bg-indigo-950/40 text-indigo-100"
                      : "border-slate-800 bg-[#080D1A] text-slate-500"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{stage.label}</span>
                    {isCompleted ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : isCurrent ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400 shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Five Specialist Agents Live Grid */}
        <div className="mt-8">
          <p className="text-xs font-medium text-slate-400">Specialist Agent Tasks</p>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {AGENT_METADATA.map((meta) => {
              const run = agents.find((a) => a.agentKey === meta.key);
              const status = run?.status ?? "pending";

              let statusLabel = "Pending";
              let statusClass = "text-slate-400";
              let borderClass = "border-slate-800 bg-[#090F1E]";
              let icon = <Clock className="h-4 w-4 text-slate-500" />;

              if (status === "running") {
                statusLabel = "Analyzing";
                statusClass = "text-indigo-300";
                borderClass = "border-indigo-500/50 bg-indigo-950/20";
                icon = <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />;
              } else if (status === "refining") {
                statusLabel = "Refining Output";
                statusClass = "text-amber-300";
                borderClass = "border-amber-500/50 bg-amber-950/20";
                icon = <RefreshCw className="h-4 w-4 animate-spin text-amber-400" />;
              } else if (status === "completed") {
                statusLabel = "Completed";
                statusClass = "text-emerald-400";
                borderClass = "border-emerald-500/35 bg-emerald-950/15";
                icon = <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
              } else if (status === "failed") {
                statusLabel = "Failed";
                statusClass = "text-rose-400";
                borderClass = "border-rose-500/40 bg-rose-950/20";
                icon = <XCircle className="h-4 w-4 text-rose-400" />;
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
                  className={`flex flex-col justify-between rounded-lg border p-4 ${borderClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-semibold text-slate-100">
                        {meta.name}
                      </h2>
                      {icon}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {meta.focus}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-slate-800/80 pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-medium ${statusClass}`}>{statusLabel}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {durationSec !== null
                          ? `${durationSec}s · Pass ${run?.attemptCount ?? 1}`
                          : run?.attemptCount
                          ? `Pass ${run.attemptCount}`
                          : "Queued"}
                      </span>
                    </div>
                    {run?.errorMessage && (
                      <p className="mt-2 text-xs text-rose-300 leading-snug">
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
          <div className="mt-6 rounded-lg border border-amber-500/40 bg-amber-950/30 p-4 text-xs text-amber-200">
            Status polling encountered an error: {pollError}
          </div>
        )}

        {startup?.status === "failed" && (
          <div className="mt-6 rounded-lg border border-rose-500/40 bg-rose-950/30 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-rose-200">
                  Analysis Could Not Be Completed
                </p>
                <p className="mt-1 text-xs leading-relaxed text-rose-200/90">
                  {startup.errorMessage ||
                    "One or more upstream Gemini API calls failed. Please check your GEMINI_API_KEY configuration and try again."}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-6">
          <button
            type="button"
            onClick={onBackToIntake}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
          >
            Back to Idea Intake
          </button>

          {isFinished && hasReport && details && (
            <button
              type="button"
              onClick={() => onComplete(details)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 cursor-pointer"
            >
              <span>Open Intelligence Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </main>
  );
};
