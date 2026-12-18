import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Network,
  ShieldCheck,
  User,
} from "lucide-react";
import { loginUser, signupUser, type AuthResponse } from "../api/client";

export type AuthMode = "login" | "signup";

interface AuthPageProps {
  mode: AuthMode;
  notice?: string | null;
  onSwitchMode: (mode: AuthMode) => void;
  onAuthSuccess: (auth: AuthResponse) => void;
  onBackHome: () => void;
}

const ROLE_OPTIONS = [
  { value: "", label: "Select your role (optional)" },
  { value: "Founder", label: "Founder / Co-Founder" },
  { value: "Product Manager", label: "Product Manager" },
  { value: "Investor", label: "Investor / Analyst" },
  { value: "Operator", label: "Strategy & Operations" },
  { value: "Student", label: "Student / Researcher" },
  { value: "Other", label: "Other" },
];

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  notice,
  onSwitchMode,
  onAuthSuccess,
  onBackHome,
}) => {
  const isSignup = mode === "signup";

  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [artError, setArtError] = useState(false);

  useEffect(() => {
    setError(null);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (isSignup && trimmedName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (isSignup) {
      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-enter your password.");
        return;
      }
    } else if (!password) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = isSignup
        ? await signupUser({
            fullName: trimmedName,
            email: trimmedEmail,
            password,
            role: role || undefined,
          })
        : await loginUser({
            email: trimmedEmail,
            password,
          });
      onAuthSuccess(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isSignup
          ? "Unable to create your account right now."
          : "Unable to log in right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const passwordLongEnough = password.length >= 8;

  return (
    <main className="relative flex min-h-[calc(100vh-13rem)] items-center overflow-hidden bg-hero-sheet px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
      {/* Ambient corner dot grids matching landing hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-2 -top-2 h-40 w-40 bg-dot-sage opacity-75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-2 -right-2 h-48 w-48 bg-dot-sage opacity-75"
      />

      {/* Subtle geometric hairline accents (desktop only) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 620"
        fill="none"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
        preserveAspectRatio="xMidYMid slice"
      >
        <line x1="640" y1="0" x2="555" y2="110" stroke="#C7D8B0" strokeWidth="1" />
        <line x1="120" y1="505" x2="55" y2="585" stroke="#C7D8B0" strokeWidth="1" />
        <circle cx="1156" cy="148" r="8" stroke="#C1D4A7" strokeWidth="1.2" />
      </svg>

      <div className="relative z-10 mx-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
        {/* Left Editorial & Brand Visual Column */}
        <div className="order-2 lg:order-1 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#CFE0B8] bg-[#EFF6E3] px-3.5 py-1.5 text-[11.5px] font-semibold tracking-[0.04em] text-[#2F4511]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#4F6F1F]" />
            <span>{isSignup ? "CREATE YOUR WORKSPACE" : "NEXTGENTS WORKSPACE"}</span>
          </div>

          <h1 className="mt-6 font-display text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-[#111312] sm:text-4xl lg:text-[2.65rem] text-balance">
            {isSignup ? (
              <>
                Start Validating Your{" "}
                <span className="text-[#4F6F1F]">Next Idea</span> With AI
              </>
            ) : (
              <>
                Welcome Back to Your{" "}
                <span className="text-[#4F6F1F]">Startup</span> Workspace
              </>
            )}
          </h1>

          <p className="mt-4 max-w-[470px] text-[15px] leading-[1.65] text-[#4C5546]">
            {isSignup
              ? "Create a private account to run five specialist AI analysts in parallel, reconcile insights through the Coordinator, and keep every report organized."
              : "Sign in to access your saved startup evaluations, interactive financial charts, MVP prototype previews, and downloadable intelligence reports."}
          </p>

          {/* Framed showcase artwork matching hero aesthetic */}
          <div className="relative mt-8 w-full max-w-[490px] pb-3">
            <div className="rounded-[22px] border border-[#CFE0B8] bg-white p-3 shadow-showcase">
              <div className="relative aspect-[652/487] w-full overflow-hidden rounded-[14px] bg-[#F5F5F4]">
                {!artError ? (
                  <img
                    src="/assets/hero-artwork.png"
                    alt="NextGents multi-agent startup intelligence hub with connected analytics modules"
                    referrerPolicy="no-referrer"
                    onError={() => setArtError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[#F4F7EE] p-8 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#CFE0B8] bg-white text-[#4F6F1F]">
                      <Network className="h-6 w-6" />
                    </div>
                    <p className="mt-3 font-display text-sm font-semibold text-[#111312]">
                      Private Startup Intelligence Hub
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="absolute -bottom-1 left-4 z-10 flex items-center gap-3 rounded-2xl border border-[#CFE0B8] bg-white px-4 py-2.5 shadow-float-card">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6E3] text-[#4F6F1F]">
                <Network className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="font-display text-xs font-bold leading-tight text-[#111312]">
                  Private Saved Reports
                </p>
                <p className="mt-0.5 text-[11px] text-[#555F4E]">
                  5 Specialists · 1 Coordinator
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Authentication Card */}
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div className="mx-auto w-full max-w-[460px] rounded-[24px] border border-[#CFE0B8] bg-white p-6 shadow-showcase sm:p-8">
            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Account access mode"
              className="grid grid-cols-2 gap-1 rounded-xl border border-[#DCE7CA] bg-[#F3F8EB] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isSignup}
                onClick={() => onSwitchMode("login")}
                className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                  !isSignup
                    ? "border border-[#CFE0B8] bg-white text-[#111312] shadow-xs"
                    : "border border-transparent text-[#4C5546] hover:text-[#111312]"
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSignup}
                onClick={() => onSwitchMode("signup")}
                className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                  isSignup
                    ? "border border-[#CFE0B8] bg-white text-[#111312] shadow-xs"
                    : "border border-transparent text-[#4C5546] hover:text-[#111312]"
                }`}
              >
                Sign Up
              </button>
            </div>

            <div className="mt-6">
              <h2 className="font-display text-xl font-bold tracking-tight text-[#111312]">
                {isSignup ? "Create your NextGents account" : "Log in to NextGents"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5A6353]">
                {isSignup
                  ? "Enter your details below to open your private startup workspace."
                  : "Enter your email and password to continue where you left off."}
              </p>
            </div>

            {notice && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#C7DAA9] bg-[#EFF6E3]/80 px-3.5 py-2.5 text-xs leading-relaxed text-[#283B0E]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4F6F1F]" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {isSignup && (
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="block text-xs font-semibold text-[#2E3828]"
                  >
                    Full Name
                  </label>
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7866]" />
                    <input
                      id="auth-full-name"
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={80}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="e.g. Ananya Rao"
                      className="w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] py-2.5 pl-10 pr-3.5 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-[#2E3828]"
                >
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7866]" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] py-2.5 pl-10 pr-3.5 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                  />
                </div>
              </div>

              {isSignup && (
                <div>
                  <label
                    htmlFor="auth-role"
                    className="block text-xs font-semibold text-[#2E3828]"
                  >
                    Role (Optional)
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] px-3.5 py-2.5 text-sm text-[#111312] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value || "empty"} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#2E3828]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7866]" />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    required
                    maxLength={128}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={isSignup ? "Minimum 8 characters" : "Enter your password"}
                    className="w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] py-2.5 pl-10 pr-10 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#66705F] transition-colors hover:bg-[#EFF6E3] hover:text-[#111312] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {isSignup && (
                  <p
                    className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-medium ${
                      passwordLongEnough ? "text-[#3B5914]" : "text-[#636D5C]"
                    }`}
                  >
                    <CheckCircle2
                      className={`h-3 w-3 ${
                        passwordLongEnough ? "text-[#4F6F1F]" : "text-[#A7B39C]"
                      }`}
                    />
                    <span>At least 8 characters</span>
                  </p>
                )}
              </div>

              {isSignup && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-semibold text-[#2E3828]"
                  >
                    Confirm Password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7866]" />
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Re-enter your password"
                      className="w-full rounded-xl border border-[#CDDAB9] bg-[#FAFDF7] py-2.5 pl-10 pr-10 text-sm text-[#111312] placeholder-[#7A8472] transition-colors focus:border-[#4F6F1F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F6F1F]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#66705F] transition-colors hover:bg-[#EFF6E3] hover:text-[#111312] cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-900"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-olive mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-all disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6F1F]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{isSignup ? "Creating Account..." : "Logging In..."}</span>
                  </>
                ) : (
                  <>
                    <span>{isSignup ? "Create Account" : "Log In to Workspace"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-[#E6EEDC] pt-4 text-center text-xs text-[#5A6353]">
              {isSignup ? (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => onSwitchMode("login")}
                    className="font-semibold text-[#3B5914] hover:underline cursor-pointer"
                  >
                    Log in
                  </button>
                </>
              ) : (
                <>
                  New to NextGents?{" "}
                  <button
                    type="button"
                    onClick={() => onSwitchMode("signup")}
                    className="font-semibold text-[#3B5914] hover:underline cursor-pointer"
                  >
                    Create an account
                  </button>
                </>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-[#66705F]">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1 font-medium text-[#4C5546] transition-colors hover:text-[#111312] cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Back to home</span>
              </button>
              <span className="text-right">Passwords salted &amp; hashed</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
