import React, { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Cpu,
  Layers,
  Megaphone,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import { AGENT_METADATA, type AgentKey, type StartupRecord } from "../types/analysis";
import type { AnalyzePayload } from "../api/client";

interface LandingAndIntakeProps {
  savedStartups: StartupRecord[];
  loadingSaved: boolean;
  geminiConfigured: boolean | null;
  submitting: boolean;
  submitError: string | null;
  onSubmitIdea: (payload: AnalyzePayload) => Promise<void>;
  onOpenStartup: (startup: StartupRecord) => void;
  onDeleteStartup: (startupId: string) => Promise<void>;
  intakeSectionRef: React.RefObject<HTMLElement | null>;
}

const EXAMPLE_IDEAS: Array<{ label: string; payload: AnalyzePayload }> = [
  {
    label: "Cold-Chain Telemetry for Independent Pharmacies",
    payload: {
      idea: "A low-cost wireless temperature and humidity monitoring SaaS for independent pharmacies and clinics that automatically logs vaccine storage compliance, predicts compressor failure before spoilage, and generates audit-ready regulatory PDFs.",
      industry: "Healthcare Logistics & IoT SaaS",
      targetLocation: "United States",
      budget: "$25,000 initial seed",
      targetCustomer: "Independent pharmacies and outpatient clinics with 1-5 locations",
    },
  },
  {
    label: "AI Contract & Margin Auditor for Construction Subcontractors",
    payload: {
      idea: "A platform for specialty trade subcontractors (electrical, HVAC, plumbing) that reviews commercial general-contractor subcontracts for hidden liability clauses, tracks change-order margin leakage in real time, and automates AIA progress billing.",
      industry: "Construction Tech B2B SaaS",
      targetLocation: "North America",
      budget: "$40,000",
      targetCustomer: "Commercial subcontractors with $2M-$25M annual revenue",
    },
  },
  {
    label: "Surplus Produce Marketplace for Urban Restaurants",
    payload: {
      idea: "A hyper-local B2B morning marketplace connecting regional farms and wholesale distributors with independent urban restaurants to clear imperfect or surplus fresh produce at dynamic discounts with same-day consolidated van routing.",
      industry: "Food Supply Chain & Marketplace",
      targetLocation: "Chicago Metro Area",
      budget: "$15,000 lean pilot",
      targetCustomer: "Independent restaurants and farm-to-table kitchens",
    },
  },
];

const AGENT_DETAILS: Record<
  AgentKey,
  {
    icon: React.ComponentType<{ className?: string }>;
    deliverables: string[];
    coordinationLink: string;
  }
> = {
  market_research: {
    icon: BarChart3,
    deliverables: [
      "TAM, SAM, and SOM sizing with transparent calculation basis",
      "Competitor positioning, strengths, weaknesses, and pricing",
      "Explicit separation of verified research vs estimates",
    ],
    coordinationLink:
      "Feeds market ceiling and competitive differentiation directly into Financial viability checks.",
  },
  customer_research: {
    icon: Users,
    deliverables: [
      "Segmented target buyers with urgency scores and personas",
      "Willingness-to-pay hypotheses and acquisition friction",
      "Non-leading customer interview scripts & validation tests",
    ],
    coordinationLink:
      "Validates whether Customer willingness-to-pay aligns with Sales pricing and Financial ARPU.",
  },
  product_operations: {
    icon: Layers,
    deliverables: [
      "Prioritized MVP feature scope and out-of-scope guardrails",
      "Technical architecture, build timeline, and team roles",
      "Interactive clickable prototype user flow and screen specs",
    ],
    coordinationLink:
      "Grounds initial development cost assumptions and operational scalability risks.",
  },
  sales_marketing: {
    icon: Megaphone,
    deliverables: [
      "Positioning, ranked GTM channels, and pricing packages",
      "Pre-launch, launch-week, and retention campaign plan",
      "Testable marketing experiments and ready promotional copy",
    ],
    coordinationLink:
      "Synchronizes channel CAC assumptions and budget allocation with the Financial model.",
  },
  financial_risk: {
    icon: ShieldAlert,
    deliverables: [
      "Startup costs, fixed/variable burn, and 12-month cashflow",
      "Deterministic CAC, LTV, payback period, and break-even math",
      "Optimistic, moderate, and pessimistic scenarios + risk matrix",
    ],
    coordinationLink:
      "Stress-tests revenue, pricing, and build scope against stated budget constraints.",
  },
};

export const LandingAndIntake: React.FC<LandingAndIntakeProps> = ({
  savedStartups,
  loadingSaved,
  geminiConfigured,
  submitting,
  submitError,
  onSubmitIdea,
  onOpenStartup,
  onDeleteStartup,
  intakeSectionRef,
}) => {
  const [selectedAgent, setSelectedAgent] = useState<AgentKey>("market_research");
  const [idea, setIdea] = useState("");
  const [industry, setIndustry] = useState("");
  const [targetLocation, setTargetLocation] = useState("");
  const [budget, setBudget] = useState("");
  const [targetCustomer, setTargetCustomer] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeAgentMeta = AGENT_METADATA.find((a) => a.key === selectedAgent)!;
  const activeAgentDetail = AGENT_DETAILS[selectedAgent];
  const ActiveIcon = activeAgentDetail.icon;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = idea.trim();
    if (trimmed.length < 15) {
      setValidationError(
        "Please describe your startup idea in at least 15 characters so the five specialist agents have enough context to analyze."
      );
      return;
    }
    setValidationError(null);
    await onSubmitIdea({
      idea: trimmed,
      industry: industry.trim() || undefined,
      targetLocation: targetLocation.trim() || undefined,
      budget: budget.trim() || undefined,
      targetCustomer: targetCustomer.trim() || undefined,
    });
  };

  const applyExample = (payload: AnalyzePayload) => {
    setIdea(payload.idea);
    setIndustry(payload.industry ?? "");
    setTargetLocation(payload.targetLocation ?? "");
    setBudget(payload.budget ?? "");
    setTargetCustomer(payload.targetCustomer ?? "");
    setValidationError(null);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      await onDeleteStartup(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main id="top" className="mx-auto max-w-[1440px] px-6 pb-20">
      {/* Hero Section */}
      <section className="grid grid-cols-1 items-stretch gap-10 border-b border-slate-800/80 py-14 lg:grid-cols-12 lg:py-20">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="text-xs font-medium tracking-wide text-indigo-400">
              Multi-Agent Startup Intelligence Platform
            </p>
            <h1
              className="mt-4 max-w-2xl font-display font-semibold tracking-tight text-slate-50"
              style={{ fontSize: "clamp(2.25rem, 4vw, 3.6rem)", lineHeight: 1.08, textWrap: "balance" }}
            >
              Evaluate any startup idea through five independent specialist analysts.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300">
              Enter your concept in plain language. NextGents dispatches five dedicated AI agents concurrently—covering market sizing, customer discovery, product operations, go-to-market strategy, and financial modeling—then runs a central Coordinator audit to resolve contradictions into one structured 21-section intelligence report.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() =>
                intakeSectionRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Analyze My Startup</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href="#architecture"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800/80 whitespace-nowrap shrink-0"
            >
              Inspect Agent Architecture
            </a>
          </div>
        </div>

        {/* Right Hero Architectural Summary Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0D1424] p-7 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <span className="font-display text-sm font-semibold text-slate-100">
                Orchestration Pipeline
              </span>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                5 Specialists + Coordinator
              </span>
            </div>

            <ol className="mt-5 space-y-4">
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-medium text-indigo-400 tabular-nums pt-0.5">
                  01
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-100">
                    Idea Structuring & Baseline Framing
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    Coordinator normalizes scope, geography, target buyer, and budget constraints.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-medium text-indigo-400 tabular-nums pt-0.5">
                  02
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-100">
                    Concurrent Five-Agent Execution
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    Market, Customer, Product, Sales & Marketing, and Financial agents generate schema-validated JSON independently.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-medium text-indigo-400 tabular-nums pt-0.5">
                  03
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-100">
                    Cross-Agent Consistency Audit
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    Detects contradictions between pricing, MVP cost, and unit economics, triggering targeted refinements when needed.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-medium text-indigo-400 tabular-nums pt-0.5">
                  04
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-100">
                    21-Section Synthesis & Interactive Charts
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    Produces transparent 0–100 validation scoring, financial visualizations, MVP preview, and PDF/CSV/JSON exports.
                  </p>
                </div>
              </li>
            </ol>
          </div>

          <div className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
            <div className="flex items-center justify-between">
              <span>Honesty & Evidence Policy</span>
              <span className="text-slate-300">No fabricated citations or mock metrics</span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Five-Agent Architecture Visualization */}
      <section id="architecture" className="border-b border-slate-800/80 py-14">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-50">
              Five-Agent & Coordinator Architecture
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Select any specialist agent below to inspect its analytical responsibilities and how the Coordinator Agent reconciles its findings.
            </p>
          </div>
          <div className="text-xs text-slate-400 font-mono">
            Concurrent execution · Schema-validated JSON · Cross-checked synthesis
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Architecture Selector Graph */}
          <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 lg:col-span-7">
            <div className="flex flex-col items-center">
              {/* Top Coordinator Node */}
              <div className="w-full max-w-md rounded-lg border border-indigo-500/40 bg-indigo-950/30 p-4 text-center">
                <div className="flex items-center justify-center gap-2 text-sm font-semibold text-indigo-200">
                  <Cpu className="h-4 w-4 text-indigo-400" />
                  <span>Central Coordinator Agent</span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Structures idea · Dispatches 5 agents · Audits contradictions · Synthesizes 21-section report
                </p>
              </div>

              {/* Connector Lines SVG */}
              <svg
                viewBox="0 0 600 44"
                className="h-10 w-full max-w-xl text-slate-700"
                aria-hidden="true"
              >
                <line x1="300" y1="0" x2="300" y2="20" stroke="currentColor" strokeWidth="1.5" />
                <line x1="60" y1="20" x2="540" y2="20" stroke="currentColor" strokeWidth="1.5" />
                <line x1="60" y1="20" x2="60" y2="44" stroke="currentColor" strokeWidth="1.5" />
                <line x1="180" y1="20" x2="180" y2="44" stroke="currentColor" strokeWidth="1.5" />
                <line x1="300" y1="20" x2="300" y2="44" stroke="currentColor" strokeWidth="1.5" />
                <line x1="420" y1="20" x2="420" y2="44" stroke="currentColor" strokeWidth="1.5" />
                <line x1="540" y1="20" x2="540" y2="44" stroke="currentColor" strokeWidth="1.5" />
              </svg>

              {/* 5 Specialist Agent Buttons */}
              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {AGENT_METADATA.map((agent, idx) => {
                  const Icon = AGENT_DETAILS[agent.key].icon;
                  const isActive = selectedAgent === agent.key;
                  return (
                    <button
                      key={agent.key}
                      type="button"
                      onClick={() => setSelectedAgent(agent.key)}
                      className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? "border-indigo-500 bg-indigo-950/40 text-slate-50"
                          : "border-slate-800 bg-[#0A101E] text-slate-300 hover:border-slate-700 hover:bg-slate-900/70"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon
                          className={`h-4 w-4 ${
                            isActive ? "text-indigo-400" : "text-slate-400"
                          }`}
                        />
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          0{idx + 1}
                        </span>
                      </div>
                      <span className="mt-2.5 text-xs font-semibold leading-snug">
                        {agent.shortName}
                      </span>
                      <span className="mt-1 text-[11px] leading-snug text-slate-400 line-clamp-2">
                        {agent.focus}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Agent Detail Panel */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0D1424] p-6 lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-950/40 text-indigo-400">
                  <ActiveIcon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-50">
                    {activeAgentMeta.name}
                  </h3>
                  <p className="text-xs text-slate-400">{activeAgentMeta.focus}</p>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-800 pt-4">
                <p className="text-xs font-medium text-slate-300">Core Analytical Outputs</p>
                <ul className="mt-2.5 space-y-2">
                  {activeAgentDetail.deliverables.map((item) => (
                    <li key={item} className="text-sm leading-relaxed text-slate-300">
                      · {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 rounded-lg border border-slate-800 bg-[#080D1A] p-3.5">
              <p className="text-xs font-medium text-indigo-300">Coordinator Synthesis Role</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {activeAgentDetail.coordinationLink}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Startup Idea Submission Form */}
      <section
        id="intake"
        ref={intakeSectionRef}
        className="border-b border-slate-800/80 py-14"
      >
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-50">
              Submit Your Startup Idea
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
              Describe what you want to build, who it helps, and how you expect it to work. Only the startup idea description is required—optional parameters help tighten financial and geographic assumptions.
            </p>

            {geminiConfigured === false && (
              <div className="mt-5 rounded-lg border border-amber-500/40 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-200">
                <p className="font-semibold">Gemini Key Not Detected</p>
                <p className="mt-1 text-amber-200/90">
                  Ensure <code className="font-mono">GEMINI_API_KEY</code> is configured in your environment secrets before submitting an analysis.
                </p>
              </div>
            )}

            <div className="mt-6">
              <p className="text-xs font-medium text-slate-300">
                Load an Example Prompt to Test
              </p>
              <div className="mt-2.5 flex flex-col gap-2">
                {EXAMPLE_IDEAS.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => applyExample(ex.payload)}
                    className="rounded-lg border border-slate-800 bg-[#0D1424] px-3.5 py-2.5 text-left text-xs font-medium text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-slate-100 cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 lg:col-span-8"
          >
            <div>
              <label
                htmlFor="startup-idea-input"
                className="block text-sm font-medium text-slate-100"
              >
                Startup Idea Description <span className="text-indigo-400">*</span>
              </label>
              <textarea
                id="startup-idea-input"
                rows={5}
                value={idea}
                onChange={(e) => {
                  setIdea(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Example: An AI-assisted preventative maintenance and parts-procurement portal for regional fleet operators with 10 to 100 commercial vans..."
                className="mt-2 w-full rounded-lg border border-slate-700 bg-[#070B14] px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                <span>Minimum 15 characters</span>
                <span className="font-mono tabular-nums">{idea.length} / 5000</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="industry-input"
                  className="block text-xs font-medium text-slate-300"
                >
                  Industry (Optional)
                </label>
                <input
                  id="industry-input"
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. FinTech, Logistics SaaS, HealthTech"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="location-input"
                  className="block text-xs font-medium text-slate-300"
                >
                  Target Location (Optional)
                </label>
                <input
                  id="location-input"
                  type="text"
                  value={targetLocation}
                  onChange={(e) => setTargetLocation(e.target.value)}
                  placeholder="e.g. United States, Germany, Global"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="budget-input"
                  className="block text-xs font-medium text-slate-300"
                >
                  Available Budget (Optional)
                </label>
                <input
                  id="budget-input"
                  type="text"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="e.g. $20,000 bootstrapped, $150k pre-seed"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="customer-input"
                  className="block text-xs font-medium text-slate-300"
                >
                  Target Customer (Optional)
                </label>
                <input
                  id="customer-input"
                  type="text"
                  value={targetCustomer}
                  onChange={(e) => setTargetCustomer(e.target.value)}
                  placeholder="e.g. SMB dental clinics, solo creators"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {(validationError || submitError) && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200"
              >
                {validationError || submitError}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
              <p className="text-xs text-slate-400">
                Runs 5 concurrent Gemini specialist agents + Coordinator audit & synthesis.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{submitting ? "Dispatching Agents..." : "Analyze My Startup"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Saved Reports History */}
      <section id="saved-analyses" className="pt-14">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-50">
              Saved Startup Analyses
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Persistent analyses stored in the backend database. Re-open any evaluation at any time.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {savedStartups.length} {savedStartups.length === 1 ? "report" : "reports"}
          </span>
        </div>

        {loadingSaved ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-36 rounded-xl border border-slate-800 bg-[#0D1424] p-5 opacity-60"
              />
            ))}
          </div>
        ) : savedStartups.length === 0 ? (
          <div className="mt-6 rounded-xl border border-slate-800 bg-[#0D1424] p-10 text-center">
            <Briefcase className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-3 text-sm font-medium text-slate-200">
              No saved startup reports yet
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Submit your first startup idea above to launch the five-agent analysis pipeline.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {savedStartups.map((item) => {
              const title =
                item.briefJson?.startupTitle ||
                (item.idea.length > 64 ? `${item.idea.slice(0, 64)}...` : item.idea);
              const statusColor =
                item.status === "completed"
                  ? "text-emerald-400"
                  : item.status === "partial"
                  ? "text-amber-400"
                  : item.status === "failed"
                  ? "text-rose-400"
                  : "text-indigo-400";

              return (
                <div
                  key={item.id}
                  onClick={() => onOpenStartup(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenStartup(item);
                    }
                  }}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0D1424] p-5 transition-colors hover:border-indigo-500/50 hover:bg-[#10182B] cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-base font-semibold text-slate-100 line-clamp-1">
                        {title}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, item.id)}
                        disabled={deletingId === item.id}
                        aria-label={`Delete ${title}`}
                        className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-800 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400 line-clamp-2">
                      {item.briefJson?.oneLineSummary || item.idea}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-400">
                      <span className={`font-medium capitalize ${statusColor}`}>
                        {item.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {typeof item.validationScore === "number" && (
                      <span className="font-mono font-medium text-slate-200 tabular-nums">
                        Score {Math.round(item.validationScore)}/100
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
