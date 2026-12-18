import React, { useState } from "react";
import { ArrowRight, Check, Layout, MousePointerClick } from "lucide-react";
import type { ProductOperationsOutput } from "../types/analysis";

interface PrototypePreviewProps {
  product: ProductOperationsOutput | null;
}

export const PrototypePreview: React.FC<PrototypePreviewProps> = ({ product }) => {
  const proto = product?.prototypeConcept;
  const [activeScreenIdx, setActiveScreenIdx] = useState(0);
  const [activeFlowStep, setActiveFlowStep] = useState(0);
  const [actionToast, setActionToast] = useState<string | null>(null);

  if (!proto || proto.screens.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center">
        <Layout className="mx-auto h-7 w-7 text-slate-500" />
        <p className="mt-3 text-sm font-medium text-slate-200">
          Prototype Preview Unavailable
        </p>
        <p className="mt-1 text-xs text-slate-400">
          The Product & Operations Agent did not produce prototype specifications for this analysis.
        </p>
      </div>
    );
  }

  const currentScreen = proto.screens[activeScreenIdx] ?? proto.screens[0];

  const handleSimulatedAction = () => {
    setActionToast(`Simulated action: "${currentScreen.primaryAction}"`);
    const nextIdx = (activeScreenIdx + 1) % proto.screens.length;
    setActiveScreenIdx(nextIdx);
    if (proto.userFlowSteps.length > 0) {
      setActiveFlowStep((prev) => (prev + 1) % proto.userFlowSteps.length);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & MVP Summary */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-medium text-indigo-400">
              Interactive MVP Prototype Concept
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-50">
              {proto.appName}
            </h2>
            <p className="mt-1 text-sm text-slate-400">{proto.tagline}</p>
          </div>
          <div className="font-mono text-xs text-slate-300 tabular-nums">
            Est. MVP Build: {product.mvpBlueprint.estimatedBuildWeeks} weeks ·{" "}
            {proto.screens.length} Core Screens
          </div>
        </div>

        {/* Interactive User Flow Stepper */}
        <div className="mt-5">
          <p className="text-xs font-medium text-slate-400">End-to-End User Flow</p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {proto.userFlowSteps.map((step, idx) => {
              const isSelected = activeFlowStep === idx;
              return (
                <button
                  key={step.stepNumber}
                  type="button"
                  onClick={() => {
                    setActiveFlowStep(idx);
                    if (idx < proto.screens.length) setActiveScreenIdx(idx);
                  }}
                  className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-950/35 text-slate-50"
                      : "border-slate-800 bg-[#080D1A] text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="font-mono text-[11px] text-indigo-400 tabular-nums">
                    Step 0{step.stepNumber}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-100">{step.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    {step.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Simulated App Frame */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Screen Selector Sidebar */}
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5 lg:col-span-4">
          <p className="text-xs font-medium text-slate-400">MVP Screens</p>
          <div className="mt-3 space-y-2">
            {proto.screens.map((scr, idx) => {
              const isActive = idx === activeScreenIdx;
              return (
                <button
                  key={scr.screenId}
                  type="button"
                  onClick={() => {
                    setActiveScreenIdx(idx);
                    setActionToast(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-3 text-left text-xs transition-colors cursor-pointer ${
                    isActive
                      ? "border-indigo-500 bg-indigo-950/40 text-slate-50"
                      : "border-slate-800 bg-[#080D1A] text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div>
                    <p className="font-semibold">{scr.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-1">
                      {scr.purpose}
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              );
            })}
          </div>

          <div className="mt-6 border-t border-slate-800 pt-4">
            <p className="text-xs font-medium text-slate-300">MVP Launch Goal</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {product.mvpBlueprint.launchGoal}
            </p>
          </div>
        </div>

        {/* Simulated Application Screen Preview */}
        <div className="rounded-xl border border-slate-800 bg-[#0A101E] p-6 lg:col-span-8">
          {/* Simulated App Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <span className="font-display text-sm font-semibold text-slate-100">
                {proto.appName}
              </span>
              <span className="text-xs text-slate-500">/</span>
              <span className="text-xs font-medium text-indigo-300">
                {currentScreen.title}
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              Screen {activeScreenIdx + 1} of {proto.screens.length}
            </span>
          </div>

          {/* Screen Purpose */}
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            {currentScreen.purpose}
          </p>

          {/* Sample Screen Metrics */}
          {currentScreen.sampleMetrics.length > 0 && (
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {currentScreen.sampleMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg border border-slate-800 bg-[#0D1424] p-3.5"
                >
                  <p className="text-[11px] text-slate-400">{metric.label}</p>
                  <p className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Key Screen UI Elements */}
          <div className="mt-5 rounded-lg border border-slate-800 bg-[#0D1424] p-4">
            <p className="text-xs font-medium text-slate-300">
              Interactive Screen Modules
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentScreen.keyElements.map((el) => (
                <div
                  key={el}
                  className="flex items-start gap-2 rounded-md border border-slate-800/80 bg-[#080D1A] px-3 py-2.5 text-xs text-slate-300"
                >
                  <Check className="h-3.5 w-3.5 shrink-0 text-indigo-400 mt-0.5" />
                  <span>{el}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Simulated Interactive Action Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
            <div className="text-xs text-slate-400">
              {actionToast || "Click the primary screen action to step through the MVP flow."}
            </div>
            <button
              type="button"
              onClick={handleSimulatedAction}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-500 cursor-pointer"
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              <span>{currentScreen.primaryAction}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
