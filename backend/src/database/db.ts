import pg from "pg";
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

const { Pool } = pg;

if (!config.databaseUrl) {
  throw new Error(
    "DATABASE_URL is not configured. Set DATABASE_URL in .env to your Supabase PostgreSQL connection string."
  );
}

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
  keepAlive: true,
});

pool.on("error", (err) => {
  console.error("[PG Pool] Unexpected idle client error:", err.message);
});

const TRANSIENT_PG_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "57P01",
  "57P02",
  "57P03",
]);

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  if (e.code && TRANSIENT_PG_CODES.has(e.code)) return true;
  const msg = (e.message || "").toLowerCase();
  return (
    msg.includes("getaddrinfo") ||
    msg.includes("connection terminated") ||
    msg.includes("connection reset") ||
    msg.includes("timeout expired")
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function dbQuery<R extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<pg.QueryResult<R>> {
  const maxAttempts = 4;
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await pool.query<R>(text, params);
    } catch (err) {
      lastErr = err;
      if (!isTransientDbError(err) || attempt === maxAttempts - 1) {
        throw err;
      }
      const delayMs = 300 * Math.pow(2, attempt);
      console.warn(
        `[PG Retry] Transient DB error (${(err as { code?: string }).code || "network"}), retrying in ${delayMs}ms (${attempt + 1}/${maxAttempts - 1})...`
      );
      await sleep(delayMs);
    }
  }
  throw lastErr;
}

async function dbConnect(): Promise<pg.PoolClient> {
  const maxAttempts = 4;
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await pool.connect();
    } catch (err) {
      lastErr = err;
      if (!isTransientDbError(err) || attempt === maxAttempts - 1) {
        throw err;
      }
      const delayMs = 300 * Math.pow(2, attempt);
      console.warn(
        `[PG Retry] Transient DB connect error (${(err as { code?: string }).code || "network"}), retrying in ${delayMs}ms (${attempt + 1}/${maxAttempts - 1})...`
      );
      await sleep(delayMs);
    }
  }
  throw lastErr;
}

export async function initDatabase(): Promise<void> {
  await dbQuery(`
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
      validation_score DOUBLE PRECISION NOT NULL,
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
      validation_score DOUBLE PRECISION,
      snapshot_startup_json TEXT NOT NULL,
      snapshot_agents_json TEXT NOT NULL,
      snapshot_report_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (startup_id) REFERENCES startups(id) ON DELETE CASCADE,
      UNIQUE(startup_id, version_number)
    );
  `);
}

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

export async function createStartupRecord(input: {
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
}): Promise<StartupRecord> {
  const now = new Date().toISOString();
  const client = await dbConnect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO startups (
        id, idea, industry, target_location, budget, target_customer,
        pricing, business_model, products_and_services, selected_agent, current_version,
        status, coordinator_status, coordinator_stage, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 1, 'pending', 'Queued for analysis', 'queued', $11, $12)`,
      [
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
        now,
      ]
    );

    const keysToSeed: readonly AgentKey[] =
      input.selectedAgent === "coordinator" ? AGENT_KEYS : [input.selectedAgent];

    for (const key of keysToSeed) {
      await client.query(
        `INSERT INTO agent_runs (id, startup_id, agent_key, agent_name, status, attempt_count)
         VALUES ($1, $2, $3, $4, 'pending', 0)`,
        [`${input.id}_${key}`, input.id, key, AGENT_LABELS[key]]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return (await getStartupById(input.id))!;
}

export async function getStartupById(startupId: string): Promise<StartupRecord | null> {
  const { rows } = await dbQuery(`SELECT * FROM startups WHERE id = $1`, [startupId]);
  return rows[0] ? mapStartupRow(rows[0]) : null;
}

export async function listStartups(
  limit = 20
): Promise<Array<StartupRecord & { validationScore: number | null }>> {
  const { rows } = await dbQuery(
    `SELECT s.*, r.validation_score
     FROM startups s
     LEFT JOIN final_reports r ON r.startup_id = s.id
     ORDER BY s.updated_at DESC
     LIMIT $1`,
    [limit]
  );

  return rows.map((row) => ({
    ...mapStartupRow(row),
    validationScore:
      row.validation_score !== null && row.validation_score !== undefined
        ? Number(row.validation_score)
        : null,
  }));
}

export async function updateStartupState(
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
): Promise<void> {
  const existing = await getStartupById(startupId);
  if (!existing) return;

  const now = new Date().toISOString();
  await dbQuery(
    `UPDATE startups
     SET idea = $1,
         industry = $2,
         target_location = $3,
         budget = $4,
         target_customer = $5,
         pricing = $6,
         business_model = $7,
         products_and_services = $8,
         current_version = $9,
         status = $10,
         coordinator_status = $11,
         coordinator_stage = $12,
         brief_json = $13,
         error_message = $14,
         updated_at = $15
     WHERE id = $16`,
    [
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
      startupId,
    ]
  );
}

export async function ensureAgentRunRow(startupId: string, agentKey: AgentKey): Promise<void> {
  await dbQuery(
    `INSERT INTO agent_runs (id, startup_id, agent_key, agent_name, status, attempt_count)
     VALUES ($1, $2, $3, $4, 'pending', 0)
     ON CONFLICT (startup_id, agent_key) DO NOTHING`,
    [`${startupId}_${agentKey}`, startupId, agentKey, AGENT_LABELS[agentKey]]
  );
}

export async function updateAgentRun(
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
): Promise<void> {
  const { rows } = await dbQuery(
    `SELECT * FROM agent_runs WHERE startup_id = $1 AND agent_key = $2`,
    [startupId, agentKey]
  );
  const current = rows[0] as Record<string, unknown> | undefined;
  if (!current) return;

  await dbQuery(
    `UPDATE agent_runs
     SET status = $1,
         attempt_count = $2,
         output_json = $3,
         markdown_report = $4,
         error_message = $5,
         started_at = $6,
         completed_at = $7
     WHERE startup_id = $8 AND agent_key = $9`,
    [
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
      agentKey,
    ]
  );
}

export async function getAgentRunsByStartupId(startupId: string): Promise<AgentRunRecord[]> {
  const { rows } = await dbQuery(`SELECT * FROM agent_runs WHERE startup_id = $1`, [startupId]);

  const orderMap = new Map<AgentKey, number>(AGENT_KEYS.map((k, idx) => [k, idx]));
  return rows
    .map(mapAgentRow)
    .sort((a, b) => (orderMap.get(a.agentKey) ?? 99) - (orderMap.get(b.agentKey) ?? 99));
}

export async function saveFinalReport(
  startupId: string,
  report: CoordinatorReport,
  markdownReport?: string | null
): Promise<void> {
  const now = new Date().toISOString();
  await dbQuery(
    `INSERT INTO final_reports (startup_id, report_json, markdown_report, validation_score, created_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT(startup_id) DO UPDATE SET
       report_json = EXCLUDED.report_json,
       markdown_report = EXCLUDED.markdown_report,
       validation_score = EXCLUDED.validation_score,
       created_at = EXCLUDED.created_at`,
    [
      startupId,
      JSON.stringify(report),
      markdownReport ?? null,
      report.startupValidationScore.overallScore,
      now,
    ]
  );
}

export async function getFinalReportByStartupId(
  startupId: string
): Promise<CoordinatorReport | null> {
  const { rows } = await dbQuery(
    `SELECT report_json FROM final_reports WHERE startup_id = $1`,
    [startupId]
  );
  const row = rows[0] as { report_json?: string } | undefined;
  if (!row?.report_json) return null;
  return parseJsonSafe<CoordinatorReport>(row.report_json);
}

export async function getFinalReportMarkdownByStartupId(
  startupId: string
): Promise<string | null> {
  const { rows } = await dbQuery(
    `SELECT markdown_report FROM final_reports WHERE startup_id = $1`,
    [startupId]
  );
  const row = rows[0] as { markdown_report?: string } | undefined;
  return typeof row?.markdown_report === "string" ? row.markdown_report : null;
}

export async function saveStartupVersion(input: {
  startupId: string;
  versionNumber: number;
  changeSummary: string;
  changedFields: FieldDiff[];
  affectedAgents: AgentKey[];
  preservedAgents: AgentKey[];
  startup: StartupRecord;
  agents: AgentRunRecord[];
  report: CoordinatorReport | null;
}): Promise<void> {
  const now = new Date().toISOString();
  const score = input.report ? input.report.startupValidationScore.overallScore : null;
  await dbQuery(
    `INSERT INTO startup_versions (
      id, startup_id, version_number, change_summary,
      changed_fields_json, affected_agents_json, preserved_agents_json,
      validation_score, snapshot_startup_json, snapshot_agents_json, snapshot_report_json,
      created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    ON CONFLICT(startup_id, version_number) DO UPDATE SET
      change_summary = EXCLUDED.change_summary,
      changed_fields_json = EXCLUDED.changed_fields_json,
      affected_agents_json = EXCLUDED.affected_agents_json,
      preserved_agents_json = EXCLUDED.preserved_agents_json,
      validation_score = EXCLUDED.validation_score,
      snapshot_startup_json = EXCLUDED.snapshot_startup_json,
      snapshot_agents_json = EXCLUDED.snapshot_agents_json,
      snapshot_report_json = EXCLUDED.snapshot_report_json,
      created_at = EXCLUDED.created_at`,
    [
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
      now,
    ]
  );
}

export async function listStartupVersions(startupId: string): Promise<StartupVersionSummary[]> {
  const { rows } = await dbQuery(
    `SELECT version_number, change_summary, changed_fields_json, affected_agents_json,
            preserved_agents_json, validation_score, created_at
     FROM startup_versions
     WHERE startup_id = $1
     ORDER BY version_number DESC`,
    [startupId]
  );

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

export async function getStartupVersionSnapshot(
  startupId: string,
  versionNumber: number
): Promise<StartupVersionSnapshot | null> {
  const { rows } = await dbQuery(
    `SELECT * FROM startup_versions WHERE startup_id = $1 AND version_number = $2`,
    [startupId, versionNumber]
  );
  const row = rows[0] as Record<string, unknown> | undefined;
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

export async function deleteStartupById(startupId: string): Promise<boolean> {
  const result = await dbQuery(`DELETE FROM startups WHERE id = $1`, [startupId]);
  return (result.rowCount ?? 0) > 0;
}
