import React, { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Cpu,
  Layers,
  Lock,
  Megaphone,
  Network,
  ShieldAlert,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { AGENT_METADATA, type AgentKey, type AuthUser, type StartupRecord } from "../types/analysis";
import type { AnalyzePayload } from "../api/client";

interface LandingAndIntakeProps {
  currentUser: AuthUser | null;
  initialDraft?: AnalyzePayload | null;
  savedStartups: StartupRecord[];
  loadingSaved: boolean;
  geminiConfigured: boolean | null;
  submitting: boolean;
  submitError: string | null;
  onSubmitIdea: (payload: AnalyzePayload) => Promise<void>;
  onOpenStartup: (startup: StartupRecord) => void;
  onDeleteStartup: (startupId: string) => Promise<void>;
  onOpenAuth: (mode: "login" | "signup") => void;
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
      "Explicit separation of verified research versus estimates",
    ],
    coordinationLink:
      "Feeds market ceiling and competitive differentiation directly into financial viability checks.",
  },
  customer_research: {
    icon: Users,
    deliverables: [
      "Segmented target buyers with urgency scores and personas",
      "Willingness-to-pay hypotheses and acquisition friction",
      "Non-leading customer interview scripts and validation tests",
    ],
    coordinationLink:
      "Validates whether customer willingness-to-pay aligns with sales pricing and financial ARPU.",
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
      "Positioning, ranked go-to-market channels, and pricing tiers",
      "Pre-launch, launch-week, and retention campaign plan",
      "Testable marketing experiments and ready promotional copy",
    ],
    coordinationLink:
      "Synchronizes channel acquisition assumptions and budget allocation with the financial model.",
  },
  financial_risk: {
    icon: ShieldAlert,
    deliverables: [
      "Startup costs, fixed/variable burn, and 12-month cashflow",
      "CAC, LTV, payback period, and break-even calculations",
      "Optimistic, moderate, and pessimistic scenarios plus risk matrix",
    ],
    coordinationLink:
      "Stress-tests revenue, pricing, and build scope against stated budget constraints.",
  },
};

const PIPELINE_STEPS = [
  {
    number: "01",
    title: "Idea Structuring",
    detail:
      "The Coordinator normalizes your concept, target geography, primary customer segment, and stated budget into a shared baseline brief.",
  },
  {
    number: "02",
    title: "Concurrent Research",
    detail:
      "Five specialist agents execute in parallel, producing schema-validated JSON across market, customer, product, marketing, and finance.",
  },
  {
    number: "03",
    title: "Consistency Audit",
    detail:
      "Cross-agent checks catch discrepancies between pricing tiers, MVP build cost, and unit economics, triggering targeted refinements.",
  },
  {
    number: "04",
    title: "Report & Exports",
    detail:
      "Everything is synthesized into a 21-section report, weighted 0–100 validation score, interactive charts, and PDF/CSV/JSON downloads.",
  },
];

const PLATFORM_FEATURES = [
  {
    span: "lg:col-span-7",
    kicker: "Executive Documentation",
    title: "Consolidated 21-Section Business Report",
    description:
      "Every evaluation produces a structured, expandable report covering executive summary, problem-solution framing, TAM/SAM/SOM sizing, competitor analysis, personas, MVP architecture, revenue model, SWOT, and a step-by-step execution roadmap.",
    meta: "Expandable sections · Audit notes included · No fabricated citations",
  },
  {
    span: "lg:col-span-5",
    kicker: "Quality Assurance",
    title: "Cross-Agent Reconciliation",
    description:
      "Instead of concatenating five disconnected drafts, the Coordinator inspects every agent output for numerical or strategic gaps and runs up to two targeted refinement passes before final synthesis.",
    meta: "Zod-validated schemas · Automated audit trail",
  },
  {
    span: "lg:col-span-5",
    kicker: "Decision Support",
    title: "Transparent Validation Scoring",
    description:
      "Inspect a weighted 0–100 breakdown across seven structural dimensions—from market opportunity and customer problem strength to financial viability and execution feasibility—with plain explanations.",
    meta: "7 weighted criteria · Clear analytical disclaimer",
  },
  {
    span: "lg:col-span-7",
    kicker: "Visual Intelligence",
    title: "Eleven Interactive Charts & MVP Prototype Preview",
    description:
      "Explore nested TAM/SAM/SOM visuals, a competitor positioning scatter matrix, 12-month revenue versus expense projections, cumulative break-even cashflow curves, scenario comparisons, risk matrices, and a clickable screen-by-screen MVP concept.",
    meta: "Interactive hover tooltips · PDF, CSV, and JSON export",
  },
];

export const LandingAndIntake: React.FC<LandingAndIntakeProps> = ({
  currentUser,
  initialDraft,
  savedStartups,
  loadingSaved,
  geminiConfigured,
  submitting,
  submitError,
  onSubmitIdea,
  onOpenStartup,
  onDeleteStartup,
  onOpenAuth,
  intakeSectionRef,
}) => {
  const [selectedAgent, setSelectedAgent] = useState<AgentKey>("market_research");
  const [heroImgError, setHeroImgError] = useState(false);
  const [idea, setIdea] = useState(initialDraft?.idea ?? "");
  const [industry, setIndustry] = useState(initialDraft?.industry ?? "");
  const [targetLocation, setTargetLocation] = useState(initialDraft?.targetLocation ?? "");
  const [budget, setBudget] = useState(initialDraft?.budget ?? "");
  const [targetCustomer, setTargetCustomer] = useState(initialDraft?.targetCustomer ?? "");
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

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <main id="top">
      {/* Hero Section — faithful to the crisp olive-and-white reference layout */}
      <section className="relative overflow-hidden border-b border-[#E4ECDA] bg-hero-sheet px-6 pb-20 pt-10 sm:px-10 sm:pb-24 sm:pt-14 lg:px-14 lg:pb-24 lg:pt-16">
        {/* Ambient corner dot grids */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 -top-2 h-44 w-44 bg-dot-sage opacity-75"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 -right-2 h-52 w-52 bg-dot-sage opacity-75"
        />

        {/* Subtle geometric hairline accents matching reference composition (desktop only) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 620"
          fill="none"
          className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          preserveAspectRatio="xMidYMid slice"
        >
          <line x1="790" y1="0" x2="700" y2="115" stroke="#C7D8B0" strokeWidth="1" />
          <line x1="115" y1="490" x2="50" y2="575" stroke="#C7D8B0" strokeWidth="1" />
          <polygon points="402,520 416,544 388,544" fill="#A9C284" fillOpacity="0.55" />
          <circle cx="1164" cy="306" r="8" stroke="#C1D4A7" strokeWidth="1.2" />
        </svg>

        <div className="relative z-10 grid grid-cols-1 items-center gap-14 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy Column */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#CFE0B8] bg-[#EFF6E3] px-3.5 py-1.5 text-[11.5px] font-semibold tracking-[0.04em] text-[#2F4511]">
              <Zap className="h-3.5 w-3.5 text-[#4F6F1F]" />
              <span>AI-POWERED STARTUP PLATFORM</span>
            </div>

            <h1 className="hero-headline mt-7 font-display font-bold text-[#111312]">
              Turn Your{" "}
              <span className="text-[#4F6F1F]">Startup Idea</span>
              <br className="hidden sm:block" /> Into Reality With{" "}
              <span className="text-[#4F6F1F]">AI</span>
            </h1>

            <p className="mt-5 max-w-[495px] text-[15.5px] leading-[1.68] text-[#4C5546]">
              From your first idea to a launch-ready business, our intelligent AI
              agents help you research, plan, validate, and build your startup
              with clarity and confidence.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() =>
                  intakeSectionRef.current?.scrollIntoView({ behavior: "smooth" })
                }
                className="btn-olive inline-flex items-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection("how-it-works")}
                className="inline-flex items-center justify-center rounded-xl border border-[#C7D9AE] bg-white px-6 py-3.5 text-sm font-semibold text-[#2E460F] transition-colors hover:border-[#A4BE82] hover:bg-[#F4F8EE] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F]"
              >
                Explore How It Works
              </button>
            </div>

            <p className="mt-6 inline-flex items-center gap-2 text-[13px] font-medium text-[#4A5344]">
              <svg
                viewBox="0 0 18 18"
                fill="none"
                className="h-4 w-4 text-[#4F6F1F] shrink-0"
                aria-hidden="true"
              >
                <path
                  d="M7.5 1.5L8.9 5.9L13.3 7.3L8.9 8.7L7.5 13.1L6.1 8.7L1.7 7.3L6.1 5.9L7.5 1.5Z"
                  fill="#4F6F1F"
                  fillOpacity="0.18"
                  stroke="#4F6F1F"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M14 11.5L14.7 13.3L16.5 14L14.7 14.7L14 16.5L13.3 14.7L11.5 14L13.3 13.3L14 11.5Z"
                  fill="#4F6F1F"
                />
              </svg>
              <span>Your startup journey begins with one idea.</span>
            </p>
          </div>

          {/* Right Showcase Visual Column */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto w-full max-w-[610px] pb-4 pt-3 lg:ml-auto lg:mr-0">
              {/* Top-right floating indicator card */}
              <div className="absolute -top-2 right-4 z-20 inline-flex items-center gap-2 rounded-xl border border-[#CFE0B8] bg-white px-4 py-2.5 text-[12.5px] font-medium text-[#1D2319] shadow-float-card whitespace-nowrap sm:right-6">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4F6F1F]" />
                <span>Structured 21-Section Report</span>
              </div>

              {/* Framed 3D studio artwork */}
              <div className="rounded-[24px] border border-[#CFE0B8] bg-white p-3.5 shadow-showcase sm:p-4">
                <div className="relative aspect-[652/487] w-full overflow-hidden rounded-[16px] bg-[#F5F5F4]">
                  {!heroImgError ? (
                    <img
                      src="/assets/hero-artwork.png"
                      alt="NextGents AI intelligence hub surrounded by floating analytics charts and connected multi-agent nodes"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#F4F7EE] p-8 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#CFE0B8] bg-white text-[#4F6F1F]">
                        <Network className="h-7 w-7" />
                      </div>
                      <p className="mt-4 font-display text-base font-semibold text-[#111312]">
                        Multi-Agent Startup Intelligence
                      </p>
                      <p className="mt-1 max-w-xs text-xs text-[#555F4E]">
                        Five specialist AI analysts coordinated into one structured business report.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom-left floating agent summary card */}
              <div className="absolute -bottom-2 left-3 z-20 flex items-center gap-3.5 rounded-2xl border border-[#CFE0B8] bg-white px-4 py-3 shadow-float-card sm:left-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF6E3] text-[#4F6F1F]">
                  <Network className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-[13px] font-bold leading-tight text-[#111312]">
                    6 AI Agents Active
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#555F4E]">
                    Research · Strategy · Finance
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — 4-step editorial pipeline */}
      <section
        id="how-it-works"
        className="border-b border-[#E4ECDA] bg-white px-6 py-16 sm:px-10 lg:px-14 lg:py-20"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#4F6F1F]">How It Works</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111312] sm:text-3xl text-balance">
              From a single sentence to a cross-checked business dossier.
            </h2>
          </div>
          <p className="text-xs font-medium text-[#5A6353] font-mono tabular-nums">
            5 Specialists · 1 Coordinator · 21 Report Sections
          </p>
        </div>

        <ol className="mt-10 grid grid-cols-1 gap-8 border-t border-[#E4ECDA] pt-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
          {PIPELINE_STEPS.map((step, idx) => (
            <li
              key={step.number}
              className={`lg:px-7 ${
                idx === 0
                  ? "lg:pl-0"
                  : idx === PIPELINE_STEPS.length - 1
                  ? "lg:pr-0 lg:border-l lg:border-[#E4ECDA]"
                  : "lg:border-l lg:border-[#E4ECDA]"
              }`}
            >
              <span className="font-mono text-xs font-semibold text-[#4F6F1F] tabular-nums">
                {step.number}.
              </span>
              <h3 className="mt-2.5 font-display text-base font-bold text-[#111312]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4E5748]">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Interactive AI Agents Architecture */}
      <section
        id="agents"
        className="border-b border-[#E4ECDA] bg-[#F7FAF2] px-6 py-16 sm:px-10 lg:px-14 lg:py-20"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#4F6F1F]">Agent Architecture</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111312] sm:text-3xl text-balance">
              Five specialist analysts directed by a central Coordinator.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4E5748]">
              Select any specialist agent below to inspect its analytical scope and
              how its findings are reconciled with the rest of your evaluation.
            </p>
          </div>
          <p className="text-xs text-[#5A6353]">
            Concurrent execution · Schema-validated JSON
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* Interactive Selector Diagram */}
          <div className="flex flex-col justify-center rounded-2xl border border-[#D4E2C0] bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-col items-center">
              <div className="w-full max-w-md rounded-xl border border-[#CFE0B8] bg-[#EFF6E3] px-5 py-4 text-center">
                <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#1D2B0B]">
                  <Cpu className="h-4 w-4 text-[#4F6F1F]" />
                  <span>Central Coordinator Agent</span>
                </div>
                <p className="mt-1 text-xs text-[#435138]">
                  Structures idea · Dispatches 5 agents · Audits contradictions · Synthesizes report
                </p>
              </div>

              <svg
                viewBox="0 0 600 44"
                className="h-10 w-full max-w-xl text-[#C4D6AA]"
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

              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {AGENT_METADATA.map((agent, idx) => {
                  const Icon = AGENT_DETAILS[agent.key].icon;
                  const isActive = selectedAgent === agent.key;
                  return (
                    <button
                      key={agent.key}
                      type="button"
                      onClick={() => setSelectedAgent(agent.key)}
                      className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F] ${
                        isActive
                          ? "border-[#4F6F1F] bg-[#EFF6E3] text-[#111312]"
                          : "border-[#E1EAD4] bg-[#FAFDF7] text-[#353E2F] hover:border-[#BFD3A4] hover:bg-[#F3F8EB]"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon
                          className={`h-4 w-4 ${
                            isActive ? "text-[#3D5915]" : "text-[#637059]"
                          }`}
                        />
                        <span className="font-mono text-[11px] text-[#66725D] tabular-nums">
                          0{idx + 1}
                        </span>
                      </div>
                      <span className="mt-2.5 text-xs font-bold leading-snug text-[#111312]">
                        {agent.shortName}
                      </span>
                      <span className="mt-1 text-[11px] leading-snug text-[#555F4E] line-clamp-2">
                        {agent.focus}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Agent Detail Panel */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#D4E2C0] bg-white p-6 sm:p-8 lg:col-span-5">
            <div>
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6E3] text-[#4F6F1F] shrink-0">
                  <ActiveIcon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#111312]">
                    {activeAgentMeta.name}
                  </h3>
                  <p className="text-xs text-[#555F4E]">{activeAgentMeta.focus}</p>
                </div>
              </div>

              <div className="mt-6 border-t border-[#E6EEDC] pt-5">
                <p className="text-xs font-semibold text-[#2E4014]">
                  Core Analytical Outputs
                </p>
                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#3E4738]">
                  {activeAgentDetail.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 rounded-full bg-[#4F6F1F] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 border-t border-[#E6EEDC] pt-4">
              <p className="text-xs font-semibold text-[#4F6F1F]">
                Coordinator Synthesis Role
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5748]">
                {activeAgentDetail.coordinationLink}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Features — Asymmetric Bento Grid */}
      <section
        id="features"
        className="border-b border-[#E4ECDA] bg-white px-6 py-16 sm:px-10 lg:px-14 lg:py-20"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#4F6F1F]">Platform Capabilities</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111312] sm:text-3xl text-balance">
            Built for rigorous, transparent startup validation.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {PLATFORM_FEATURES.map((feat) => (
            <div
              key={feat.title}
              className={`flex flex-col justify-between rounded-2xl border border-[#DCE6CE] bg-[#FAFDF7] p-7 transition-colors hover:border-[#BFD3A4] ${feat.span}`}
            >
              <div>
                <p className="text-xs font-semibold text-[#4F6F1F]">{feat.kicker}</p>
                <h3 className="mt-2 font-display text-lg font-bold tracking-tight text-[#111312]">
                  {feat.title}
                </h3>
                <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#4C5546]">
                  {feat.description}
                </p>
              </div>
              <p className="mt-6 border-t border-[#E5EDDA] pt-4 text-xs text-[#5E6857]">
                {feat.meta}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Startup Idea Submission Form */}
      <section
        id="intake"
        ref={intakeSectionRef}
        className="border-b border-[#E4ECDA] bg-[#F7FAF2] px-6 py-16 sm:px-10 lg:px-14 lg:py-20"
      >
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold text-[#4F6F1F]">Start an Evaluation</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#111312] sm:text-3xl text-balance">
              Submit your startup idea
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4C5546]">
              Describe what you plan to build, who it helps, and how it works.
              Only the idea description is required—optional fields tighten
              financial and geographic assumptions.
            </p>

            {geminiConfigured === false && (
              <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
                <p className="font-semibold">Gemini API Key Not Detected</p>
                <p className="mt-1 text-amber-900/90">
                  Configure <code className="font-mono font-medium">GEMINI_API_KEY</code> in{" "}
                  <span className="font-medium">Settings &gt; Secrets</span> before
                  running a live multi-agent analysis.
                </p>
              </div>
            )}

            <div className="mt-7">
              <p className="text-xs font-semibold text-[#2E4014]">
                Try a sample startup brief
              </p>
              <div className="mt-2.5 flex flex-col gap-2">
                {EXAMPLE_IDEAS.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => applyExample(ex.payload)}
                    className="rounded-xl border border-[#D4E2C0] bg-white px-4 py-2.5 text-left text-xs font-medium text-[#2E3828] transition-colors hover:border-[#4F6F1F] hover:bg-[#EFF6E3]/60 cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#CFE0B8] bg-white p-6 sm:p-8 lg:col-span-8"
          >
            <div>
              <label
                htmlFor="startup-idea-input"
                className="block text-sm font-semibold text-[#111312]"
              >
                Startup Idea Description <span className="text-[#4F6F1F]">*</span>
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
                className="mt-2 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-4 py-3 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-[#606A59]">
                <span>Minimum 15 characters</span>
                <span className="font-mono tabular-nums">{idea.length} / 5000</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="industry-input"
                  className="block text-xs font-semibold text-[#2E3828]"
                >
                  Industry (Optional)
                </label>
                <input
                  id="industry-input"
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. FinTech, Logistics SaaS, HealthTech"
                  className="mt-1.5 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2.5 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                />
              </div>
              <div>
                <label
                  htmlFor="location-input"
                  className="block text-xs font-semibold text-[#2E3828]"
                >
                  Target Location (Optional)
                </label>
                <input
                  id="location-input"
                  type="text"
                  value={targetLocation}
                  onChange={(e) => setTargetLocation(e.target.value)}
                  placeholder="e.g. United States, Germany, Global"
                  className="mt-1.5 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2.5 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                />
              </div>
              <div>
                <label
                  htmlFor="budget-input"
                  className="block text-xs font-semibold text-[#2E3828]"
                >
                  Available Budget (Optional)
                </label>
                <input
                  id="budget-input"
                  type="text"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="e.g. $20,000 bootstrapped, $150k pre-seed"
                  className="mt-1.5 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2.5 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                />
              </div>
              <div>
                <label
                  htmlFor="customer-input"
                  className="block text-xs font-semibold text-[#2E3828]"
                >
                  Target Customer (Optional)
                </label>
                <input
                  id="customer-input"
                  type="text"
                  value={targetCustomer}
                  onChange={(e) => setTargetCustomer(e.target.value)}
                  placeholder="e.g. SMB dental clinics, solo creators"
                  className="mt-1.5 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2.5 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                />
              </div>
            </div>

            {(validationError || submitError) && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
              >
                {validationError || submitError}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6EEDC] pt-5">
              <p className="text-xs text-[#5A6353]">
                {currentUser
                  ? "Runs 5 concurrent specialist agents plus Coordinator audit and synthesis."
                  : "Sign in or create an account to launch and save your 5-agent analysis."}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="btn-olive inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white transition-all disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F]"
              >
                <span>{submitting ? "Dispatching Agents..." : "Analyze My Startup"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Saved Reports History */}
      <section
        id="saved-analyses"
        className="bg-white px-6 py-16 sm:px-10 lg:px-14 lg:py-20"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#4F6F1F]">Evaluation Library</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#111312] sm:text-3xl">
              Saved Startup Analyses
            </h2>
            <p className="mt-1.5 text-sm text-[#4E5748]">
              Re-open any completed or in-progress startup evaluation from the workspace database.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-[#5A6353] tabular-nums">
            {currentUser
              ? `${savedStartups.length} ${savedStartups.length === 1 ? "report" : "reports"}`
              : "Sign in required"}
          </span>
        </div>

        {!currentUser ? (
          <div className="mt-8 rounded-2xl border border-[#DCE6CE] bg-[#FAFDF7] p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6E3] text-[#4F6F1F]">
              <Lock className="h-5 w-5" />
            </div>
            <p className="mt-4 font-display text-base font-semibold text-[#111312]">
              Sign in to access your saved reports
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5A6353]">
              Your startup analyses are private to your account. Log in or create a free workspace to view and manage completed evaluations.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="inline-flex items-center justify-center rounded-xl border border-[#C7D9AE] bg-white px-4 py-2 text-xs font-semibold text-[#2E460F] transition-colors hover:bg-[#F3F8EB] cursor-pointer"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("signup")}
                className="btn-olive inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <span>Create Account</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : loadingSaved ? (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-36 rounded-2xl border border-[#E4ECDA] bg-[#F7FAF2] p-5"
              />
            ))}
          </div>
        ) : savedStartups.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#DCE6CE] bg-[#FAFDF7] p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6E3] text-[#4F6F1F]">
              <Briefcase className="h-5 w-5" />
            </div>
            <p className="mt-4 font-display text-base font-semibold text-[#111312]">
              No saved startup reports yet
            </p>
            <p className="mt-1 text-xs text-[#5A6353]">
              Submit your first startup idea above to launch the multi-agent analysis pipeline.
            </p>
            <button
              type="button"
              onClick={() =>
                intakeSectionRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#C7D9AE] bg-white px-4 py-2 text-xs font-semibold text-[#2E460F] transition-colors hover:bg-[#F3F8EB] cursor-pointer"
            >
              <span>Create First Analysis</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {savedStartups.map((item) => {
              const title =
                item.briefJson?.startupTitle ||
                (item.idea.length > 64 ? `${item.idea.slice(0, 64)}...` : item.idea);
              const statusColor =
                item.status === "completed"
                  ? "text-[#3B5914]"
                  : item.status === "partial"
                  ? "text-amber-700"
                  : item.status === "failed"
                  ? "text-rose-700"
                  : "text-[#4F6F1F]";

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
                  className="flex flex-col justify-between rounded-2xl border border-[#DCE6CE] bg-[#FAFDF7] p-5 transition-colors hover:border-[#4F6F1F] hover:bg-white cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-base font-bold text-[#111312] line-clamp-1">
                        {title}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, item.id)}
                        disabled={deletingId === item.id}
                        aria-label={`Delete ${title}`}
                        className="rounded-lg p-1.5 text-[#6E7866] transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#4E5748] line-clamp-2">
                      {item.briefJson?.oneLineSummary || item.idea}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E6EEDC] pt-3 text-xs">
                    <div className="flex items-center gap-2 text-[#5A6353]">
                      <span className={`font-semibold capitalize ${statusColor}`}>
                        {item.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {typeof item.validationScore === "number" && (
                      <span className="font-mono font-semibold text-[#111312] tabular-nums">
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
