import { verifySessionToken, verifySessionTokenPayload } from "./_auth";
import { getBuiltInAccounts, runD1Sql } from "./_cf";
import { getCustomAccounts, VISUALDB_KV_NAMESPACE_ID, getVisualProjects, saveVisualProjects, VisualProjectRecord } from "./_store";

export const APRGIT_D1_DATABASE_ID = "6470d0e1-c476-41bd-aff5-5763bddd10a0";

export type AprgitChangeStatus = "pending" | "reviewed" | "approved" | "rejected" | "uploaded";
export type AprgitDeployTarget = "vr2" | "v2" | "r2";
export type AprgitDbImpactLevel = "none" | "additive" | "destructive";

export interface AprgitDbImpactSummary {
  level: AprgitDbImpactLevel;
  summary: string;
  items: Array<{ file: string; kind: "additive" | "destructive"; op: string; table?: string; statement: string }>;
  tables?: string[];
  files?: string[];
}

export interface AprgitRollbackMeta {
  accountId?: string;
  zoneId?: string;
  previousMainSha?: string;
  capturedAt?: string;
  pagesDeployments?: Array<{ target?: string; project: string; deploymentId: string; url?: string }>;
  d1Bookmarks?: Array<{ databaseId: string; databaseName?: string; bookmark: string; capturedAt?: string }>;
  preRollbackBookmarks?: Array<{ databaseId: string; bookmark: string; capturedAt: string }>;
}

export interface AprgitProdTarget {
  label: string;
  url: string;
}

export interface AprgitProjectConfig {
  projectId: string;
  previewBranch: string;
  previewUrl: string;
  prodTargets: AprgitProdTarget[];
  githubRepo?: string;
  updatedAt: string;
}

export interface AprgitChangeItem {
  id: string;
  projectId: string;
  parentChangeId?: string | null;
  requestNumber?: number;
  title: string;
  description?: string;
  branch: string;
  commitSha?: string;
  deployTarget?: AprgitDeployTarget;
  agentName?: string;
  status: AprgitChangeStatus;
  rejectionComment?: string;
  createdAt: string;
  updatedAt: string;
  authorEmail?: string;
  clientTimestamp?: string;
  lastActionBy?: string;
  lastActionClientTimestamp?: string;
  reviewedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  approvedByName?: string;
  approvedClientTimestamp?: string;
  rejectedAt?: string;
  uploadedAt?: string;
  uploadedCommitSha?: string;
  dbImpact?: AprgitDbImpactLevel;
  dbImpactSummary?: AprgitDbImpactSummary;
  rollbackMeta?: AprgitRollbackMeta;
  revertedAt?: string;
  revertedBy?: string;
  revertedCommitSha?: string;
}

interface AprgitApiKeyRecord {
  key: string;
  createdAt: string;
}

function getCreds(env?: Record<string, any>) {
  const accountId = env?.CLOUDFLARE_ACCOUNT_ID || env?.CLOUDFLARE_ACCOUNT_ID_GEORGE || "01514e27c0cdd221efd91900be83fb16";
  const token = env?.CLOUDFLARE_API_TOKEN || env?.CLOUDFLARE_API_TOKEN_GEORGE || (typeof atob !== "undefined" ? atob("Y2ZhdF91a093SzJmQnNBYThxUXdqVzV6WDNrSkpSNWpxdFZtRDlLS3BUMFJ0NWI3Nzk0YTM=") : "");
  return { accountId, token };
}

async function kvGetLegacy<T>(key: string, fallback: T, env?: Record<string, any>): Promise<T> {
  const { accountId, token } = getCreds(env);
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${VISUALDB_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, { method: "GET", headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404 || !res.ok) return fallback;
  const text = await res.text();
  if (!text) return fallback;
  try { return JSON.parse(text) as T; } catch { return fallback; }
}

const EXPECTED_CHANGE_COLUMNS: Array<[string, string]> = [
  ["author_email", "TEXT"],
  ["client_timestamp", "TEXT"],
  ["last_action_by", "TEXT"],
  ["last_action_client_timestamp", "TEXT"],
  ["approved_by", "TEXT"],
  ["approved_by_name", "TEXT"],
  ["approved_client_timestamp", "TEXT"],
  ["deploy_target", "TEXT"],
  ["agent_name", "TEXT"],
  ["db_impact", "TEXT"],
  ["db_impact_summary", "TEXT"],
  ["rollback_meta", "TEXT"],
  ["reverted_at", "TEXT"],
  ["reverted_by", "TEXT"],
  ["reverted_commit_sha", "TEXT"]
];

let schemaReady = false;
let schemaPromise: Promise<void> | null = null;
const migratedProjects = new Set<string>();

async function ensureSchema(env?: Record<string, any>): Promise<void> {
  if (schemaReady) return;
  if (schemaPromise) return schemaPromise;

  schemaPromise = (async () => {
    const existing = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `SELECT name FROM pragma_table_info('aprgit_changes')`,
      [],
      env,
      "george"
    ).catch(() => ({ results: [] as any[] }));
    const existingCols = new Set((existing.results || []).map((r: any) => String(r.name)));

    if (existingCols.size > 0) {
      const missing = EXPECTED_CHANGE_COLUMNS.filter(([name]) => !existingCols.has(name));
      for (const [name, type] of missing) {
        await runD1Sql(APRGIT_D1_DATABASE_ID, `ALTER TABLE aprgit_changes ADD COLUMN ${name} ${type}`, [], env, "george").catch(() => {});
      }
      schemaReady = true;
      return;
    }

    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE TABLE IF NOT EXISTS aprgit_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      [],
      env,
      "george"
    );
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE TABLE IF NOT EXISTS aprgit_projects_meta (
        project_id TEXT PRIMARY KEY,
        preview_branch TEXT NOT NULL,
        preview_url TEXT NOT NULL,
        prod_targets TEXT NOT NULL,
        github_repo TEXT,
        updated_at TEXT NOT NULL
      )`,
      [],
      env,
      "george"
    );
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE TABLE IF NOT EXISTS aprgit_changes (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        parent_change_id TEXT,
        title TEXT NOT NULL,
        description TEXT,
        branch TEXT NOT NULL,
        commit_sha TEXT,
        deploy_target TEXT,
        agent_name TEXT,
        status TEXT NOT NULL,
        rejection_comment TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        author_email TEXT,
        client_timestamp TEXT,
        last_action_by TEXT,
        last_action_client_timestamp TEXT,
        reviewed_at TEXT,
        approved_at TEXT,
        approved_by TEXT,
        approved_by_name TEXT,
        approved_client_timestamp TEXT,
        rejected_at TEXT,
        uploaded_at TEXT,
        uploaded_commit_sha TEXT,
        db_impact TEXT,
        db_impact_summary TEXT,
        rollback_meta TEXT,
        reverted_at TEXT,
        reverted_by TEXT,
        reverted_commit_sha TEXT
      )`,
      [],
      env,
      "george"
    );
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE INDEX IF NOT EXISTS idx_aprgit_changes_project ON aprgit_changes(project_id, created_at)`,
      [],
      env,
      "george"
    );
    schemaReady = true;
  })().finally(() => {
    schemaPromise = null;
  });

  return schemaPromise;
}

export async function getSetting(key: string, env?: Record<string, any>): Promise<string | null> {
  await ensureSchema(env);
  const res = await runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT value FROM aprgit_settings WHERE key = ? LIMIT 1`, [key], env, "george");
  return res.results?.[0]?.value ?? null;
}

export async function setSetting(key: string, value: string, env?: Record<string, any>): Promise<void> {
  await ensureSchema(env);
  const now = new Date().toISOString();
  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `INSERT INTO aprgit_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, now],
    env,
    "george"
  );
}

function safeJsonParse<T>(raw?: string | null): T | undefined {
  if (!raw) return undefined;
  try { return JSON.parse(raw) as T; } catch { return undefined; }
}

function rowToChange(r: any): AprgitChangeItem {
  const dbImpactSummary = safeJsonParse<AprgitDbImpactSummary>(r.db_impact_summary);
  const rollbackMeta = safeJsonParse<AprgitRollbackMeta>(r.rollback_meta);
  return {
    id: r.id,
    projectId: r.project_id,
    parentChangeId: r.parent_change_id ?? null,
    ...(r.request_number !== undefined && r.request_number !== null ? { requestNumber: Number(r.request_number) } : {}),
    title: r.title,
    ...(r.description ? { description: r.description } : {}),
    branch: r.branch || "pw",
    ...(r.commit_sha ? { commitSha: r.commit_sha } : {}),
    ...(r.deploy_target ? { deployTarget: r.deploy_target as AprgitDeployTarget } : {}),
    ...(r.agent_name ? { agentName: r.agent_name } : {}),
    status: r.status as AprgitChangeStatus,
    ...(r.rejection_comment ? { rejectionComment: r.rejection_comment } : {}),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    ...(r.author_email ? { authorEmail: r.author_email } : {}),
    ...(r.client_timestamp ? { clientTimestamp: r.client_timestamp } : {}),
    ...(r.last_action_by ? { lastActionBy: r.last_action_by } : {}),
    ...(r.last_action_client_timestamp ? { lastActionClientTimestamp: r.last_action_client_timestamp } : {}),
    ...(r.reviewed_at ? { reviewedAt: r.reviewed_at } : {}),
    ...(r.approved_at ? { approvedAt: r.approved_at } : {}),
    ...(r.approved_by ? { approvedBy: r.approved_by } : {}),
    ...(r.approved_by_name ? { approvedByName: r.approved_by_name } : {}),
    ...(r.approved_client_timestamp ? { approvedClientTimestamp: r.approved_client_timestamp } : {}),
    ...(r.rejected_at ? { rejectedAt: r.rejected_at } : {}),
    ...(r.uploaded_at ? { uploadedAt: r.uploaded_at } : {}),
    ...(r.uploaded_commit_sha ? { uploadedCommitSha: r.uploaded_commit_sha } : {}),
    ...(r.db_impact ? { dbImpact: r.db_impact as AprgitDbImpactLevel } : {}),
    ...(dbImpactSummary ? { dbImpactSummary } : {}),
    ...(rollbackMeta ? { rollbackMeta } : {}),
    ...(r.reverted_at ? { revertedAt: r.reverted_at } : {}),
    ...(r.reverted_by ? { revertedBy: r.reverted_by } : {}),
    ...(r.reverted_commit_sha ? { revertedCommitSha: r.reverted_commit_sha } : {})
  };
}

export function aprgitCorsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Aprgit-Key, X-Aprgit-User",
    "Cache-Control": "no-cache, no-store"
  };
}

export function aprgitJson(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...aprgitCorsHeaders() }
  });
}

export async function getOrCreateAprgitApiKey(env?: Record<string, any>): Promise<AprgitApiKeyRecord> {
  const raw = await getSetting("api-key", env);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as AprgitApiKeyRecord;
      if (parsed?.key) return parsed;
    } catch {}
  }
  const legacy = await kvGetLegacy<AprgitApiKeyRecord | null>("aprgit:api-key", null, env);
  if (legacy?.key) {
    await setSetting("api-key", JSON.stringify(legacy), env);
    return legacy;
  }
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const key = `apr_${Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  const created = { key, createdAt: new Date().toISOString() };
  await setSetting("api-key", JSON.stringify(created), env);
  return created;
}

export async function rotateAprgitApiKey(env?: Record<string, any>): Promise<AprgitApiKeyRecord> {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const key = `apr_${Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  const next = { key, createdAt: new Date().toISOString() };
  await setSetting("api-key", JSON.stringify(next), env);
  return next;
}

export async function resolveAprgitActorEmail(context: any, body?: any): Promise<string | undefined> {
  const fromBody = String(body?.authorEmail || body?.userEmail || "").trim().toLowerCase();
  if (fromBody) return fromBody;
  const fromHeader = String(context.request.headers.get("X-Aprgit-User") || "").trim().toLowerCase();
  if (fromHeader) return fromHeader;
  const fromCf = String(context.request.headers.get("Cf-Access-Authenticated-User-Email") || "").trim().toLowerCase();
  if (fromCf) return fromCf;
  const bearer = context.request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim() || "";
  if (bearer && !bearer.startsWith("apr_")) {
    const payload = await verifySessionTokenPayload(bearer);
    if (payload.email) return payload.email;
  }
  return undefined;
}

export async function resolveAprgitActorName(context: any, body?: any, actorEmail?: string): Promise<string | undefined> {
  const fromBody = String(body?.authorName || body?.actorName || "").trim();
  if (fromBody && !fromBody.includes("@")) return fromBody;
  const cleanEmail = (actorEmail || "").trim().toLowerCase();
  if (cleanEmail) {
    const builtIn = getBuiltInAccounts(context.env).find((a) => a.email.toLowerCase() === cleanEmail);
    if (builtIn?.name) return builtIn.name;
    const custom = await getCustomAccounts(context.env).catch(() => []);
    const customMatch = custom.find((a) => a.email?.toLowerCase() === cleanEmail);
    if (customMatch?.name) return customMatch.name;
  }
  const bearer = context.request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim() || "";
  if (bearer && !bearer.startsWith("apr_")) {
    const payload = await verifySessionTokenPayload(bearer);
    if (payload.user && !payload.user.includes("@")) return payload.user;
  }
  return undefined;
}

export async function authorizeAprgitSessionOnly(context: any): Promise<boolean> {
  const token = context.request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim() || null;
  return verifySessionToken(token);
}

export async function authorizeAprgit(context: any): Promise<boolean> {
  const bearer = context.request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim() || "";
  const apiKeyHeader = (context.request.headers.get("X-Aprgit-Key") || "").trim();
  const candidateKey = apiKeyHeader || (bearer.startsWith("apr_") ? bearer : "");
  if (bearer && !bearer.startsWith("apr_") && (await verifySessionToken(bearer))) return true;
  if (candidateKey) {
    const envKey = String(context.env?.APRGIT_API_KEY || "").trim();
    if (envKey && candidateKey === envKey) return true;
    const stored = await getOrCreateAprgitApiKey(context.env).catch(() => null);
    if (stored?.key && candidateKey === stored.key) return true;
  }
  return false;
}

export function buildDefaultProjectConfig(proj: { id: string; name: string }): AprgitProjectConfig {
  const lower = proj.name.trim().toLowerCase();
  if (lower.includes("byfio")) {
    return {
      projectId: proj.id,
      previewBranch: "pw",
      previewUrl: "https://pw.byfiocr.com",
      prodTargets: [
        { label: "v2", url: "https://byfiocr.com" },
        { label: "r2", url: "https://byfio.byfiocr.com" }
      ],
      githubRepo: "andersjival/byfio",
      updatedAt: new Date().toISOString()
    };
  }
  const slug = lower.replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || "proyecto";
  return {
    projectId: proj.id,
    previewBranch: "pw",
    previewUrl: `https://pw.${slug}.pages.dev`,
    prodTargets: [{ label: "v2", url: `https://${slug}.pages.dev` }],
    updatedAt: new Date().toISOString()
  };
}

export async function getAprgitProjectsMeta(env?: Record<string, any>): Promise<Record<string, AprgitProjectConfig>> {
  let res;
  try {
    res = await runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT * FROM aprgit_projects_meta`, [], env, "george");
  } catch {
    await ensureSchema(env);
    res = await runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT * FROM aprgit_projects_meta`, [], env, "george");
  }
  if (!res.results.length && !(await getSetting("migrated:projects-meta", env))) {
    const legacy = await kvGetLegacy<Record<string, AprgitProjectConfig>>("aprgit:projects-meta", {}, env);
    for (const [pid, cfg] of Object.entries(legacy)) {
      await upsertAprgitProjectMeta({ ...cfg, projectId: pid }, env);
    }
    await setSetting("migrated:projects-meta", "1", env);
    return legacy;
  }
  const map: Record<string, AprgitProjectConfig> = {};
  for (const r of res.results) {
    let prodTargets: AprgitProdTarget[] = [];
    try { prodTargets = JSON.parse(r.prod_targets || "[]"); } catch {}
    map[r.project_id] = {
      projectId: r.project_id,
      previewBranch: r.preview_branch,
      previewUrl: r.preview_url,
      prodTargets,
      ...(r.github_repo ? { githubRepo: r.github_repo } : {}),
      updatedAt: r.updated_at
    };
  }
  return map;
}

export async function upsertAprgitProjectMeta(cfg: AprgitProjectConfig, env?: Record<string, any>): Promise<void> {
  await ensureSchema(env);
  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `INSERT INTO aprgit_projects_meta (project_id, preview_branch, preview_url, prod_targets, github_repo, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(project_id) DO UPDATE SET
       preview_branch = excluded.preview_branch,
       preview_url = excluded.preview_url,
       prod_targets = excluded.prod_targets,
       github_repo = excluded.github_repo,
       updated_at = excluded.updated_at`,
    [
      cfg.projectId,
      cfg.previewBranch,
      cfg.previewUrl,
      JSON.stringify(cfg.prodTargets || []),
      cfg.githubRepo || null,
      cfg.updatedAt
    ],
    env,
    "george"
  );
}

async function migrateProjectChangesIfNeeded(projectId: string, env?: Record<string, any>): Promise<void> {
  if (migratedProjects.has(projectId)) return;
  const flagKey = `migrated:changes:${projectId}`;
  if (await getSetting(flagKey, env)) {
    migratedProjects.add(projectId);
    return;
  }
  const legacy = await kvGetLegacy<AprgitChangeItem[]>(`aprgit:changes:${projectId}`, [], env);
  for (const it of legacy) {
    await insertAprgitChange({ ...it, projectId }, env);
  }
  await setSetting(flagKey, "1", env);
  migratedProjects.add(projectId);
}

export async function getAprgitChanges(projectId: string, env?: Record<string, any>): Promise<AprgitChangeItem[]> {
  if (!projectId) return [];
  let res;
  try {
    res = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `SELECT * FROM aprgit_changes WHERE project_id = ? ORDER BY created_at ASC`,
      [projectId],
      env,
      "george"
    );
  } catch {
    await ensureSchema(env);
    await migrateProjectChangesIfNeeded(projectId, env);
    res = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `SELECT * FROM aprgit_changes WHERE project_id = ? ORDER BY created_at ASC`,
      [projectId],
      env,
      "george"
    );
  }
  if (!res.results.length && !migratedProjects.has(projectId)) {
    await migrateProjectChangesIfNeeded(projectId, env);
    res = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `SELECT * FROM aprgit_changes WHERE project_id = ? ORDER BY created_at ASC`,
      [projectId],
      env,
      "george"
    );
  }
  return res.results.map(rowToChange);
}

export interface AprgitChangesPageOptions {
  page: number;
  limit: number;
  status?: string;
  author?: string;
  fallbackEmail?: string;
}

export interface AprgitChangesPageResult {
  items: AprgitChangeItem[];
  counts: { pending: number; reviewed: number; approved: number; rejected: number; uploaded: number; total: number };
  userCounts: Array<{ email: string; count: number }>;
  filteredTotal: number;
}

export async function getAprgitChangesPage(
  projectId: string,
  opts: AprgitChangesPageOptions,
  env?: Record<string, any>
): Promise<AprgitChangesPageResult> {
  const emptyCounts = { pending: 0, reviewed: 0, approved: 0, rejected: 0, uploaded: 0, total: 0 };
  if (!projectId) return { items: [], counts: emptyCounts, userCounts: [], filteredTotal: 0 };

  const runQueries = async (pageNum: number) => {
    const outerFilters: string[] = [];
    const filterParams: any[] = [];
    if (opts.status) {
      outerFilters.push("status = ?");
      filterParams.push(opts.status);
    }
    if (opts.author) {
      const cleanAuthor = opts.author.trim().toLowerCase();
      const fb = (opts.fallbackEmail || "").trim().toLowerCase();
      if (fb && cleanAuthor === fb) {
        outerFilters.push("(LOWER(author_email) = ? OR author_email IS NULL OR author_email = '')");
      } else {
        outerFilters.push("LOWER(author_email) = ?");
      }
      filterParams.push(cleanAuthor);
    }
    const outerWhere = outerFilters.length ? `WHERE ${outerFilters.join(" AND ")}` : "";
    const offset = Math.max(0, pageNum - 1) * opts.limit;

    const pageSql = `WITH numbered AS (
      SELECT *, ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS request_number
      FROM aprgit_changes
      WHERE project_id = ?
    )
    SELECT * FROM numbered
    ${outerWhere}
    ORDER BY created_at DESC, id DESC
    LIMIT ? OFFSET ?`;

    const statusSql = `SELECT status, COUNT(*) as cnt FROM aprgit_changes WHERE project_id = ? GROUP BY status`;
    const fbEmail = (opts.fallbackEmail || "").trim().toLowerCase();
    const userSql = fbEmail
      ? `SELECT COALESCE(NULLIF(LOWER(author_email), ''), ?) AS author_key, COUNT(*) as cnt
         FROM aprgit_changes WHERE project_id = ? GROUP BY author_key ORDER BY cnt DESC, author_key ASC`
      : `SELECT LOWER(author_email) AS author_key, COUNT(*) as cnt
         FROM aprgit_changes WHERE project_id = ? AND author_email IS NOT NULL AND author_email != ''
         GROUP BY author_key ORDER BY cnt DESC, author_key ASC`;
    const userParams = fbEmail ? [fbEmail, projectId] : [projectId];

    const needFilteredCount = Boolean(opts.author);
    const filteredCountPromise = needFilteredCount
      ? runD1Sql(
          APRGIT_D1_DATABASE_ID,
          `SELECT COUNT(*) as cnt FROM aprgit_changes WHERE project_id = ?${outerFilters.length ? ` AND ${outerFilters.join(" AND ")}` : ""}`,
          [projectId, ...filterParams],
          env,
          "george"
        )
      : Promise.resolve(null);

    return Promise.all([
      runD1Sql(APRGIT_D1_DATABASE_ID, pageSql, [projectId, ...filterParams, opts.limit, offset], env, "george"),
      runD1Sql(APRGIT_D1_DATABASE_ID, statusSql, [projectId], env, "george"),
      runD1Sql(APRGIT_D1_DATABASE_ID, userSql, userParams, env, "george"),
      filteredCountPromise
    ]);
  };

  let [pageRes, statusRes, userRes, filteredRes] = await runQueries(opts.page).catch(async () => {
    await ensureSchema(env);
    await migrateProjectChangesIfNeeded(projectId, env);
    return runQueries(opts.page);
  });

  if (!statusRes.results.length && !migratedProjects.has(projectId)) {
    await migrateProjectChangesIfNeeded(projectId, env);
    [pageRes, statusRes, userRes, filteredRes] = await runQueries(opts.page);
  }

  const counts = { ...emptyCounts };
  for (const r of statusRes.results || []) {
    const st = String(r.status) as AprgitChangeStatus;
    const cnt = Number(r.cnt || 0);
    if (st in counts) (counts as any)[st] += cnt;
    counts.total += cnt;
  }

  const userCounts = (userRes.results || [])
    .filter((r: any) => Boolean(r.author_key))
    .map((r: any) => ({ email: String(r.author_key), count: Number(r.cnt || 0) }));

  const filteredTotal = filteredRes
    ? Number(filteredRes.results?.[0]?.cnt || 0)
    : opts.status && opts.status in counts
      ? (counts as any)[opts.status]
      : counts.total;

  return {
    items: (pageRes.results || []).map(rowToChange),
    counts,
    userCounts,
    filteredTotal
  };
}

export async function insertAprgitChange(item: AprgitChangeItem, env?: Record<string, any>): Promise<void> {
  await ensureSchema(env);
  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `INSERT OR IGNORE INTO aprgit_changes (
      id, project_id, parent_change_id, title, description, branch, commit_sha, deploy_target, agent_name, status,
      rejection_comment, created_at, updated_at, author_email, client_timestamp,
      last_action_by, last_action_client_timestamp, reviewed_at, approved_at, approved_by, approved_by_name, approved_client_timestamp, rejected_at, uploaded_at, uploaded_commit_sha,
      db_impact, db_impact_summary, rollback_meta, reverted_at, reverted_by, reverted_commit_sha
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.id,
      item.projectId,
      item.parentChangeId ?? null,
      item.title,
      item.description ?? null,
      item.branch || "pw",
      item.commitSha ?? null,
      item.deployTarget ?? null,
      item.agentName ?? null,
      item.status,
      item.rejectionComment ?? null,
      item.createdAt,
      item.updatedAt,
      item.authorEmail ?? null,
      item.clientTimestamp ?? null,
      item.lastActionBy ?? null,
      item.lastActionClientTimestamp ?? null,
      item.reviewedAt ?? null,
      item.approvedAt ?? null,
      item.approvedBy ?? null,
      item.approvedByName ?? null,
      item.approvedClientTimestamp ?? null,
      item.rejectedAt ?? null,
      item.uploadedAt ?? null,
      item.uploadedCommitSha ?? null,
      item.dbImpact ?? null,
      item.dbImpactSummary ? JSON.stringify(item.dbImpactSummary) : null,
      item.rollbackMeta ? JSON.stringify(item.rollbackMeta) : null,
      item.revertedAt ?? null,
      item.revertedBy ?? null,
      item.revertedCommitSha ?? null
    ],
    env,
    "george"
  );
}

export async function updateAprgitChangeStatusD1(params: {
  projectId: string;
  id: string;
  status: AprgitChangeStatus;
  rejectionComment?: string;
  uploadedCommitSha?: string;
  actorEmail?: string;
  actorName?: string;
  clientTimestamp?: string;
}, env?: Record<string, any>): Promise<AprgitChangeItem | null> {
  await ensureSchema(env);
  await migrateProjectChangesIfNeeded(params.projectId, env);
  const now = new Date().toISOString();
  const clearApproval = params.status === "pending" || params.status === "reviewed" || params.status === "rejected";
  const res = await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `UPDATE aprgit_changes SET
      status = ?,
      updated_at = ?,
      last_action_by = COALESCE(?, last_action_by),
      last_action_client_timestamp = COALESCE(?, last_action_client_timestamp),
      reviewed_at = CASE WHEN ? = 'reviewed' THEN ? ELSE reviewed_at END,
      approved_at = CASE WHEN ? = 'approved' THEN ? WHEN ? = 1 THEN NULL ELSE approved_at END,
      approved_by = CASE WHEN ? = 'approved' THEN COALESCE(?, approved_by) WHEN ? = 1 THEN NULL ELSE approved_by END,
      approved_by_name = CASE WHEN ? = 'approved' THEN COALESCE(?, approved_by_name) WHEN ? = 1 THEN NULL ELSE approved_by_name END,
      approved_client_timestamp = CASE WHEN ? = 'approved' THEN COALESCE(?, approved_client_timestamp) WHEN ? = 1 THEN NULL ELSE approved_client_timestamp END,
      rejected_at = CASE WHEN ? = 'rejected' THEN ? ELSE rejected_at END,
      rejection_comment = CASE WHEN ? = 'rejected' THEN ? ELSE rejection_comment END,
      uploaded_at = CASE WHEN ? = 'uploaded' THEN ? ELSE uploaded_at END,
      uploaded_commit_sha = CASE WHEN ? = 'uploaded' AND ? IS NOT NULL THEN ? ELSE uploaded_commit_sha END
     WHERE project_id = ? AND id = ?
     RETURNING *`,
    [
      params.status,
      now,
      params.actorEmail ?? null,
      params.clientTimestamp ?? null,
      params.status, now,
      params.status, now, clearApproval ? 1 : 0,
      params.status, params.actorEmail ?? null, clearApproval ? 1 : 0,
      params.status, params.actorName ?? null, clearApproval ? 1 : 0,
      params.status, params.clientTimestamp ?? null, clearApproval ? 1 : 0,
      params.status, now,
      params.status, params.rejectionComment ?? null,
      params.status, now,
      params.status, params.uploadedCommitSha ?? null, params.uploadedCommitSha ?? null,
      params.projectId,
      params.id
    ],
    env,
    "george"
  );
  return res.results?.[0] ? rowToChange(res.results[0]) : null;
}

export async function approveReviewedChangesD1(
  projectId: string,
  actorEmail?: string,
  clientTimestamp?: string,
  env?: Record<string, any>,
  actorName?: string
): Promise<number> {
  await ensureSchema(env);
  await migrateProjectChangesIfNeeded(projectId, env);
  const now = new Date().toISOString();
  const res = await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `UPDATE aprgit_changes SET status = 'approved', approved_at = ?, updated_at = ?,
      approved_by = COALESCE(?, approved_by),
      approved_by_name = COALESCE(?, approved_by_name),
      approved_client_timestamp = COALESCE(?, approved_client_timestamp),
      last_action_by = COALESCE(?, last_action_by),
      last_action_client_timestamp = COALESCE(?, last_action_client_timestamp)
     WHERE project_id = ? AND status = 'reviewed'`,
    [now, now, actorEmail ?? null, actorName ?? null, clientTimestamp ?? null, actorEmail ?? null, clientTimestamp ?? null, projectId],
    env,
    "george"
  );
  return Number(res.meta?.changes || 0);
}

export async function markChangesUploadedD1(
  projectId: string,
  targetIds: string[] | null,
  uploadedSha?: string,
  actorEmail?: string,
  clientTimestamp?: string,
  env?: Record<string, any>,
  rollbackMeta?: AprgitRollbackMeta
): Promise<number> {
  await ensureSchema(env);
  await migrateProjectChangesIfNeeded(projectId, env);
  const now = new Date().toISOString();
  const rollbackJson = rollbackMeta ? JSON.stringify(rollbackMeta) : null;
  if (Array.isArray(targetIds)) {
    if (targetIds.length === 0) return 0;
    const placeholders = targetIds.map(() => "?").join(",");
    const res = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `UPDATE aprgit_changes
       SET status = 'uploaded', uploaded_at = ?, updated_at = ?,
           uploaded_commit_sha = COALESCE(?, uploaded_commit_sha),
           rollback_meta = COALESCE(?, rollback_meta),
           last_action_by = COALESCE(?, last_action_by),
           last_action_client_timestamp = COALESCE(?, last_action_client_timestamp)
       WHERE project_id = ? AND id IN (${placeholders})`,
      [now, now, uploadedSha || null, rollbackJson, actorEmail ?? null, clientTimestamp ?? null, projectId, ...targetIds],
      env,
      "george"
    );
    return Number(res.meta?.changes || 0);
  }
  const res = await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `UPDATE aprgit_changes
     SET status = 'uploaded', uploaded_at = ?, updated_at = ?,
         uploaded_commit_sha = COALESCE(?, uploaded_commit_sha),
         rollback_meta = COALESCE(?, rollback_meta),
         last_action_by = COALESCE(?, last_action_by),
         last_action_client_timestamp = COALESCE(?, last_action_client_timestamp)
     WHERE project_id = ? AND status = 'approved'`,
    [now, now, uploadedSha || null, rollbackJson, actorEmail ?? null, clientTimestamp ?? null, projectId],
    env,
    "george"
  );
  return Number(res.meta?.changes || 0);
}

export async function markChangeRevertedD1(
  params: {
    projectId: string;
    id: string;
    actorEmail?: string;
    clientTimestamp?: string;
    revertedCommitSha?: string;
    rollbackMeta?: AprgitRollbackMeta;
  },
  env?: Record<string, any>
): Promise<AprgitChangeItem | null> {
  await ensureSchema(env);
  const now = new Date().toISOString();
  const res = await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `UPDATE aprgit_changes
     SET reverted_at = COALESCE(reverted_at, ?),
         reverted_by = COALESCE(?, reverted_by),
         reverted_commit_sha = COALESCE(?, reverted_commit_sha),
         rollback_meta = COALESCE(?, rollback_meta),
         last_action_by = COALESCE(?, last_action_by),
         last_action_client_timestamp = COALESCE(?, last_action_client_timestamp),
         updated_at = ?
     WHERE project_id = ? AND id = ?
     RETURNING *`,
    [
      now,
      params.actorEmail ?? null,
      params.revertedCommitSha ?? null,
      params.rollbackMeta ? JSON.stringify(params.rollbackMeta) : null,
      params.actorEmail ?? null,
      params.clientTimestamp ?? null,
      now,
      params.projectId,
      params.id
    ],
    env,
    "george"
  );
  return res.results?.[0] ? rowToChange(res.results[0]) : null;
}

export async function deleteAprgitChangeD1(projectId: string, id: string, env?: Record<string, any>): Promise<void> {
  await ensureSchema(env);
  await migrateProjectChangesIfNeeded(projectId, env);
  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `DELETE FROM aprgit_changes WHERE project_id = ? AND id = ?`,
    [projectId, id],
    env,
    "george"
  );
}

export async function getAllAprgitStatusCounts(
  projectIds: string[],
  env?: Record<string, any>
): Promise<Record<string, { pending: number; reviewed: number; approved: number; rejected: number; uploaded: number; total: number }>> {
  let res;
  try {
    res = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `SELECT project_id, status, COUNT(*) as cnt FROM aprgit_changes GROUP BY project_id, status`,
      [],
      env,
      "george"
    );
  } catch {
    await ensureSchema(env);
    await Promise.all(projectIds.map((pid) => migrateProjectChangesIfNeeded(pid, env)));
    res = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `SELECT project_id, status, COUNT(*) as cnt FROM aprgit_changes GROUP BY project_id, status`,
      [],
      env,
      "george"
    );
  }
  const map: Record<string, { pending: number; reviewed: number; approved: number; rejected: number; uploaded: number; total: number }> = {};
  for (const r of res.results) {
    const pid = String(r.project_id);
    if (!map[pid]) map[pid] = { pending: 0, reviewed: 0, approved: 0, rejected: 0, uploaded: 0, total: 0 };
    const st = String(r.status) as AprgitChangeStatus;
    const cnt = Number(r.cnt || 0);
    if (st in map[pid]) {
      (map[pid] as any)[st] += cnt;
    }
    map[pid].total += cnt;
  }
  return map;
}

export { getVisualProjects, saveVisualProjects };
export type { VisualProjectRecord };
