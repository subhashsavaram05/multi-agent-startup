import { DatabaseSync } from "node:sqlite";
import { config } from "../config.ts";
import {
  AGENT_KEYS,
  AGENT_LABELS,
  type AgentKey,
  type AgentRunRecord,
  type CoordinatorReport,
  type StartupBrief,
  type StartupRecord,
} from "../schemas/startup.ts";

export interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionWithUserRow {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  user: UserRow;
}

const db = new DatabaseSync(config.databasePath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS startups (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    idea TEXT NOT NULL,
    industry TEXT NOT NULL DEFAULT '',
    target_location TEXT NOT NULL DEFAULT '',
    budget TEXT NOT NULL DEFAULT '',
    target_customer TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    coordinator_status TEXT NOT NULL DEFAULT 'Initialized',
    coordinator_stage TEXT NOT NULL DEFAULT 'queued',
    brief_json TEXT,
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT PRIMARY KEY,
    startup_id TEXT NOT NULL,
    agent_key TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    output_json TEXT,
    error_message TEXT,
    started_at TEXT,
    completed_at TEXT,
    FOREIGN KEY (startup_id) REFERENCES startups(id) ON DELETE CASCADE,
    UNIQUE(startup_id, agent_key)
  );

  CREATE TABLE IF NOT EXISTS final_reports (
    startup_id TEXT PRIMARY KEY,
    report_json TEXT NOT NULL,
    validation_score REAL NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (startup_id) REFERENCES startups(id) ON DELETE CASCADE
  );
`);

// Idempotent migration for pre-existing SQLite databases created before user accounts
const startupColumns = db.prepare(`PRAGMA table_info(startups)`).all() as Array<{ name: string }>;
if (!startupColumns.some((col) => col.name === "user_id")) {
  db.exec(`ALTER TABLE startups ADD COLUMN user_id TEXT`);
}
db.exec(`CREATE INDEX IF NOT EXISTS idx_startups_user_id ON startups(user_id)`);

function parseJsonSafe<T>(raw: unknown): T | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function mapUserRow(row: Record<string, unknown>): UserRow {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    role: String(row.role ?? ""),
    passwordHash: String(row.password_hash),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapStartupRow(row: Record<string, unknown>): StartupRecord {
  return {
    id: String(row.id),
    idea: String(row.idea),
    industry: String(row.industry ?? ""),
    targetLocation: String(row.target_location ?? ""),
    budget: String(row.budget ?? ""),
    targetCustomer: String(row.target_customer ?? ""),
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
    errorMessage: row.error_message ? String(row.error_message) : null,
    startedAt: row.started_at ? String(row.started_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
  };
}

// --- Users & Sessions ---

export function createUser(input: {
  id: string;
  fullName: string;
  email: string;
  role: string;
  passwordHash: string;
}): UserRow {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, full_name, email, role, password_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(input.id, input.fullName, input.email, input.role, input.passwordHash, now, now);

  return getUserById(input.id)!;
}

export function getUserByEmail(email: string): UserRow | null {
  const row = db
    .prepare(`SELECT * FROM users WHERE email = ?`)
    .get(email) as Record<string, unknown> | undefined;
  return row ? mapUserRow(row) : null;
}

export function getUserById(userId: string): UserRow | null {
  const row = db
    .prepare(`SELECT * FROM users WHERE id = ?`)
    .get(userId) as Record<string, unknown> | undefined;
  return row ? mapUserRow(row) : null;
}

export function createSession(input: {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
     VALUES (?, ?, ?, ?)`
  ).run(input.tokenHash, input.userId, now, input.expiresAt);
}

export function getSessionWithUser(tokenHash: string): SessionWithUserRow | null {
  const row = db
    .prepare(
      `SELECT
         s.token_hash AS s_token_hash,
         s.user_id AS s_user_id,
         s.expires_at AS s_expires_at,
         u.id,
         u.full_name,
         u.email,
         u.role,
         u.password_hash,
         u.created_at,
         u.updated_at
       FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as Record<string, unknown> | undefined;

  if (!row) return null;
  return {
    tokenHash: String(row.s_token_hash),
    userId: String(row.s_user_id),
    expiresAt: String(row.s_expires_at),
    user: mapUserRow(row),
  };
}

export function deleteSessionByTokenHash(tokenHash: string): void {
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
}

export function pruneExpiredSessions(nowIso: string): void {
  db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).run(nowIso);
}

// --- Startups & Agent Runs ---

export function createStartupRecord(input: {
  id: string;
  userId: string;
  idea: string;
  industry: string;
  targetLocation: string;
  budget: string;
  targetCustomer: string;
}): StartupRecord {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO startups (
      id, user_id, idea, industry, target_location, budget, target_customer,
      status, coordinator_status, coordinator_stage, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'Queued for analysis', 'queued', ?, ?)`
  ).run(
    input.id,
    input.userId,
    input.idea,
    input.industry,
    input.targetLocation,
    input.budget,
    input.targetCustomer,
    now,
    now
  );

  const insertAgent = db.prepare(
    `INSERT INTO agent_runs (id, startup_id, agent_key, agent_name, status, attempt_count)
     VALUES (?, ?, ?, ?, 'pending', 0)`
  );

  for (const key of AGENT_KEYS) {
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

export function getStartupByIdForUser(startupId: string, userId: string): StartupRecord | null {
  const row = db
    .prepare(`SELECT * FROM startups WHERE id = ? AND user_id = ?`)
    .get(startupId, userId) as Record<string, unknown> | undefined;
  return row ? mapStartupRow(row) : null;
}

export function listStartupsForUser(
  userId: string,
  limit = 20
): Array<StartupRecord & { validationScore: number | null }> {
  const rows = db
    .prepare(
      `SELECT s.*, r.validation_score
       FROM startups s
       LEFT JOIN final_reports r ON r.startup_id = s.id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC
       LIMIT ?`
    )
    .all(userId, limit) as Array<Record<string, unknown>>;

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
     SET status = ?,
         coordinator_status = ?,
         coordinator_stage = ?,
         brief_json = ?,
         error_message = ?,
         updated_at = ?
     WHERE id = ?`
  ).run(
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

export function updateAgentRun(
  startupId: string,
  agentKey: AgentKey,
  updates: {
    status: AgentRunRecord["status"];
    attemptCount?: number;
    outputJson?: unknown;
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

export function saveFinalReport(startupId: string, report: CoordinatorReport): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO final_reports (startup_id, report_json, validation_score, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(startup_id) DO UPDATE SET
       report_json = excluded.report_json,
       validation_score = excluded.validation_score,
       created_at = excluded.created_at`
  ).run(startupId, JSON.stringify(report), report.startupValidationScore.overallScore, now);
}

export function getFinalReportByStartupId(startupId: string): CoordinatorReport | null {
  const row = db
    .prepare(`SELECT report_json FROM final_reports WHERE startup_id = ?`)
    .get(startupId) as { report_json?: string } | undefined;

  if (!row?.report_json) return null;
  return parseJsonSafe<CoordinatorReport>(row.report_json);
}

export function deleteStartupByIdForUser(startupId: string, userId: string): boolean {
  const result = db
    .prepare(`DELETE FROM startups WHERE id = ? AND user_id = ?`)
    .run(startupId, userId);
  return Number(result.changes) > 0;
}
