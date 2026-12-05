import { verifySessionToken } from "./_auth";
import { VISUALDB_KV_NAMESPACE_ID, getVisualProjects, saveVisualProjects, VisualProjectRecord } from "./_store";

export type AprgitChangeStatus = "pending" | "reviewed" | "approved" | "rejected" | "uploaded";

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
  title: string;
  description?: string;
  branch: string;
  commitSha?: string;
  status: AprgitChangeStatus;
  rejectionComment?: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  uploadedAt?: string;
  uploadedCommitSha?: string;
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

async function kvGet<T>(key: string, fallback: T, env?: Record<string, any>): Promise<T> {
  const { accountId, token } = getCreds(env);
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${VISUALDB_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, { method: "GET", headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return fallback;
  if (!res.ok) throw new Error(`KV read error (${res.status}) for ${key}`);
  const text = await res.text();
  if (!text) return fallback;
  try { return JSON.parse(text) as T; } catch { return fallback; }
}

async function kvPut<T>(key: string, value: T, env?: Record<string, any>): Promise<void> {
  const { accountId, token } = getCreds(env);
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${VISUALDB_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "text/plain; charset=utf-8" },
    body: JSON.stringify(value)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`KV write error (${res.status}): ${errText}`);
  }
}

export function aprgitCorsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Aprgit-Key",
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
  const existing = await kvGet<AprgitApiKeyRecord | null>("aprgit:api-key", null, env);
  if (existing?.key) return existing;
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const key = `apr_${Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  const created = { key, createdAt: new Date().toISOString() };
  await kvPut("aprgit:api-key", created, env);
  return created;
}

export async function rotateAprgitApiKey(env?: Record<string, any>): Promise<AprgitApiKeyRecord> {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const key = `apr_${Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  const next = { key, createdAt: new Date().toISOString() };
  await kvPut("aprgit:api-key", next, env);
  return next;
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
    const stored = await kvGet<AprgitApiKeyRecord | null>("aprgit:api-key", null, context.env).catch(() => null);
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
  return kvGet<Record<string, AprgitProjectConfig>>("aprgit:projects-meta", {}, env);
}

export async function saveAprgitProjectsMeta(meta: Record<string, AprgitProjectConfig>, env?: Record<string, any>): Promise<void> {
  await kvPut("aprgit:projects-meta", meta, env);
}

export async function getAprgitChanges(projectId: string, env?: Record<string, any>): Promise<AprgitChangeItem[]> {
  if (!projectId) return [];
  return kvGet<AprgitChangeItem[]>(`aprgit:changes:${projectId}`, [], env);
}

export async function saveAprgitChanges(projectId: string, items: AprgitChangeItem[], env?: Record<string, any>): Promise<void> {
  await kvPut(`aprgit:changes:${projectId}`, items, env);
}

export { getVisualProjects, saveVisualProjects };
export type { VisualProjectRecord };
