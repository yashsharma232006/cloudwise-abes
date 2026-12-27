import { Pool } from "pg";
import type { CloudWiseEstimate } from "./cloudwise/engine";
import type { WorkloadInput } from "./cloudwise/schema";

export interface SavedScenarioRecord {
  id: string;
  name: string;
  description: string;
  workload: WorkloadInput;
  estimate: CloudWiseEstimate;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

declare global {
  var __cloudwisePgPool: Pool | undefined;
  var __cloudwiseSchemaReady: Promise<void> | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function getPool(): Pool {
  if (!isDatabaseConfigured()) {
    throw new Error(
      "DATABASE_URL is not configured. Connect a free Neon or Supabase PostgreSQL database in environment variables."
    );
  }

  if (!global.__cloudwisePgPool) {
    const connectionString = process.env.DATABASE_URL!;
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");

    global.__cloudwisePgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }

  return global.__cloudwisePgPool;
}

export async function ensureSchema(): Promise<void> {
  if (!global.__cloudwiseSchemaReady) {
    global.__cloudwiseSchemaReady = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS scenarios (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          workload JSONB NOT NULL,
          estimate JSONB NOT NULL,
          created_by TEXT NOT NULL DEFAULT 'guest',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
        ON scenarios (created_at DESC);
      `);
    })().catch((err) => {
      // Allow retrying on transient cold-start errors
      global.__cloudwiseSchemaReady = undefined;
      throw err;
    });
  }

  await global.__cloudwiseSchemaReady;
}

function mapRow(row: {
  id: string;
  name: string;
  description: string;
  workload: WorkloadInput;
  estimate: CloudWiseEstimate;
  created_by: string;
  created_at: Date | string;
  updated_at: Date | string;
}): SavedScenarioRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    workload: row.workload,
    estimate: row.estimate,
    createdBy: row.created_by,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export async function listScenarios(limit = 100): Promise<SavedScenarioRecord[]> {
  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(
    `SELECT id, name, description, workload, estimate, created_by, created_at, updated_at
     FROM scenarios
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows.map(mapRow);
}

export async function getScenarioById(
  id: string
): Promise<SavedScenarioRecord | null> {
  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(
    `SELECT id, name, description, workload, estimate, created_by, created_at, updated_at
     FROM scenarios
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  if (res.rowCount === 0) return null;
  return mapRow(res.rows[0]);
}

export async function insertScenario(input: {
  id: string;
  name: string;
  description: string;
  workload: WorkloadInput;
  estimate: CloudWiseEstimate;
  createdBy: string;
}): Promise<SavedScenarioRecord> {
  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(
    `INSERT INTO scenarios (id, name, description, workload, estimate, created_by)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)
     RETURNING id, name, description, workload, estimate, created_by, created_at, updated_at`,
    [
      input.id,
      input.name,
      input.description,
      JSON.stringify(input.workload),
      JSON.stringify(input.estimate),
      input.createdBy,
    ]
  );
  return mapRow(res.rows[0]);
}

export async function deleteScenarioById(id: string): Promise<boolean> {
  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(`DELETE FROM scenarios WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}
