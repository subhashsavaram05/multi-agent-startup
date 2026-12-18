import type {
  AgentMode,
  MarkdownReportKey,
  MarkdownReportResponse,
  RefinementPreviewResponse,
  RefinementSubmitResponse,
  RefinePayload,
  StartupDetailsResponse,
  StartupRecord,
  StartupVersionSnapshot,
  StartupVersionSummary,
} from "../types/analysis";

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
  pricing?: string;
  businessModel?: string;
  productsAndServices?: string;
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

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || "").replace(
  /\/+$/,
  ""
);

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  return parseResponse<HealthResponse>(res);
}

export async function fetchRecentStartups(): Promise<StartupRecord[]> {
  const res = await fetch(`${API_BASE}/api/startups`);
  const data = await parseResponse<{ startups: StartupRecord[] }>(res);
  return data.startups;
}

export async function submitStartupAnalysis(
  payload: AnalyzePayload
): Promise<{ startupId: string; status: string; coordinatorStage: string }> {
  const res = await fetch(`${API_BASE}/api/startup/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<{ startupId: string; status: string; coordinatorStage: string }>(res);
}

export async function fetchStartupDetails(
  startupId: string
): Promise<StartupDetailsResponse> {
  const res = await fetch(`${API_BASE}/api/startup/${encodeURIComponent(startupId)}`);
  return parseResponse<StartupDetailsResponse>(res);
}

export async function deleteStartupAnalysis(startupId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/startup/${encodeURIComponent(startupId)}`, {
    method: "DELETE",
  });
  await parseResponse<{ deleted: boolean }>(res);
}

export async function previewRefinement(
  startupId: string,
  payload: RefinePayload
): Promise<RefinementPreviewResponse> {
  const res = await fetch(`${API_BASE}/api/startup/${encodeURIComponent(startupId)}/refine/preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<RefinementPreviewResponse>(res);
}

export async function submitRefinement(
  startupId: string,
  payload: RefinePayload
): Promise<RefinementSubmitResponse> {
  const res = await fetch(`${API_BASE}/api/startup/${encodeURIComponent(startupId)}/refine`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse<RefinementSubmitResponse>(res);
}

export async function fetchStartupVersions(
  startupId: string
): Promise<StartupVersionSummary[]> {
  const res = await fetch(`${API_BASE}/api/startup/${encodeURIComponent(startupId)}/versions`);
  const data = await parseResponse<{ startupId: string; versions: StartupVersionSummary[] }>(res);
  return data.versions;
}

export async function fetchStartupVersionSnapshot(
  startupId: string,
  versionNumber: number
): Promise<StartupVersionSnapshot> {
  const res = await fetch(
    `${API_BASE}/api/startup/${encodeURIComponent(startupId)}/versions/${encodeURIComponent(String(versionNumber))}`
  );
  return parseResponse<StartupVersionSnapshot>(res);
}

export async function fetchMarkdownReport(
  startupId: string,
  reportKey: MarkdownReportKey
): Promise<MarkdownReportResponse> {
  const res = await fetch(
    `${API_BASE}/api/startup/${encodeURIComponent(startupId)}/markdown/${encodeURIComponent(reportKey)}`
  );
  return parseResponse<MarkdownReportResponse>(res);
}

export function getMarkdownDownloadUrl(
  startupId: string,
  reportKey: MarkdownReportKey
): string {
  return `${API_BASE}/api/startup/${encodeURIComponent(startupId)}/markdown/${encodeURIComponent(reportKey)}?download=1`;
}
