import { useCallback, useEffect, useState } from "react";
import {
  deleteStartupAnalysis,
  fetchHealth,
  fetchRecentStartups,
  fetchStartupDetails,
  submitStartupAnalysis,
  type AnalyzePayload,
} from "./api/client";
import { AnalysisProgressView } from "./components/AnalysisProgressView";
import { AuthPage, type AuthMode } from "./components/AuthPage";
import { DashboardWorkspace } from "./components/DashboardWorkspace";
import { IdeaIntakePage } from "./components/IdeaIntakePage";
import { LandingAndIntake } from "./components/LandingAndIntake";
import { PrintableReportView } from "./components/PrintableReportView";
import { BrandMark, TopBar, type AppView } from "./components/TopBar";
import type { AuthUser, StartupDetailsResponse, StartupRecord } from "./types/analysis";

function getInitialViewFromPath(): AppView {
  const pathname = window.location.pathname.toLowerCase();
  if (pathname === "/login") return "login";
  if (pathname === "/signup" || pathname === "/register") return "signup";
  if (pathname === "/analyze" || pathname === "/intake" || pathname === "/new") return "intake";
  return "landing";
}

function syncBrowserPath(targetView: AppView): void {
  const desired =
    targetView === "login"
      ? "/login"
      : targetView === "signup"
      ? "/signup"
      : targetView === "intake"
      ? "/analyze"
      : "/";
  if (window.location.pathname !== desired) {
    window.history.pushState(null, "", desired);
  }
}

export default function App() {
  const printReportId =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("printReport")
      : null;

  if (printReportId) {
    return <PrintableReportView startupId={printReportId} />;
  }

  const [view, setView] = useState<AppView>(getInitialViewFromPath);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [savedStartups, setSavedStartups] = useState<StartupRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [activeStartupId, setActiveStartupId] = useState<string | null>(null);
  const [activeDetails, setActiveDetails] = useState<StartupDetailsResponse | null>(null);

  const loadHealth = useCallback(async () => {
    const healthRes = await fetchHealth().catch(() => null);
    if (healthRes) {
      setGeminiConfigured(healthRes.geminiConfigured);
    }
  }, []);

  const loadSavedStartups = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const startupsRes = await fetchRecentStartups();
      setSavedStartups(startupsRes);
    } catch {
      setSavedStartups([]);
    } finally {
      setLoadingSaved(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    void loadSavedStartups();
  }, [loadHealth, loadSavedStartups]);

  useEffect(() => {
    const onPopState = () => {
      setView(getInitialViewFromPath());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleNavigate = (targetView: AppView, anchorId?: string) => {
    setView(targetView);
    if (
      targetView === "landing" ||
      targetView === "intake" ||
      targetView === "login" ||
      targetView === "signup"
    ) {
      syncBrowserPath(targetView);
    }
    if (targetView === "landing") {
      setTimeout(() => {
        if (anchorId && anchorId !== "top") {
          document.getElementById(anchorId)?.scrollIntoView({ behavior: "smooth" });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleOpenAuth = (mode: AuthMode) => {
    setSubmitError(null);
    setView(mode);
    syncBrowserPath(mode);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenIntake = () => {
    setSubmitError(null);
    setView("intake");
    syncBrowserPath("intake");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitIdea = useCallback(
    async (payload: AnalyzePayload) => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        const res = await submitStartupAnalysis(payload);
        setActiveStartupId(res.startupId);
        setActiveDetails(null);
        setView("progress");
        window.scrollTo({ top: 0, behavior: "smooth" });
        void loadSavedStartups();
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : "Failed to submit startup analysis."
        );
      } finally {
        setSubmitting(false);
      }
    },
    [loadSavedStartups]
  );

  const handleAuthSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    setView("landing");
    syncBrowserPath("landing");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const handleOpenStartup = async (startup: StartupRecord) => {
    setActiveStartupId(startup.id);
    if (startup.status === "pending" || startup.status === "running") {
      setView("progress");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    try {
      const details = await fetchStartupDetails(startup.id);
      setActiveDetails(details);
      const isCompletedSingleAgent =
        details.startup.selectedAgent !== "coordinator" &&
        details.startup.status === "completed";
      if (details.report || isCompletedSingleAgent) {
        setView("dashboard");
      } else {
        setView("progress");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not load startup details."
      );
    }
  };

  const handleAnalysisComplete = (details: StartupDetailsResponse) => {
    setActiveDetails(details);
    setView("dashboard");
    window.scrollTo({ top: 0, behavior: "smooth" });
    void loadSavedStartups();
  };

  const handleDeleteStartup = async (startupId: string) => {
    try {
      await deleteStartupAnalysis(startupId);
      if (activeStartupId === startupId) {
        setActiveStartupId(null);
        setActiveDetails(null);
      }
      setSavedStartups((prev) => prev.filter((s) => s.id !== startupId));
    } catch {
      // Leave list intact if delete fails
    }
  };

  return (
    <div className="min-h-screen bg-page-canvas px-3 py-3 text-[#111312] sm:px-6 sm:py-5 lg:px-10 lg:py-7">
      <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-[1380px] flex-col rounded-[26px] border border-[#CFE0B8] bg-white shadow-sheet sm:min-h-[calc(100vh-2.5rem)] lg:min-h-[calc(100vh-3.5rem)]">
        <TopBar
          currentView={view}
          hasActiveStartup={Boolean(activeDetails)}
          currentUser={currentUser}
          onNavigate={handleNavigate}
          onOpenAuth={(mode) => handleOpenAuth(mode)}
          onLogout={handleLogout}
        />

        <div className="flex-1">
          {view === "landing" && (
            <LandingAndIntake
              savedStartups={savedStartups}
              loadingSaved={loadingSaved}
              onStartAnalysis={handleOpenIntake}
              onOpenStartup={handleOpenStartup}
              onDeleteStartup={handleDeleteStartup}
            />
          )}

          {view === "intake" && (
            <IdeaIntakePage
              geminiConfigured={geminiConfigured}
              submitting={submitting}
              submitError={submitError}
              onSubmitIdea={handleSubmitIdea}
              onBackHome={() => handleNavigate("landing", "top")}
            />
          )}

          {(view === "login" || view === "signup") && (
            <AuthPage
              mode={view}
              onSwitchMode={(nextMode) => {
                setView(nextMode);
                syncBrowserPath(nextMode);
              }}
              onAuthSuccess={handleAuthSuccess}
              onBackHome={() => handleNavigate("landing", "top")}
            />
          )}

          {view === "progress" && activeStartupId && (
            <AnalysisProgressView
              startupId={activeStartupId}
              onComplete={handleAnalysisComplete}
              onBackToIntake={() => {
                handleOpenIntake();
                void loadSavedStartups();
              }}
            />
          )}

          {view === "dashboard" && activeDetails && (
            <DashboardWorkspace
              key={`${activeDetails.startup.id}-v${activeDetails.startup.currentVersion ?? 1}`}
              details={activeDetails}
              onBackHome={() => {
                setView("landing");
                syncBrowserPath("landing");
                void loadSavedStartups();
              }}
              onRefinementStarted={() => {
                setView("progress");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </div>

        <footer className="rounded-b-[26px] border-t border-[#E4ECDA] bg-[#F7FAF2] px-6 py-7 sm:px-10 lg:px-14">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <BrandMark className="h-7 w-7" />
              <div>
                <p className="font-display text-sm font-bold tracking-tight text-[#111312]">
                  NextGents
                </p>
                <p className="text-xs text-[#5A6353]">
                  Multi-Agent Startup Intelligence & Validation Platform
                </p>
              </div>
            </div>

            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#4C5546]"
            >
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate("landing", "top");
                }}
                className="transition-colors hover:text-[#111312]"
              >
                Home
              </a>
              <a
                href="#agents"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate("landing", "agents");
                }}
                className="transition-colors hover:text-[#111312]"
              >
                AI Agents
              </a>
              <a
                href="#features"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate("landing", "features");
                }}
                className="transition-colors hover:text-[#111312]"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate("landing", "how-it-works");
                }}
                className="transition-colors hover:text-[#111312]"
              >
                How It Works
              </a>
              <a
                href="#saved-analyses"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate("landing", "saved-analyses");
                }}
                className="transition-colors hover:text-[#111312]"
              >
                Reports
              </a>
            </nav>

            <p className="text-xs text-[#646E5D]">
              © {new Date().getFullYear()} NextGents. All rights reserved.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
