import type { AuthUser, StartupDetailsResponse, StartupRecord } from "../types/analysis";

export interface HealthResponse {
  status: string;
  service: string;
  model: string;
  geminiConfigured: boolean;
  timestamp: string;
}

export interface AnalyzePayload {
  idea: string;
  industry?: string;
  targetLocation?: string;
  budget?: string;
  targetCustomer?: string;
}

export interface SignupPayload {
  fullName: string;
  email: string;
  password: string;
  role?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
  expiresAt: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Held strictly in JS memory (never written to localStorage or sessionStorage)
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function clearAuthToken(): void {
  inMemoryAuthToken = null;
}

function buildHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers["Content-Type"] = "application/json";
  }
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return headers;
}

async function parseResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health");
  return parseResponse<HealthResponse>(res);
}

export async function signupUser(payload: SignupPayload): Promise<AuthResponse> {
  const res = await fetch("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<AuthResponse>(res);
}

export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<AuthResponse>(res);
}

export async function logoutUser(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: buildHeaders(false),
    });
  } finally {
    clearAuthToken();
  }
}

export async function fetchRecentStartups(): Promise<StartupRecord[]> {
  const res = await fetch("/api/startups", {
    headers: buildHeaders(false),
  });
  const data = await parseResponse<{ startups: StartupRecord[] }>(res);
  return data.startups;
}

export async function submitStartupAnalysis(
  payload: AnalyzePayload
): Promise<{ startupId: string; status: string; coordinatorStage: string }> {
  const res = await fetch("/api/startup/analyze", {
    method: "POST",
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  return parseResponse<{ startupId: string; status: string; coordinatorStage: string }>(res);
}

export async function fetchStartupDetails(
  startupId: string
): Promise<StartupDetailsResponse> {
  const res = await fetch(`/api/startup/${encodeURIComponent(startupId)}`, {
    headers: buildHeaders(false),
  });
  return parseResponse<StartupDetailsResponse>(res);
}

export async function deleteStartupAnalysis(startupId: string): Promise<void> {
  const res = await fetch(`/api/startup/${encodeURIComponent(startupId)}`, {
    method: "DELETE",
    headers: buildHeaders(false),
  });
  await parseResponse<{ deleted: boolean }>(res);
}
