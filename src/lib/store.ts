import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Report } from "./engine";
import type { Lead, WorkloadLine } from "./schema";

/**
 * Storage adapter.
 * Production: Supabase (Postgres) via its REST API with the service-role
 * key, server-side only. Tables (see ARCHITECTURE.md for SQL):
 *   reports(id text pk, payload jsonb, created_at timestamptz)
 *   leads(id text pk, payload jsonb, created_at timestamptz)
 * Local dev without Supabase env vars: JSON files under .data/ so the full
 * flow (including share links) works on a laptop. That fallback is NOT
 * used when Supabase is configured, and is unsuitable for serverless
 * production because the filesystem is ephemeral there.
 */

export interface StoredReport {
  id: string;
  createdAt: string;
  lines: WorkloadLine[];
  report: Report;
}

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const usingSupabase = Boolean(supabaseUrl && supabaseKey);

async function supabaseInsert(table: string, id: string, payload: unknown): Promise<void> {
  const res = await fetch(`${supabaseUrl}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: supabaseKey as string,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ id, payload }),
  });
  if (!res.ok) throw new Error(`Supabase insert into ${table} failed: ${res.status}`);
}

async function supabaseSelect(table: string, id: string): Promise<unknown | null> {
  const res = await fetch(
    `${supabaseUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}&select=payload`,
    {
      headers: {
        apikey: supabaseKey as string,
        Authorization: `Bearer ${supabaseKey}`,
      },
      cache: "no-store",
    },
  );
  if (!res.ok) throw new Error(`Supabase select from ${table} failed: ${res.status}`);
  const rows = (await res.json()) as Array<{ payload: unknown }>;
  return rows[0]?.payload ?? null;
}

// ---- local file fallback (dev only) ----
const dataDir = path.join(process.cwd(), ".data");

async function fileReadAll<T>(name: string): Promise<Record<string, T>> {
  try {
    const raw = await readFile(path.join(dataDir, name), "utf8");
    return JSON.parse(raw) as Record<string, T>;
  } catch {
    return {};
  }
}

async function fileWriteAll(name: string, data: unknown): Promise<void> {
  await mkdir(dataDir, { recursive: true });
  await writeFile(path.join(dataDir, name), JSON.stringify(data, null, 2), "utf8");
}

export async function saveReport(
  lines: WorkloadLine[],
  report: Report,
): Promise<StoredReport> {
  // Public payload deliberately contains no email/company — leads are separate.
  const stored: StoredReport = {
    id: randomUUID().slice(0, 8),
    createdAt: new Date().toISOString(),
    lines: lines.map((line) => {
      const copy = { ...line };
      delete copy.inferredFields;
      return copy;
    }),
    report,
  };
  if (usingSupabase) {
    await supabaseInsert("reports", stored.id, stored);
  } else {
    const all = await fileReadAll<StoredReport>("reports.json");
    all[stored.id] = stored;
    await fileWriteAll("reports.json", all);
  }
  return stored;
}

export async function getReport(id: string): Promise<StoredReport | null> {
  if (!/^[a-zA-Z0-9-]{4,64}$/.test(id)) return null;
  if (usingSupabase) {
    return (await supabaseSelect("reports", id)) as StoredReport | null;
  }
  const all = await fileReadAll<StoredReport>("reports.json");
  return all[id] ?? null;
}

export async function saveLead(lead: Lead): Promise<string> {
  const id = randomUUID();
  const payload = { ...lead, createdAt: new Date().toISOString() };
  if (usingSupabase) {
    await supabaseInsert("leads", id, payload);
  } else {
    const all = await fileReadAll<unknown>("leads.json");
    all[id] = payload;
    await fileWriteAll("leads.json", all);
  }
  return id;
}
