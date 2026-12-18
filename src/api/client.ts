import type { AgentMode, StartupDetailsResponse, StartupRecord } from "../types/analysis";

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
  selectedAgent?: AgentMode;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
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

export async function fetchRecentStartups(): Promise<StartupRecord[]> {
  const res = await fetch("/api/startups");
  const data = await parseResponse<{ startups: StartupRecord[] }>(res);
  return data.startups;
}

export async function submitStartupAnalysis(
  payload: AnalyzePayload
): Promise<{ startupId: string; status: string; coordinatorStage: string }> {
  const res = await fetch("/api/startup/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<{ startupId: string; status: string; coordinatorStage: string }>(res);
}

export async function fetchStartupDetails(
  startupId: string
): Promise<StartupDetailsResponse> {
  const res = await fetch(`/api/startup/${encodeURIComponent(startupId)}`);
  return parseResponse<StartupDetailsResponse>(res);
}

export async function deleteStartupAnalysis(startupId: string): Promise<void> {
  const res = await fetch(`/api/startup/${encodeURIComponent(startupId)}`, {
    method: "DELETE",
  });
  await parseResponse<{ deleted: boolean }>(res);
}
