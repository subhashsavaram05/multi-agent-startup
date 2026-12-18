import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  fetchStartupVersionSnapshot,
  previewRefinement,
  submitRefinement,
} from "../api/client";
import {
  AGENT_METADATA,
  type AgentKey,
  type RefinementPreviewResponse,
  type RefinePayload,
  type StartupDetailsResponse,
  type StartupVersionSnapshot,
} from "../types/analysis";

interface RefinementWorkspaceProps {
  details: StartupDetailsResponse;
  onRefinementStarted: () => void;
}

interface FormState {
  idea: string;
  targetCustomer: string;
  pricing: string;
  businessModel: string;
  productsAndServices: string;
  industry: string;
  targetLocation: string;
  budget: string;
  changeNotes: string;
}

function buildInitialForm(details: StartupDetailsResponse): FormState {
  const s = details.startup;
  return {
    idea: s.idea ?? "",
    targetCustomer: s.targetCustomer ?? "",
    pricing: s.pricing ?? "",
    businessModel: s.businessModel ?? "",
    productsAndServices: s.productsAndServices ?? "",
    industry: s.industry ?? "",
    targetLocation: s.targetLocation ?? "",
    budget: s.budget ?? "",
    changeNotes: "",
  };
}

function agentShortName(key: AgentKey): string {
  return AGENT_METADATA.find((m) => m.key === key)?.shortName ?? key;
}

function agentFullName(key: AgentKey): string {
  return AGENT_METADATA.find((m) => m.key === key)?.name ?? key;
}

export const RefinementWorkspace: React.FC<RefinementWorkspaceProps> = ({
  details,
  onRefinementStarted,
}) => {
  const { startup } = details;
  const versions = details.versions ?? [];
  const isSingleAgent = startup.selectedAgent !== "coordinator";
  const candidateAgents = useMemo(
    () =>
      isSingleAgent
        ? AGENT_METADATA.filter((m) => m.key === startup.selectedAgent)
        : AGENT_METADATA,
    [isSingleAgent, startup.selectedAgent]
  );

  const [form, setForm] = useState<FormState>(() => buildInitialForm(details));
  const [preview, setPreview] = useState<RefinementPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [manualSelection, setManualSelection] = useState<AgentKey[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [snapshotLoading, setSnapshotLoading] = useState<number | null>(null);
  const [activeSnapshot, setActiveSnapshot] = useState<StartupVersionSnapshot | null>(null);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  useEffect(() => {
    setForm(buildInitialForm(details));
    setManualSelection(null);
    setSubmitError(null);
  }, [startup.id, startup.currentVersion, details]);

  const isDirty = useMemo(() => {
    const base = buildInitialForm(details);
    return (
      form.idea.trim() !== base.idea.trim() ||
      form.targetCustomer.trim() !== base.targetCustomer.trim() ||
      form.pricing.trim() !== base.pricing.trim() ||
      form.businessModel.trim() !== base.businessModel.trim() ||
      form.productsAndServices.trim() !== base.productsAndServices.trim() ||
      form.industry.trim() !== base.industry.trim() ||
      form.targetLocation.trim() !== base.targetLocation.trim() ||
      form.budget.trim() !== base.budget.trim() ||
      form.changeNotes.trim().length > 0
    );
  }, [form, details]);

  const buildPayload = (includeManualAgents: boolean): RefinePayload => {
    const payload: RefinePayload = {
      idea: form.idea.trim(),
      targetCustomer: form.targetCustomer.trim(),
      pricing: form.pricing.trim(),
      businessModel: form.businessModel.trim(),
      productsAndServices: form.productsAndServices.trim(),
      industry: form.industry.trim(),
      targetLocation: form.targetLocation.trim(),
      budget: form.budget.trim(),
      changeNotes: form.changeNotes.trim(),
    };
    if (includeManualAgents && manualSelection !== null) {
      payload.regenerateAgents = manualSelection;
    }
    return payload;
  };

  // Debounced deterministic impact preview (zero LLM cost)
  useEffect(() => {
    if (!isDirty) {
      setPreview(null);
      setPreviewError(null);
      setPreviewLoading(false);
      setManualSelection(null);
      return;
    }
    if (form.idea.trim().length < 15) {
      setPreviewError("Startup idea description must be at least 15 characters.");
      setPreview(null);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);

    const handle = setTimeout(async () => {
      try {
        const res = await previewRefinement(startup.id, {
          idea: form.idea.trim(),
          targetCustomer: form.targetCustomer.trim(),
          pricing: form.pricing.trim(),
          businessModel: form.businessModel.trim(),
          productsAndServices: form.productsAndServices.trim(),
          industry: form.industry.trim(),
          targetLocation: form.targetLocation.trim(),
          budget: form.budget.trim(),
          changeNotes: form.changeNotes.trim(),
        });
        if (cancelled) return;
        setPreview(res);
      } catch (err) {
        if (cancelled) return;
        setPreviewError(err instanceof Error ? err.message : "Could not preview refinement impact.");
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [form, isDirty, startup.id]);

  const effectiveAffected: AgentKey[] =
    manualSelection !== null ? manualSelection : preview?.affectedAgents ?? [];

  const effectivePreserved: AgentKey[] = candidateAgents
    .map((m) => m.key)
    .filter((k) => !effectiveAffected.includes(k));

  const toggleAgent = (key: AgentKey) => {
    const current = new Set(effectiveAffected);
    if (current.has(key)) current.delete(key);
    else current.add(key);
    setManualSelection(Array.from(current));
  };

  const handleReset = () => {
    setForm(buildInitialForm(details));
    setManualSelection(null);
    setPreview(null);
    setPreviewError(null);
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!isDirty) {
      setSubmitError("Modify at least one field or enter refinement notes before applying.");
      return;
    }
    if (form.idea.trim().length < 15) {
      setSubmitError("Startup idea description must be at least 15 characters.");
      return;
    }
    if (effectiveAffected.length === 0) {
      setSubmitError("Select at least one agent to regenerate.");
      return;
    }

    setSubmitting(true);
    try {
      await submitRefinement(startup.id, buildPayload(true));
      onRefinementStarted();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to start refinement.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleInspectSnapshot = async (versionNumber: number) => {
    setSnapshotLoading(versionNumber);
    setSnapshotError(null);
    try {
      const snap = await fetchStartupVersionSnapshot(startup.id, versionNumber);
      setActiveSnapshot(snap);
    } catch (err) {
      setSnapshotError(
        err instanceof Error ? err.message : "Could not load version snapshot."
      );
    } finally {
      setSnapshotLoading(null);
    }
  };

  const sortedVersions = useMemo(
    () => [...versions].sort((a, b) => b.versionNumber - a.versionNumber),
    [versions]
  );

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-[#CFE0B8] bg-[#FAFDF7] px-3.5 py-2 text-xs text-[#111312] placeholder-[#7C8674] focus:border-[#4F6F1F] focus:bg-white focus:outline-none";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4E2C0] bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#111312]">
            Iterative Refinement &amp; Version History
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6353]">
            Current version:{" "}
            <span className="font-mono font-semibold text-[#111312]">
              v{startup.currentVersion ?? 1}
            </span>{" "}
            · Only affected specialist agents regenerate; unaffected reports stay preserved
          </p>
        </div>
        {isDirty && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D9AE] bg-white px-3.5 py-2 text-xs font-semibold text-[#2E460F] hover:bg-[#F3F8EB] whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Changes</span>
          </button>
        )}
      </div>

      {/* Main Split: Form + Live Impact Preview */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Editable Startup Brief Fields */}
        <div className="space-y-4 rounded-2xl border border-[#D4E2C0] bg-white p-6 xl:col-span-7">
          <h3 className="font-display text-sm font-bold text-[#111312]">
            Modify Startup Parameters
          </h3>

          <div>
            <label htmlFor="refine-idea" className="block text-xs font-semibold text-[#2B3425]">
              Startup Idea Description
            </label>
            <textarea
              id="refine-idea"
              rows={4}
              value={form.idea}
              onChange={(e) => setForm((f) => ({ ...f, idea: e.target.value }))}
              className={inputClass}
              placeholder="Describe your updated startup idea..."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="refine-customer"
                className="block text-xs font-semibold text-[#2B3425]"
              >
                Target Customers
              </label>
              <input
                id="refine-customer"
                type="text"
                value={form.targetCustomer}
                onChange={(e) => setForm((f) => ({ ...f, targetCustomer: e.target.value }))}
                className={inputClass}
                placeholder="e.g., Independent dental clinics"
              />
            </div>

            <div>
              <label
                htmlFor="refine-pricing"
                className="block text-xs font-semibold text-[#2B3425]"
              >
                Pricing
              </label>
              <input
                id="refine-pricing"
                type="text"
                value={form.pricing}
                onChange={(e) => setForm((f) => ({ ...f, pricing: e.target.value }))}
                className={inputClass}
                placeholder="e.g., $99/mo starter, $299/mo pro"
              />
            </div>

            <div>
              <label
                htmlFor="refine-model"
                className="block text-xs font-semibold text-[#2B3425]"
              >
                Business Model
              </label>
              <input
                id="refine-model"
                type="text"
                value={form.businessModel}
                onChange={(e) => setForm((f) => ({ ...f, businessModel: e.target.value }))}
                className={inputClass}
                placeholder="e.g., B2B SaaS subscription + setup fee"
              />
            </div>

            <div>
              <label
                htmlFor="refine-budget"
                className="block text-xs font-semibold text-[#2B3425]"
              >
                Available Budget
              </label>
              <input
                id="refine-budget"
                type="text"
                value={form.budget}
                onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                className={inputClass}
                placeholder="e.g., $50,000 bootstrapped"
              />
            </div>

            <div>
              <label
                htmlFor="refine-industry"
                className="block text-xs font-semibold text-[#2B3425]"
              >
                Industry
              </label>
              <input
                id="refine-industry"
                type="text"
                value={form.industry}
                onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
                className={inputClass}
                placeholder="e.g., Healthcare SaaS"
              />
            </div>

            <div>
              <label
                htmlFor="refine-location"
                className="block text-xs font-semibold text-[#2B3425]"
              >
                Target Location
              </label>
              <input
                id="refine-location"
                type="text"
                value={form.targetLocation}
                onChange={(e) => setForm((f) => ({ ...f, targetLocation: e.target.value }))}
                className={inputClass}
                placeholder="e.g., United States, EU"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="refine-products"
              className="block text-xs font-semibold text-[#2B3425]"
            >
              Products &amp; Services
            </label>
            <textarea
              id="refine-products"
              rows={2}
              value={form.productsAndServices}
              onChange={(e) => setForm((f) => ({ ...f, productsAndServices: e.target.value }))}
              className={inputClass}
              placeholder="Core features, add-ons, or service tiers..."
            />
          </div>

          <div>
            <label htmlFor="refine-notes" className="block text-xs font-semibold text-[#2B3425]">
              Refinement Notes (Optional)
            </label>
            <textarea
              id="refine-notes"
              rows={2}
              value={form.changeNotes}
              onChange={(e) => setForm((f) => ({ ...f, changeNotes: e.target.value }))}
              className={inputClass}
              placeholder="e.g., Focus on annual enterprise pricing and add a competitor gap update"
            />
          </div>

          {submitError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EEDC] pt-4">
            <p className="text-[11px] text-[#5A6353]">
              Saves v{(startup.currentVersion ?? 1)} snapshot before generating v
              {(startup.currentVersion ?? 1) + 1}.
            </p>
            <button
              type="submit"
              disabled={submitting || !isDirty || effectiveAffected.length === 0}
              className="btn-olive inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white transition-all disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Starting Refinement...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Apply Refinement &amp; Regenerate</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Impact Preview */}
        <aside className="space-y-4 rounded-2xl border border-[#D4E2C0] bg-white p-6 xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#111312]">
              Selective Regeneration Preview
            </h3>
            {previewLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F6F1F]" />}
          </div>

          {!isDirty ? (
            <div className="rounded-xl bg-[#FAFDF7] p-4 text-xs leading-relaxed text-[#5A6353]">
              Edit any field on the left (such as pricing, target customers, business model, or
              products) to preview exactly which agents will regenerate and which reports will be
              preserved unchanged.
            </div>
          ) : previewError ? (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
              {previewError}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Changed Fields */}
              <div>
                <p className="text-xs font-semibold text-[#111312]">
                  Changed Fields ({preview?.changedFields.length ?? 0})
                </p>
                {preview && preview.changedFields.length > 0 ? (
                  <div className="mt-2 divide-y divide-[#E8EFE0] rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] px-3.5 text-xs">
                    {preview.changedFields.map((diff) => (
                      <div key={diff.field} className="py-2.5">
                        <p className="font-semibold text-[#2E460F]">{diff.label}</p>
                        <p className="mt-0.5 break-words text-[11px] text-[#606A59]">
                          <span className="line-through">{diff.previous || "Empty"}</span>
                          <ArrowRight className="mx-1.5 inline h-3 w-3 text-[#4F6F1F]" />
                          <span className="font-medium text-[#111312]">
                            {diff.next || "Empty"}
                          </span>
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] text-[#5A6353]">
                    Using refinement notes without changing structured fields.
                  </p>
                )}
              </div>

              {/* Agents to Regenerate (editable checkboxes) */}
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-[#111312]">
                    Agents to Regenerate ({effectiveAffected.length})
                  </p>
                  {manualSelection !== null && (
                    <button
                      type="button"
                      onClick={() => setManualSelection(null)}
                      className="text-[11px] font-medium text-[#4F6F1F] underline cursor-pointer"
                    >
                      Use recommended
                    </button>
                  )}
                </div>

                <div className="mt-2 divide-y divide-[#E8EFE0] rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] px-3.5 text-xs">
                  {candidateAgents.map((meta) => {
                    const checked = effectiveAffected.includes(meta.key);
                    const reasons = preview?.reasons[meta.key] ?? [];
                    return (
                      <label
                        key={meta.key}
                        className="flex cursor-pointer items-start gap-2.5 py-2.5"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAgent(meta.key)}
                          className="mt-0.5 h-3.5 w-3.5 accent-[#4F6F1F]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-1">
                            <span className="font-semibold text-[#111312]">{meta.name}</span>
                            <span
                              className={`text-[11px] font-medium ${
                                checked ? "text-amber-800" : "text-[#3B5914]"
                              }`}
                            >
                              {checked ? "Will regenerate" : "Preserved"}
                            </span>
                          </div>
                          {reasons.length > 0 && (
                            <p className="mt-0.5 text-[11px] leading-snug text-[#5A6353]">
                              {reasons.join(" · ")}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Preserved summary */}
              <div className="flex items-start gap-2 rounded-xl border border-[#CFE0B8] bg-[#EFF6E3]/65 px-3.5 py-2.5 text-[11px] text-[#2B3B1E]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4F6F1F]" />
                <span>
                  {effectivePreserved.length > 0
                    ? `Preserving ${effectivePreserved.map(agentShortName).join(", ")} with zero unnecessary re-runs.`
                    : "All available agents are queued for regeneration."}
                  {!isSingleAgent ? " The Coordinator will re-synthesize the final report afterward." : ""}
                </span>
              </div>
            </div>
          )}
        </aside>
      </form>

      {/* Version History */}
      <section className="rounded-2xl border border-[#D4E2C0] bg-white p-6">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#4F6F1F]" />
          <h3 className="font-display text-sm font-bold text-[#111312]">
            Version History ({sortedVersions.length})
          </h3>
        </div>

        {snapshotError && (
          <p className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
            {snapshotError}
          </p>
        )}

        {sortedVersions.length === 0 ? (
          <p className="mt-3 text-xs text-[#5A6353]">
            No archived snapshots yet. Your current version will be saved automatically before the
            first refinement runs.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#E6EEDC]">
            {sortedVersions.map((ver, idx) => {
              const prior = sortedVersions[idx + 1];
              const scoreDelta =
                ver.validationScore !== null &&
                prior?.validationScore !== null &&
                prior?.validationScore !== undefined
                  ? ver.validationScore - prior.validationScore
                  : null;
              const isCurrent = ver.versionNumber === (startup.currentVersion ?? 1);

              return (
                <div key={ver.versionNumber} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-mono text-sm font-bold text-[#111312]">
                          v{ver.versionNumber}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-semibold text-[#4F6F1F]">
                            · Active
                          </span>
                        )}
                        <span className="text-xs text-[#5A6353]">
                          {new Date(ver.createdAt).toLocaleString()}
                        </span>
                        {ver.validationScore !== null && (
                          <span className="font-mono text-xs font-semibold text-[#111312] tabular-nums">
                            · Score {ver.validationScore}/100
                            {scoreDelta !== null && scoreDelta !== 0 ? (
                              <span
                                className={`ml-1 ${
                                  scoreDelta > 0 ? "text-[#355211]" : "text-rose-700"
                                }`}
                              >
                                ({scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta})
                              </span>
                            ) : null}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#2E3827]">{ver.changeSummary}</p>
                      <p className="mt-1 text-[11px] text-[#5A6353]">
                        <span className="font-semibold text-[#111312]">Regenerated:</span>{" "}
                        {ver.affectedAgents.length > 0
                          ? ver.affectedAgents.map(agentShortName).join(", ")
                          : "None"}{" "}
                        · <span className="font-semibold text-[#111312]">Preserved:</span>{" "}
                        {ver.preservedAgents.length > 0
                          ? ver.preservedAgents.map(agentShortName).join(", ")
                          : "None"}
                      </p>
                      {ver.changedFields.length > 0 && (
                        <ul className="mt-2 space-y-1 text-[11px] text-[#4C5546]">
                          {ver.changedFields.map((d) => (
                            <li key={d.field}>
                              · <span className="font-semibold text-[#111312]">{d.label}:</span>{" "}
                              <span className="line-through text-[#6E7866]">
                                {d.previous || "Empty"}
                              </span>{" "}
                              → {d.next || "Empty"}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={snapshotLoading === ver.versionNumber}
                      onClick={() => handleInspectSnapshot(ver.versionNumber)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D9AE] bg-[#FAFDF7] px-3 py-1.5 text-xs font-semibold text-[#2E460F] hover:bg-[#EFF6E3] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {snapshotLoading === ver.versionNumber ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      <span>Inspect Snapshot</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Snapshot Comparison Drawer / Modal */}
      {activeSnapshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Version ${activeSnapshot.versionNumber} snapshot`}
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#CFE0B8] bg-white p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6EEDC] pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[#4F6F1F]">
                  Archived Snapshot · v{activeSnapshot.versionNumber}
                </p>
                <h3 className="mt-0.5 font-display text-base font-bold text-[#111312]">
                  {activeSnapshot.changeSummary}
                </h3>
                <p className="mt-0.5 text-[11px] text-[#5A6353]">
                  {new Date(activeSnapshot.createdAt).toLocaleString()}
                  {activeSnapshot.validationScore !== null
                    ? ` · Validation Score: ${activeSnapshot.validationScore}/100`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSnapshot(null)}
                aria-label="Close snapshot modal"
                className="rounded-lg border border-[#DCE6CE] p-1.5 text-[#3D4637] hover:bg-[#F3F8EB] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5 text-xs">
              <div>
                <h4 className="font-bold text-[#111312]">Startup Inputs at v{activeSnapshot.versionNumber}</h4>
                <dl className="mt-2 grid grid-cols-1 gap-2.5 rounded-xl bg-[#FAFDF7] p-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="font-semibold text-[#4F6F1F]">Idea</dt>
                    <dd className="mt-0.5 text-[#2C3526]">{activeSnapshot.startup.idea}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#4F6F1F]">Target Customer</dt>
                    <dd className="mt-0.5 text-[#2C3526]">
                      {activeSnapshot.startup.targetCustomer || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#4F6F1F]">Pricing</dt>
                    <dd className="mt-0.5 text-[#2C3526]">
                      {activeSnapshot.startup.pricing || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#4F6F1F]">Business Model</dt>
                    <dd className="mt-0.5 text-[#2C3526]">
                      {activeSnapshot.startup.businessModel || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[#4F6F1F]">Budget</dt>
                    <dd className="mt-0.5 text-[#2C3526]">
                      {activeSnapshot.startup.budget || "—"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-semibold text-[#4F6F1F]">Products &amp; Services</dt>
                    <dd className="mt-0.5 text-[#2C3526]">
                      {activeSnapshot.startup.productsAndServices || "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              {activeSnapshot.report && (
                <div>
                  <h4 className="font-bold text-[#111312]">Executive Summary</h4>
                  <p className="mt-1.5 leading-relaxed text-[#3F4839]">
                    {activeSnapshot.report.executiveSummary}
                  </p>
                </div>
              )}

              <div>
                <h4 className="font-bold text-[#111312]">Agent Statuses</h4>
                <div className="mt-2 divide-y divide-[#E6EEDC] rounded-xl border border-[#E1EAD4] px-3.5">
                  {activeSnapshot.agents.map((a) => (
                    <div key={a.agentKey} className="flex items-center justify-between py-2">
                      <span className="font-medium text-[#111312]">
                        {agentFullName(a.agentKey)}
                      </span>
                      <span className="inline-flex items-center gap-1 capitalize text-[#3B5914]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {a.status} · Pass {a.attemptCount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
