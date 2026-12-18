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
      <div className="rounded-2xl border border-[#D4E2C0] bg-white p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6E3] text-[#4F6F1F]">
          <Layout className="h-5 w-5" />
        </div>
        <p className="mt-3 font-display text-sm font-bold text-[#111312]">
          Prototype Preview Unavailable
        </p>
        <p className="mt-1 text-xs text-[#5A6353]">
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
      <div className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E6EEDC] pb-5 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold text-[#4F6F1F]">
              Interactive MVP Prototype Concept
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#111312]">
              {proto.appName}
            </h2>
            <p className="mt-1 text-sm text-[#4E5748]">{proto.tagline}</p>
          </div>
          <div className="font-mono text-xs font-medium text-[#4C5546] tabular-nums">
            Est. MVP Build: {product.mvpBlueprint.estimatedBuildWeeks} weeks ·{" "}
            {proto.screens.length} Core Screens
          </div>
        </div>

        {/* Interactive User Flow Stepper */}
        <div className="mt-5">
          <p className="text-xs font-semibold text-[#4C5546]">End-to-End User Flow</p>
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
                  className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#4F6F1F] bg-[#EFF6E3] text-[#111312]"
                      : "border-[#E1EAD4] bg-[#FAFDF7] text-[#353E2F] hover:border-[#BFD3A4]"
                  }`}
                >
                  <div className="font-mono text-[11px] font-semibold text-[#4F6F1F] tabular-nums">
                    Step 0{step.stepNumber}
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#111312]">{step.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#555F4E]">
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
        <div className="rounded-2xl border border-[#D4E2C0] bg-white p-5 lg:col-span-4">
          <p className="text-xs font-semibold text-[#4C5546]">MVP Screens</p>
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
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#4F6F1F] bg-[#EFF6E3] text-[#111312]"
                      : "border-[#E1EAD4] bg-[#FAFDF7] text-[#353E2F] hover:border-[#BFD3A4]"
                  }`}
                >
                  <div>
                    <p className="font-bold text-[#111312]">{scr.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#555F4E] line-clamp-1">
                      {scr.purpose}
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5A6353]" />
                </button>
              );
            })}
          </div>

          <div className="mt-6 border-t border-[#E6EEDC] pt-4">
            <p className="text-xs font-semibold text-[#2E3D1C]">MVP Launch Goal</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#525B4B]">
              {product.mvpBlueprint.launchGoal}
            </p>
          </div>
        </div>

        {/* Simulated Application Screen Preview */}
        <div className="rounded-2xl border border-[#CFE0B8] bg-white p-6 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E6EEDC] pb-4">
            <div className="flex items-center gap-3">
              <span className="font-display text-sm font-bold text-[#111312]">
                {proto.appName}
              </span>
              <span className="text-xs text-[#95A08C]">/</span>
              <span className="text-xs font-semibold text-[#4F6F1F]">
                {currentScreen.title}
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#66705F] tabular-nums">
              Screen {activeScreenIdx + 1} of {proto.screens.length}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#3F4839]">
            {currentScreen.purpose}
          </p>

          {currentScreen.sampleMetrics.length > 0 && (
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {currentScreen.sampleMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-3.5"
                >
                  <p className="text-[11px] font-medium text-[#5A6353]">{metric.label}</p>
                  <p className="mt-1 font-mono text-base font-bold text-[#111312] tabular-nums">
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 border-t border-[#E6EEDC] pt-5">
            <p className="text-xs font-semibold text-[#2E3D1C]">
              Interactive Screen Modules
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {currentScreen.keyElements.map((el) => (
                <div
                  key={el}
                  className="flex items-start gap-2 rounded-xl border border-[#E4ECDA] bg-[#FAFDF7] px-3 py-2.5 text-xs text-[#353E2F]"
                >
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#4F6F1F] mt-0.5" />
                  <span>{el}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6EEDC] pt-4">
            <div className="text-xs text-[#555F4E]">
              {actionToast || "Click the primary screen action to step through the MVP flow."}
            </div>
            <button
              type="button"
              onClick={handleSimulatedAction}
              className="btn-olive inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-all cursor-pointer"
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
