import { randomUUID } from "node:crypto";
import { runCoordinatorWorkflow } from "../coordinator/coordinator.ts";
import {
  createStartupRecord,
  deleteStartupById,
  getAgentRunsByStartupId,
  getFinalReportByStartupId,
  getStartupById,
  listStartups,
} from "../database/db.ts";
import { type AnalyzeStartupRequest } from "../schemas/startup.ts";

export function startStartupAnalysis(request: AnalyzeStartupRequest) {
  const startupId = randomUUID();
  const record = createStartupRecord({
    id: startupId,
    idea: request.idea,
    industry: request.industry ?? "",
    targetLocation: request.targetLocation ?? "",
    budget: request.budget ?? "",
    targetCustomer: request.targetCustomer ?? "",
    selectedAgent: request.selectedAgent ?? "coordinator",
  });

  // Launch asynchronous multi-agent orchestration without blocking HTTP response
  void runCoordinatorWorkflow(startupId, request);

  return record;
}

export function getStartupDetails(startupId: string) {
  const startup = getStartupById(startupId);
  if (!startup) return null;
  const agents = getAgentRunsByStartupId(startupId);
  const report = getFinalReportByStartupId(startupId);
  return { startup, agents, report };
}

export function getStartupAgents(startupId: string) {
  const startup = getStartupById(startupId);
  if (!startup) return null;
  return getAgentRunsByStartupId(startupId);
}

export function getStartupReport(startupId: string) {
  const startup = getStartupById(startupId);
  if (!startup) return null;
  const report = getFinalReportByStartupId(startupId);
  return { startup, report };
}

export function getRecentStartups() {
  return listStartups(25);
}

export function removeStartup(startupId: string) {
  return deleteStartupById(startupId);
}
