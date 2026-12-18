import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Check,
  ChevronDown,
  FileText,
  Layers,
  Loader2,
  Megaphone,
  Mic,
  Network,
  Paperclip,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Users,
  X,
} from "lucide-react";
import type { AnalyzePayload } from "../api/client";
import type { AgentMode } from "../types/analysis";

interface AgentModeOption {
  value: AgentMode;
  pillLabel: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const AGENT_MODE_OPTIONS: AgentModeOption[] = [
  {
    value: "coordinator",
    pillLabel: "5-Agent Coordinator",
    label: "Final Coordinator Agent",
    description: "All 5 agents · Full report without duplicates",
    icon: Network,
    badge: "NEW",
  },
  {
    value: "market_research",
    pillLabel: "Market Research",
    label: "Market Research Agent",
    description: "TAM/SAM/SOM, market trends & competitors",
    icon: BarChart3,
  },
  {
    value: "customer_research",
    pillLabel: "Customer Research",
    label: "Customer Research Agent",
    description: "Segments, personas, WTP & interviews",
    icon: Users,
  },
  {
    value: "product_operations",
    pillLabel: "Product & Ops",
    label: "Product & Operations Agent",
    description: "MVP scope, tech stack, ops & prototype",
    icon: Layers,
  },
  {
    value: "sales_marketing",
    pillLabel: "Sales & Marketing",
    label: "Sales & Marketing Agent",
    description: "Positioning, channels, pricing & launch",
    icon: Megaphone,
  },
  {
    value: "financial_risk",
    pillLabel: "Financial & Risk",
    label: "Financial & Risk Agent",
    description: "Unit economics, cashflow & risk matrix",
    icon: ShieldAlert,
  },
];

interface IdeaIntakePageProps {
  geminiConfigured: boolean | null;
  submitting: boolean;
  submitError: string | null;
  onSubmitIdea: (payload: AnalyzePayload) => Promise<void>;
  onBackHome: () => void;
}

interface AttachedFile {
  name: string;
  content: string | null;
}

interface SpeechRecognitionResultLike {
  readonly 0?: { readonly transcript?: string };
}

interface SpeechRecognitionEventLike {
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const MAX_IDEA_LENGTH = 5000;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const TEXT_FILE_PATTERN = /\.(txt|md|markdown|csv|json)$/i;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export const IdeaIntakePage: React.FC<IdeaIntakePageProps> = ({
  geminiConfigured,
  submitting,
  submitError,
  onSubmitIdea,
  onBackHome,
}) => {
  const [idea, setIdea] = useState("");
  const [industry, setIndustry] = useState("");
  const [targetLocation, setTargetLocation] = useState("");
  const [budget, setBudget] = useState("");
  const [targetCustomer, setTargetCustomer] = useState("");
  const [showContext, setShowContext] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<AgentMode>("coordinator");
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);
  const [attachedFile, setAttachedFile] = useState<AttachedFile | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [helperNotice, setHelperNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const agentMenuRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const activeAgentOption =
    AGENT_MODE_OPTIONS.find((opt) => opt.value === selectedAgent) ?? AGENT_MODE_OPTIONS[0];
  const ActiveAgentIcon = activeAgentOption.icon;

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!agentMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (agentMenuRef.current && !agentMenuRef.current.contains(event.target as Node)) {
        setAgentMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAgentMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [agentMenuOpen]);

  const activeContextCount = [industry, targetLocation, budget, targetCustomer].filter(
    (value) => value.trim().length > 0
  ).length;

  const submitForm = async () => {
    if (submitting) return;
    const trimmed = idea.trim();
    let combinedIdea = trimmed;

    if (attachedFile?.content) {
      const attachmentBlock = `[Attached brief: ${attachedFile.name}]\n${attachedFile.content}`;
      combinedIdea = trimmed
        ? `${trimmed}\n\n${attachmentBlock}`.slice(0, MAX_IDEA_LENGTH)
        : attachmentBlock.slice(0, MAX_IDEA_LENGTH);
    }

    if (combinedIdea.length < 15) {
      setValidationError(
        selectedAgent === "coordinator"
          ? "Please describe your startup idea in at least 15 characters so the five specialist agents have enough context to analyze."
          : `Please describe your startup idea in at least 15 characters so the ${activeAgentOption.label} has enough context to analyze.`
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setValidationError(null);
    await onSubmitIdea({
      idea: combinedIdea,
      industry: industry.trim() || undefined,
      targetLocation: targetLocation.trim() || undefined,
      budget: budget.trim() || undefined,
      targetCustomer: targetCustomer.trim() || undefined,
      selectedAgent,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitForm();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitForm();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setValidationError("Please attach a file smaller than 2 MB.");
      return;
    }

    setValidationError(null);

    const isReadableText =
      file.type.startsWith("text/") ||
      file.type === "application/json" ||
      TEXT_FILE_PATTERN.test(file.name);

    if (isReadableText) {
      try {
        const text = (await file.text()).trim();
        setAttachedFile({ name: file.name, content: text.slice(0, MAX_IDEA_LENGTH) });
        setHelperNotice(null);
      } catch {
        setValidationError("Could not read the selected file. Please try another file.");
      }
    } else {
      setAttachedFile({ name: file.name, content: null });
      setHelperNotice(
        "Document text is not extracted automatically—add a short summary of your idea in the box above."
      );
    }
  };

  const clearAttachment = () => {
    setAttachedFile(null);
    setHelperNotice(null);
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionCtor();
    if (!RecognitionCtor) {
      setHelperNotice("Voice input is not supported in this browser.");
      return;
    }

    setHelperNotice(null);
    setValidationError(null);

    const recognition = new RecognitionCtor();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (!transcript) return;
      setIdea((prev) => {
        const next = prev.trim() ? `${prev.trimEnd()} ${transcript}` : transcript;
        return next.slice(0, MAX_IDEA_LENGTH);
      });
    };

    recognition.onerror = () => {
      setIsListening(false);
      setHelperNotice("Voice dictation stopped or microphone permission was denied.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setHelperNotice("Unable to start voice input right now.");
    }
  };

  const clearOptionalContext = () => {
    setIndustry("");
    setTargetLocation("");
    setBudget("");
    setTargetCustomer("");
  };

  return (
    <main
      id="intake"
      className="flex min-h-[calc(100vh-13rem)] flex-col bg-[#F7FAF2] px-4 py-8 sm:px-10 sm:py-10 lg:px-14"
    >
      <div>
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4C5546] transition-colors hover:text-[#111312] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to home</span>
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-[960px] flex-1 flex-col items-center justify-center py-10 sm:py-14">
        <h1 className="sr-only">Submit your startup idea</h1>

        {geminiConfigured === false && (
          <div className="mb-5 w-full rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
            <span className="font-semibold">Gemini API Key Not Detected.</span> Configure{" "}
            <code className="font-mono font-medium">GEMINI_API_KEY</code> in{" "}
            <span className="font-medium">Settings &gt; Secrets</span> before running a live
            multi-agent analysis.
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="w-full rounded-[26px] border border-[#CFE0B8] bg-white px-4 pb-4 pt-4 shadow-[0_6px_24px_rgba(46,70,15,0.05)] transition-colors focus-within:border-[#4F6F1F]/70 sm:px-7 sm:pb-5 sm:pt-6"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.markdown,.csv,.json,.doc,.docx"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
            aria-label="Upload startup brief file"
          />

          {attachedFile && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#D4DFC4] bg-[#F0F4E8] py-1.5 pl-2 pr-3 text-sm font-medium text-[#111312]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#3B5914]">
                  <FileText className="h-4 w-4" />
                </span>
                <span className="truncate">{attachedFile.name}</span>
                <button
                  type="button"
                  onClick={clearAttachment}
                  aria-label={`Remove ${attachedFile.name}`}
                  className="ml-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#353D2F] transition-colors hover:bg-[#DCE6CC] hover:text-[#111312] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <label htmlFor="startup-idea-input" className="sr-only">
            Describe your startup idea
          </label>
          <textarea
            id="startup-idea-input"
            rows={3}
            maxLength={MAX_IDEA_LENGTH}
            value={idea}
            onChange={(e) => {
              setIdea(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask a follow-up question or describe your next startup idea..."
            className="min-h-[84px] max-h-[260px] w-full resize-none border-0 bg-transparent text-base leading-relaxed text-[#111312] placeholder-[#434B3D] focus:outline-none sm:text-[18px] [field-sizing:content]"
          />

          {showContext && (
            <div className="mt-4 border-t border-[#E6EEDC] pt-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#2E4014]">
                  Optional Context
                </span>
                {activeContextCount > 0 && (
                  <button
                    type="button"
                    onClick={clearOptionalContext}
                    className="text-xs font-medium text-[#4F6F1F] transition-colors hover:underline cursor-pointer"
                  >
                    Clear fields
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="industry-input"
                    className="block text-xs font-semibold text-[#2E3828]"
                  >
                    Industry
                  </label>
                  <input
                    id="industry-input"
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g. FinTech, Logistics SaaS, HealthTech"
                    className="mt-1 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="location-input"
                    className="block text-xs font-semibold text-[#2E3828]"
                  >
                    Target Location
                  </label>
                  <input
                    id="location-input"
                    type="text"
                    value={targetLocation}
                    onChange={(e) => setTargetLocation(e.target.value)}
                    placeholder="e.g. United States, Germany, Global"
                    className="mt-1 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="budget-input"
                    className="block text-xs font-semibold text-[#2E3828]"
                  >
                    Available Budget
                  </label>
                  <input
                    id="budget-input"
                    type="text"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="e.g. $20,000 bootstrapped, $150k pre-seed"
                    className="mt-1 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="customer-input"
                    className="block text-xs font-semibold text-[#2E3828]"
                  >
                    Target Customer
                  </label>
                  <input
                    id="customer-input"
                    type="text"
                    value={targetCustomer}
                    onChange={(e) => setTargetCustomer(e.target.value)}
                    placeholder="e.g. SMB dental clinics, solo creators"
                    className="mt-1 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-2 sm:justify-start sm:gap-3">
              <div className="flex items-center gap-1.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach startup brief"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#2D3528] transition-colors hover:bg-[#F0F4E8] hover:text-[#111312] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F]"
                >
                  <Paperclip className="h-[19px] w-[19px]" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowContext((prev) => !prev)}
                  aria-expanded={showContext}
                  className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F] ${
                    showContext || activeContextCount > 0
                      ? "bg-[#EFF5E4] text-[#283E0B]"
                      : "text-[#2D3528] hover:bg-[#F0F4E8] hover:text-[#111312]"
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4 shrink-0" />
                  <span>Optional Context</span>
                  {activeContextCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#3B5914] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                      {activeContextCount}
                    </span>
                  )}
                </button>
              </div>

              <span className="font-mono text-xs text-[#4C5546] tabular-nums whitespace-nowrap sm:hidden">
                {idea.length} / {MAX_IDEA_LENGTH}
              </span>
            </div>

            <div className="relative flex items-center justify-between gap-2 sm:ml-auto sm:justify-end sm:gap-3">
              <span className="hidden font-mono text-xs text-[#4C5546] tabular-nums whitespace-nowrap sm:inline">
                {idea.length} / {MAX_IDEA_LENGTH}
              </span>

              <div ref={agentMenuRef} className="min-w-0 sm:relative">
                <button
                  type="button"
                  onClick={() => setAgentMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={agentMenuOpen}
                  aria-label="Select AI agent mode"
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#D4DFC4] bg-[#EEF3E5] px-2 py-1.5 text-[11px] font-medium text-[#111312] transition-colors hover:border-[#B9CCA0] hover:bg-[#E5EDD8] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-[13.5px]"
                >
                  <ActiveAgentIcon className="h-3.5 w-3.5 shrink-0 text-[#3B5914] sm:h-4 sm:w-4" />
                  <span className="truncate">{activeAgentOption.pillLabel}</span>
                  {activeAgentOption.badge && (
                    <span className="rounded-md bg-[#D5E6B5] px-1 py-0.5 text-[9.5px] font-semibold tracking-wide text-[#24380A] sm:px-1.5 sm:text-[11px]">
                      {activeAgentOption.badge}
                    </span>
                  )}
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#3B5914] transition-transform ${
                      agentMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {agentMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Choose agent to run"
                    className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[min(26rem,65vh)] overflow-y-auto rounded-2xl border border-[#CFE0B8] bg-white p-1.5 shadow-[0_14px_36px_rgba(32,50,10,0.14)] sm:left-auto sm:right-0 sm:w-80"
                  >
                    <p className="px-3 py-1 text-[11px] font-semibold text-[#5A6353]">
                      Choose Agent
                    </p>
                    {AGENT_MODE_OPTIONS.map((option, idx) => {
                      const OptionIcon = option.icon;
                      const isSelected = option.value === selectedAgent;
                      return (
                        <React.Fragment key={option.value}>
                          {idx === 1 && (
                            <div className="my-1 border-t border-[#E6EEDC]" role="separator" />
                          )}
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setSelectedAgent(option.value);
                              setAgentMenuOpen(false);
                            }}
                            className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer sm:gap-3 sm:px-3 ${
                              isSelected
                                ? "bg-[#EFF6E3] text-[#111312]"
                                : "text-[#2E3828] hover:bg-[#F6FAF0]"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                isSelected
                                  ? "bg-[#3B5914] text-white"
                                  : "bg-[#F0F4E8] text-[#3B5914]"
                              }`}
                            >
                              <OptionIcon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#111312]">
                                <span className="truncate">{option.label}</span>
                                {option.badge && (
                                  <span className="rounded bg-[#D5E6B5] px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wide text-[#24380A]">
                                    {option.badge}
                                  </span>
                                )}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-snug text-[#5A6353]">
                                {option.description}
                              </span>
                            </span>
                            {isSelected && (
                              <Check className="mt-1 h-4 w-4 shrink-0 text-[#3B5914]" />
                            )}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  aria-label={isListening ? "Stop voice input" : "Start voice input"}
                  aria-pressed={isListening}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F] ${
                    isListening
                      ? "bg-rose-100 text-rose-700 hover:bg-rose-200"
                      : "text-[#2D3528] hover:bg-[#F0F4E8] hover:text-[#111312]"
                  }`}
                >
                  {isListening ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Mic className="h-[19px] w-[19px]" />
                  )}
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  aria-label={submitting ? "Dispatching agents" : "Analyze startup idea"}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#334F0B] text-white shadow-[0_4px_12px_rgba(46,70,15,0.28)] transition-all hover:bg-[#273E08] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F] sm:h-11 sm:w-11"
                >
                  {submitting ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>

        <p className="mt-3.5 text-center text-xs text-[#353D2F] sm:text-[13px]">
          {selectedAgent === "coordinator"
            ? "Runs 5 concurrent specialist agents plus Coordinator audit and synthesis."
            : `Runs only the ${activeAgentOption.label} and generates a focused report for that view.`}
        </p>

        {(validationError || submitError) && (
          <div
            role="alert"
            className="mt-4 w-full rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            {validationError || submitError}
          </div>
        )}

        {helperNotice && !validationError && !submitError && (
          <p className="mt-3 text-center text-xs text-[#4C5546]">{helperNotice}</p>
        )}
      </div>
    </main>
  );
};
