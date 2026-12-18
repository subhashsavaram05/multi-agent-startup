import React, { useState } from "react";
import { Menu, X } from "lucide-react";

export type AppView = "landing" | "progress" | "dashboard";

interface TopBarProps {
  currentView: AppView;
  hasActiveStartup: boolean;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onStartNewAnalysis: () => void;
}

export const BrandMark: React.FC<{ className?: string }> = ({ className = "h-9 w-9" }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="20" cy="20" r="18.25" fill="#FFFFFF" stroke="#C9DBB2" strokeWidth="1.5" />
    <circle cx="20" cy="20" r="13.5" fill="#F6FAF0" />
    <path
      d="M20 11.2C24.86 11.2 28.8 15.14 28.8 20C28.8 24.86 24.86 28.8 20 28.8C15.14 28.8 11.2 24.86 11.2 20C11.2 16.58 13.15 13.61 16 12.15"
      stroke="#141812"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M16.2 12.1C17.4 11.5 18.68 11.2 20 11.2"
      stroke="#4F6F1F"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

export const TopBar: React.FC<TopBarProps> = ({
  currentView,
  hasActiveStartup,
  onNavigate,
  onStartNewAnalysis,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const links: Array<{ label: string; anchorId: string; isActive?: boolean }> = [
    { label: "Home", anchorId: "top", isActive: currentView === "landing" },
    { label: "AI Agents", anchorId: "agents" },
    { label: "Features", anchorId: "features" },
    { label: "How It Works", anchorId: "how-it-works" },
    { label: "Reports", anchorId: "saved-analyses" },
  ];

  const handleLinkClick = (anchorId: string) => {
    setMobileOpen(false);
    onNavigate("landing", anchorId);
  };

  return (
    <header className="sticky top-0 z-30 rounded-t-[26px] border-b border-[#EEF3E6] bg-white/92 backdrop-blur-md">
      <div className="flex items-center justify-between gap-8 px-6 py-4 sm:px-10 lg:px-14">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick("top");
          }}
          className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F6F1F]"
        >
          <BrandMark className="h-9 w-9" />
          <span className="font-display text-[17px] font-bold tracking-tight text-[#111312]">
            NextGents
          </span>
        </a>

        {/* Zone 2: Single-line nav links with faint vertical hairlines */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center text-[13.5px] font-medium text-[#464F40]"
        >
          {links.map((link, idx) => (
            <React.Fragment key={link.anchorId}>
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className="mx-4 h-3.5 w-px bg-[#DCE5D1] shrink-0"
                />
              )}
              <a
                href={`#${link.anchorId}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(link.anchorId);
                }}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#111312] ${
                  link.isActive ? "font-semibold text-[#111312]" : ""
                }`}
              >
                {link.label}
              </a>
            </React.Fragment>
          ))}
          {hasActiveStartup && (
            <>
              <span aria-hidden="true" className="mx-4 h-3.5 w-px bg-[#DCE5D1] shrink-0" />
              <button
                type="button"
                onClick={() => onNavigate("dashboard")}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#111312] cursor-pointer ${
                  currentView === "dashboard" ? "font-semibold text-[#4F6F1F]" : ""
                }`}
              >
                Workspace
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onStartNewAnalysis();
            }}
            className="btn-olive inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-[13px] font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F]"
          >
            Get Started
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#CFE0B8] bg-white text-[#24340E] transition-colors hover:bg-[#F3F7EC] lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#E4ECDA] bg-white px-6 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <a
                key={link.anchorId}
                href={`#${link.anchorId}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(link.anchorId);
                }}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-[#F4F8EE] hover:text-[#111312] ${
                  link.isActive ? "bg-[#F4F8EE] font-semibold text-[#111312]" : "text-[#464F40]"
                }`}
              >
                {link.label}
              </a>
            ))}
            {hasActiveStartup && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigate("dashboard");
                }}
                className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#4F6F1F] transition-colors hover:bg-[#F4F8EE] cursor-pointer"
              >
                Active Workspace
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
};
