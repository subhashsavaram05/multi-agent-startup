import { DatabaseSync } from "node:sqlite";
import { config } from "../config.ts";
import {
  AGENT_KEYS,
  AGENT_LABELS,
  type AgentKey,
  type AgentMode,
  type AgentRunRecord,
  type CoordinatorReport,
  type FieldDiff,
  type StartupBrief,
  type StartupRecord,
  type StartupVersionSnapshot,
  type StartupVersionSummary,
} from "../schemas/startup.ts";

const db = new DatabaseSync(config.databasePath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS startups (
    id TEXT PRIMARY KEY,
    idea TEXT NOT NULL,
    industry TEXT NOT NULL DEFAULT '',
    target_location TEXT NOT NULL DEFAULT '',
    budget TEXT NOT NULL DEFAULT '',
    target_customer TEXT NOT NULL DEFAULT '',
    pricing TEXT NOT NULL DEFAULT '',
    business_model TEXT NOT NULL DEFAULT '',
    products_and_services TEXT NOT NULL DEFAULT '',
    selected_agent TEXT NOT NULL DEFAULT 'coordinator',
    current_version INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'pending',
    coordinator_status TEXT NOT NULL DEFAULT 'Initialized',
    coordinator_stage TEXT NOT NULL DEFAULT 'queued',
    brief_json TEXT,
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT PRIMARY KEY,
    startup_id TEXT NOT NULL,
    agent_key TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    output_json TEXT,
    markdown_report TEXT,
    error_message TEXT,
    started_at TEXT,
    completed_at TEXT,
    FOREIGN KEY (startup_id) REFERENCES startups(id) ON DELETE CASCADE,
    UNIQUE(startup_id, agent_key)
  );

  CREATE TABLE IF NOT EXISTS final_reports (
    startup_id TEXT PRIMARY KEY,
    report_json TEXT NOT NULL,
    markdown_report TEXT,
    validation_score REAL NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (startup_id) REFERENCES startups(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS startup_versions (
    id TEXT PRIMARY KEY,
    startup_id TEXT NOT NULL,
    version_number INTEGER NOT NULL,
    change_summary TEXT NOT NULL DEFAULT '',
    changed_fields_json TEXT NOT NULL DEFAULT '[]',
    affected_agents_json TEXT NOT NULL DEFAULT '[]',
    preserved_agents_json TEXT NOT NULL DEFAULT '[]',
    validation_score REAL,
    snapshot_startup_json TEXT NOT NULL,
    snapshot_agents_json TEXT NOT NULL,
    snapshot_report_json TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (startup_id) REFERENCES startups(id) ON DELETE CASCADE,
    UNIQUE(startup_id, version_number)
  );
`);

// Idempotent migrations for pre-existing SQLite databases
function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((col) => col.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn("startups", "selected_agent", "TEXT NOT NULL DEFAULT 'coordinator'");
ensureColumn("startups", "pricing", "TEXT NOT NULL DEFAULT ''");
ensureColumn("startups", "business_model", "TEXT NOT NULL DEFAULT ''");
ensureColumn("startups", "products_and_services", "TEXT NOT NULL DEFAULT ''");
ensureColumn("startups", "current_version", "INTEGER NOT NULL DEFAULT 1");
ensureColumn("agent_runs", "markdown_report", "TEXT");
ensureColumn("final_reports", "markdown_report", "TEXT");

function normalizeAgentMode(raw: unknown): AgentMode {
  if (typeof raw === "string" && (AGENT_KEYS as readonly string[]).includes(raw)) {
    return raw as AgentKey;
  }
  return "coordinator";
}

function parseJsonSafe<T>(raw: unknown): T | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function mapStartupRow(row: Record<string, unknown>): StartupRecord {
  return {
    id: String(row.id),
    idea: String(row.idea),
    industry: String(row.industry ?? ""),
    targetLocation: String(row.target_location ?? ""),
    budget: String(row.budget ?? ""),
    targetCustomer: String(row.target_customer ?? ""),
    pricing: String(row.pricing ?? ""),
    businessModel: String(row.business_model ?? ""),
    productsAndServices: String(row.products_and_services ?? ""),
    selectedAgent: normalizeAgentMode(row.selected_agent),
    currentVersion: Math.max(1, Number(row.current_version ?? 1)),
    status: row.status as StartupRecord["status"],
    coordinatorStatus: String(row.coordinator_status ?? ""),
    coordinatorStage: String(row.coordinator_stage ?? ""),
    briefJson: parseJsonSafe<StartupBrief>(row.brief_json),
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapAgentRow(row: Record<string, unknown>): AgentRunRecord {
  return {
    id: String(row.id),
    startupId: String(row.startup_id),
    agentKey: row.agent_key as AgentKey,
    agentName: String(row.agent_name),
    status: row.status as AgentRunRecord["status"],
    attemptCount: Number(row.attempt_count ?? 0),
    outputJson: parseJsonSafe<unknown>(row.output_json),
    markdownReport: typeof row.markdown_report === "string" ? row.markdown_report : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    startedAt: row.started_at ? String(row.started_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
  };
}

export function createStartupRecord(input: {
  id: string;
  idea: string;
  industry: string;
  targetLocation: string;
  budget: string;
  targetCustomer: string;
  pricing?: string;
  businessModel?: string;
  productsAndServices?: string;
  selectedAgent: AgentMode;
}): StartupRecord {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO startups (
      id, idea, industry, target_location, budget, target_customer,
      pricing, business_model, products_and_services, selected_agent, current_version,
      status, coordinator_status, coordinator_stage, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'pending', 'Queued for analysis', 'queued', ?, ?)`
  ).run(
    input.id,
    input.idea,
    input.industry,
    input.targetLocation,
    input.budget,
    input.targetCustomer,
    input.pricing ?? "",
    input.businessModel ?? "",
    input.productsAndServices ?? "",
    input.selectedAgent,
    now,
    now
  );

  const insertAgent = db.prepare(
    `INSERT INTO agent_runs (id, startup_id, agent_key, agent_name, status, attempt_count)
     VALUES (?, ?, ?, ?, 'pending', 0)`
  );

  const keysToSeed: readonly AgentKey[] =
    input.selectedAgent === "coordinator" ? AGENT_KEYS : [input.selectedAgent];

  for (const key of keysToSeed) {
    insertAgent.run(`${input.id}_${key}`, input.id, key, AGENT_LABELS[key]);
  }

  return getStartupById(input.id)!;
}

export function getStartupById(startupId: string): StartupRecord | null {
  const row = db
    .prepare(`SELECT * FROM startups WHERE id = ?`)
    .get(startupId) as Record<string, unknown> | undefined;
  return row ? mapStartupRow(row) : null;
}

export function listStartups(
  limit = 20
): Array<StartupRecord & { validationScore: number | null }> {
  const rows = db
    .prepare(
      `SELECT s.*, r.validation_score
       FROM startups s
       LEFT JOIN final_reports r ON r.startup_id = s.id
       ORDER BY s.updated_at DESC
       LIMIT ?`
    )
    .all(limit) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    ...mapStartupRow(row),
    validationScore:
      row.validation_score !== null && row.validation_score !== undefined
        ? Number(row.validation_score)
        : null,
  }));
}

export function updateStartupState(
  startupId: string,
  updates: {
    idea?: string;
    industry?: string;
    targetLocation?: string;
    budget?: string;
    targetCustomer?: string;
    pricing?: string;
    businessModel?: string;
    productsAndServices?: string;
    currentVersion?: number;
    status?: StartupRecord["status"];
    coordinatorStatus?: string;
    coordinatorStage?: string;
    briefJson?: StartupBrief;
    errorMessage?: string | null;
  }
): void {
  const existing = getStartupById(startupId);
  if (!existing) return;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE startups
     SET idea = ?,
         industry = ?,
         target_location = ?,
         budget = ?,
         target_customer = ?,
         pricing = ?,
         business_model = ?,
         products_and_services = ?,
         current_version = ?,
         status = ?,
         coordinator_status = ?,
         coordinator_stage = ?,
         brief_json = ?,
         error_message = ?,
         updated_at = ?
     WHERE id = ?`
  ).run(
    updates.idea ?? existing.idea,
    updates.industry ?? existing.industry,
    updates.targetLocation ?? existing.targetLocation,
    updates.budget ?? existing.budget,
    updates.targetCustomer ?? existing.targetCustomer,
    updates.pricing ?? existing.pricing,
    updates.businessModel ?? existing.businessModel,
    updates.productsAndServices ?? existing.productsAndServices,
    updates.currentVersion ?? existing.currentVersion,
    updates.status ?? existing.status,
    updates.coordinatorStatus ?? existing.coordinatorStatus,
    updates.coordinatorStage ?? existing.coordinatorStage,
    updates.briefJson !== undefined
      ? JSON.stringify(updates.briefJson)
      : existing.briefJson
      ? JSON.stringify(existing.briefJson)
      : null,
    updates.errorMessage !== undefined ? updates.errorMessage : existing.errorMessage,
    now,
    startupId
  );
}

export function ensureAgentRunRow(startupId: string, agentKey: AgentKey): void {
  const existing = db
    .prepare(`SELECT id FROM agent_runs WHERE startup_id = ? AND agent_key = ?`)
    .get(startupId, agentKey);
  if (!existing) {
    db.prepare(
      `INSERT INTO agent_runs (id, startup_id, agent_key, agent_name, status, attempt_count)
       VALUES (?, ?, ?, ?, 'pending', 0)`
    ).run(`${startupId}_${agentKey}`, startupId, agentKey, AGENT_LABELS[agentKey]);
  }
}

export function updateAgentRun(
  startupId: string,
  agentKey: AgentKey,
  updates: {
    status: AgentRunRecord["status"];
    attemptCount?: number;
    outputJson?: unknown;
    markdownReport?: string | null;
    errorMessage?: string | null;
    startedAt?: string | null;
    completedAt?: string | null;
  }
): void {
  const current = db
    .prepare(`SELECT * FROM agent_runs WHERE startup_id = ? AND agent_key = ?`)
    .get(startupId, agentKey) as Record<string, unknown> | undefined;

  if (!current) return;

  db.prepare(
    `UPDATE agent_runs
     SET status = ?,
         attempt_count = ?,
         output_json = ?,
         markdown_report = ?,
         error_message = ?,
         started_at = ?,
         completed_at = ?
     WHERE startup_id = ? AND agent_key = ?`
  ).run(
    updates.status,
    updates.attemptCount ?? Number(current.attempt_count ?? 0),
    updates.outputJson !== undefined
      ? JSON.stringify(updates.outputJson)
      : (current.output_json as string | null),
    updates.markdownReport !== undefined
      ? updates.markdownReport
      : (current.markdown_report as string | null),
    updates.errorMessage !== undefined
      ? updates.errorMessage
      : (current.error_message as string | null),
    updates.startedAt !== undefined
      ? updates.startedAt
      : (current.started_at as string | null),
    updates.completedAt !== undefined
      ? updates.completedAt
      : (current.completed_at as string | null),
    startupId,
    agentKey
  );
}

export function getAgentRunsByStartupId(startupId: string): AgentRunRecord[] {
  const rows = db
    .prepare(`SELECT * FROM agent_runs WHERE startup_id = ?`)
    .all(startupId) as Array<Record<string, unknown>>;

  const orderMap = new Map<AgentKey, number>(AGENT_KEYS.map((k, idx) => [k, idx]));
  return rows
    .map(mapAgentRow)
    .sort((a, b) => (orderMap.get(a.agentKey) ?? 99) - (orderMap.get(b.agentKey) ?? 99));
}

export function saveFinalReport(
  startupId: string,
  report: CoordinatorReport,
  markdownReport?: string | null
): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO final_reports (startup_id, report_json, markdown_report, validation_score, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(startup_id) DO UPDATE SET
       report_json = excluded.report_json,
       markdown_report = excluded.markdown_report,
       validation_score = excluded.validation_score,
       created_at = excluded.created_at`
  ).run(
    startupId,
    JSON.stringify(report),
    markdownReport ?? null,
    report.startupValidationScore.overallScore,
    now
  );
}

export function getFinalReportByStartupId(startupId: string): CoordinatorReport | null {
  const row = db
    .prepare(`SELECT report_json FROM final_reports WHERE startup_id = ?`)
    .get(startupId) as { report_json?: string } | undefined;

  if (!row?.report_json) return null;
  return parseJsonSafe<CoordinatorReport>(row.report_json);
}

export function getFinalReportMarkdownByStartupId(startupId: string): string | null {
  const row = db
    .prepare(`SELECT markdown_report FROM final_reports WHERE startup_id = ?`)
    .get(startupId) as { markdown_report?: string } | undefined;

  return typeof row?.markdown_report === "string" ? row.markdown_report : null;
}

export function saveStartupVersion(input: {
  startupId: string;
  versionNumber: number;
  changeSummary: string;
  changedFields: FieldDiff[];
  affectedAgents: AgentKey[];
  preservedAgents: AgentKey[];
  startup: StartupRecord;
  agents: AgentRunRecord[];
  report: CoordinatorReport | null;
}): void {
  const now = new Date().toISOString();
  const score = input.report ? input.report.startupValidationScore.overallScore : null;
  db.prepare(
    `INSERT INTO startup_versions (
      id, startup_id, version_number, change_summary,
      changed_fields_json, affected_agents_json, preserved_agents_json,
      validation_score, snapshot_startup_json, snapshot_agents_json, snapshot_report_json,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(startup_id, version_number) DO UPDATE SET
      change_summary = excluded.change_summary,
      changed_fields_json = excluded.changed_fields_json,
      affected_agents_json = excluded.affected_agents_json,
      preserved_agents_json = excluded.preserved_agents_json,
      validation_score = excluded.validation_score,
      snapshot_startup_json = excluded.snapshot_startup_json,
      snapshot_agents_json = excluded.snapshot_agents_json,
      snapshot_report_json = excluded.snapshot_report_json,
      created_at = excluded.created_at`
  ).run(
    `${input.startupId}_v${input.versionNumber}`,
    input.startupId,
    input.versionNumber,
    input.changeSummary,
    JSON.stringify(input.changedFields),
    JSON.stringify(input.affectedAgents),
    JSON.stringify(input.preservedAgents),
    score,
    JSON.stringify(input.startup),
    JSON.stringify(input.agents),
    input.report ? JSON.stringify(input.report) : null,
    now
  );
}

export function listStartupVersions(startupId: string): StartupVersionSummary[] {
  const rows = db
    .prepare(
      `SELECT version_number, change_summary, changed_fields_json, affected_agents_json,
              preserved_agents_json, validation_score, created_at
       FROM startup_versions
       WHERE startup_id = ?
       ORDER BY version_number DESC`
    )
    .all(startupId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    versionNumber: Number(row.version_number),
    changeSummary: String(row.change_summary ?? ""),
    changedFields: parseJsonSafe<FieldDiff[]>(row.changed_fields_json) ?? [],
    affectedAgents: parseJsonSafe<AgentKey[]>(row.affected_agents_json) ?? [],
    preservedAgents: parseJsonSafe<AgentKey[]>(row.preserved_agents_json) ?? [],
    validationScore:
      row.validation_score !== null && row.validation_score !== undefined
        ? Number(row.validation_score)
        : null,
    createdAt: String(row.created_at),
  }));
}

export function getStartupVersionSnapshot(
  startupId: string,
  versionNumber: number
): StartupVersionSnapshot | null {
  const row = db
    .prepare(
      `SELECT * FROM startup_versions WHERE startup_id = ? AND version_number = ?`
    )
    .get(startupId, versionNumber) as Record<string, unknown> | undefined;

  if (!row) return null;
  const startup = parseJsonSafe<StartupRecord>(row.snapshot_startup_json);
  const agents = parseJsonSafe<AgentRunRecord[]>(row.snapshot_agents_json) ?? [];
  const report = parseJsonSafe<CoordinatorReport>(row.snapshot_report_json);
  if (!startup) return null;

  return {
    versionNumber: Number(row.version_number),
    changeSummary: String(row.change_summary ?? ""),
    changedFields: parseJsonSafe<FieldDiff[]>(row.changed_fields_json) ?? [],
    affectedAgents: parseJsonSafe<AgentKey[]>(row.affected_agents_json) ?? [],
    preservedAgents: parseJsonSafe<AgentKey[]>(row.preserved_agents_json) ?? [],
    validationScore:
      row.validation_score !== null && row.validation_score !== undefined
        ? Number(row.validation_score)
        : null,
    createdAt: String(row.created_at),
    startup,
    agents,
    report,
  };
}

export function deleteStartupById(startupId: string): boolean {
  const result = db.prepare(`DELETE FROM startups WHERE id = ?`).run(startupId);
  return Number(result.changes) > 0;
}
