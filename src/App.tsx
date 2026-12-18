import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteStartupAnalysis,
  fetchHealth,
  fetchRecentStartups,
  fetchStartupDetails,
  submitStartupAnalysis,
  type AnalyzePayload,
} from "./api/client";
import { AnalysisProgressView } from "./components/AnalysisProgressView";
import { DashboardWorkspace } from "./components/DashboardWorkspace";
import { LandingAndIntake } from "./components/LandingAndIntake";
import { TopBar, type AppView } from "./components/TopBar";
import type { StartupDetailsResponse, StartupRecord } from "./types/analysis";

export default function App() {
  const [view, setView] = useState<AppView>("landing");
  const [savedStartups, setSavedStartups] = useState<StartupRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [activeStartupId, setActiveStartupId] = useState<string | null>(null);
  const [activeDetails, setActiveDetails] = useState<StartupDetailsResponse | null>(null);

  const intakeRef = useRef<HTMLElement | null>(null);

  const loadInitialData = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const [healthRes, startupsRes] = await Promise.all([
        fetchHealth().catch(() => null),
        fetchRecentStartups().catch(() => []),
      ]);
      if (healthRes) {
        setGeminiConfigured(healthRes.geminiConfigured);
      }
      setSavedStartups(startupsRes);
    } finally {
      setLoadingSaved(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleNavigate = (targetView: AppView, anchorId?: string) => {
    setView(targetView);
    if (targetView === "landing" && anchorId) {
      setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: "smooth" });
      }, 40);
    }
  };

  const handleStartNewAnalysis = () => {
    setView("landing");
    setTimeout(() => {
      intakeRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 40);
  };

  const handleSubmitIdea = async (payload: AnalyzePayload) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitStartupAnalysis(payload);
      setActiveStartupId(res.startupId);
      setActiveDetails(null);
      setView("progress");
      void loadInitialData();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit startup analysis."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenStartup = async (startup: StartupRecord) => {
    setActiveStartupId(startup.id);
    if (startup.status === "pending" || startup.status === "running") {
      setView("progress");
      return;
    }

    try {
      const details = await fetchStartupDetails(startup.id);
      setActiveDetails(details);
      if (details.report) {
        setView("dashboard");
      } else {
        setView("progress");
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not load startup details."
      );
    }
  };

  const handleAnalysisComplete = (details: StartupDetailsResponse) => {
    setActiveDetails(details);
    setView("dashboard");
    void loadInitialData();
  };

  const handleDeleteStartup = async (startupId: string) => {
    await deleteStartupAnalysis(startupId);
    if (activeStartupId === startupId) {
      setActiveStartupId(null);
      setActiveDetails(null);
    }
    setSavedStartups((prev) => prev.filter((s) => s.id !== startupId));
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      <TopBar
        currentView={view}
        hasActiveStartup={Boolean(activeDetails)}
        onNavigate={handleNavigate}
        onStartNewAnalysis={handleStartNewAnalysis}
      />

      {view === "landing" && (
        <LandingAndIntake
          savedStartups={savedStartups}
          loadingSaved={loadingSaved}
          geminiConfigured={geminiConfigured}
          submitting={submitting}
          submitError={submitError}
          onSubmitIdea={handleSubmitIdea}
          onOpenStartup={handleOpenStartup}
          onDeleteStartup={handleDeleteStartup}
          intakeSectionRef={intakeRef}
        />
      )}

      {view === "progress" && activeStartupId && (
        <AnalysisProgressView
          startupId={activeStartupId}
          onComplete={handleAnalysisComplete}
          onBackToIntake={() => {
            setView("landing");
            void loadInitialData();
          }}
        />
      )}

      {view === "dashboard" && activeDetails && (
        <DashboardWorkspace
          details={activeDetails}
          onBackHome={() => {
            setView("landing");
            void loadInitialData();
          }}
        />
      )}

      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-slate-500">
        NextGents AI Startup Intelligence Platform · Multi-Agent Analysis & Validation
      </footer>
    </div>
  );
}
