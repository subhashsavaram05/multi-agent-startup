import { randomUUID } from "node:crypto";
import { runCoordinatorWorkflow } from "../coordinator/coordinator.ts";
import {
  createStartupRecord,
  deleteStartupByIdForUser,
  getAgentRunsByStartupId,
  getFinalReportByStartupId,
  getStartupByIdForUser,
  listStartupsForUser,
} from "../database/db.ts";
import { type AnalyzeStartupRequest } from "../schemas/startup.ts";

export function startStartupAnalysis(userId: string, request: AnalyzeStartupRequest) {
  const startupId = randomUUID();
  const record = createStartupRecord({
    id: startupId,
    userId,
    idea: request.idea,
    industry: request.industry ?? "",
    targetLocation: request.targetLocation ?? "",
    budget: request.budget ?? "",
    targetCustomer: request.targetCustomer ?? "",
  });

  // Launch asynchronous multi-agent orchestration without blocking HTTP response
  void runCoordinatorWorkflow(startupId, request);

  return record;
}

export function getStartupDetailsForUser(startupId: string, userId: string) {
  const startup = getStartupByIdForUser(startupId, userId);
  if (!startup) return null;
  const agents = getAgentRunsByStartupId(startupId);
  const report = getFinalReportByStartupId(startupId);
  return { startup, agents, report };
}

export function getStartupAgentsForUser(startupId: string, userId: string) {
  const startup = getStartupByIdForUser(startupId, userId);
  if (!startup) return null;
  return getAgentRunsByStartupId(startupId);
}

export function getStartupReportForUser(startupId: string, userId: string) {
  const startup = getStartupByIdForUser(startupId, userId);
  if (!startup) return null;
  const report = getFinalReportByStartupId(startupId);
  return { startup, report };
}

export function getRecentStartupsForUser(userId: string) {
  return listStartupsForUser(userId, 25);
}

export function removeStartupForUser(startupId: string, userId: string) {
  return deleteStartupByIdForUser(startupId, userId);
}
