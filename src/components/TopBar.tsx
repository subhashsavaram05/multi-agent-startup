import React from "react";

export type AppView = "landing" | "progress" | "dashboard";

interface TopBarProps {
  currentView: AppView;
  hasActiveStartup: boolean;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onStartNewAnalysis: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentView,
  hasActiveStartup,
  onNavigate,
  onStartNewAnalysis,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070B14]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("landing", "top");
          }}
          className="font-display text-lg font-semibold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
        >
          NextGents
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
        >
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("landing", "top");
            }}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-100 ${
              currentView === "landing" ? "text-slate-100" : ""
            }`}
          >
            Overview
          </a>
          <a
            href="#architecture"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("landing", "architecture");
            }}
            className="transition-colors whitespace-nowrap shrink-0 hover:text-slate-100"
          >
            Architecture
          </a>
          <a
            href="#saved-analyses"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("landing", "saved-analyses");
            }}
            className="transition-colors whitespace-nowrap shrink-0 hover:text-slate-100"
          >
            Saved Reports
          </a>
          {hasActiveStartup && (
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-100 cursor-pointer ${
                currentView === "dashboard" ? "text-indigo-400" : ""
              }`}
            >
              Active Workspace
            </button>
          )}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartNewAnalysis}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Analyze Startup
          </button>
        </div>
      </div>
    </header>
  );
};
