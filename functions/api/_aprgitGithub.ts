import { getSetting, setSetting } from "./_aprgitStore";

export interface GithubTokenContext {
  token: string;
  source: "app" | "pat";
  tag: string;
}

export interface CachedGithubResult<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  rateLimited?: boolean;
  fromCache?: boolean;
}

export const ghHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "Cache-Control": "no-cache, no-store",
  "User-Agent": "gsoft-aprgit",
  "Content-Type": "application/json"
});

const memAppTokens = new Map<string, { token: string; expMs: number; canActions: boolean }>();
const memRateLimits = new Map<string, number>();

const toB64Url = (buf: Uint8Array) => {
  let bin = "";
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const jsonB64Url = (obj: Record<string, any>) => toB64Url(new TextEncoder().encode(JSON.stringify(obj)));

function derLen(n: number): number[] {
  if (n < 128) return [n];
  if (n < 256) return [0x81, n];
  return [0x82, (n >> 8) & 0xff, n & 0xff];
}

function wrapPkcs1InPkcs8(pkcs1: Uint8Array): Uint8Array {
  const algId = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const octet = [0x04, ...derLen(pkcs1.length), ...pkcs1];
  const body = [0x02, 0x01, 0x00, ...algId, ...octet];
  return new Uint8Array([0x30, ...derLen(body.length), ...body]);
}

function pemToPkcs8Der(pem: string): ArrayBuffer {
  const normalized = pem.replace(/\\n/g, "\n").trim();
  const isPkcs1 = normalized.includes("BEGIN RSA PRIVATE KEY");
  const b64 = normalized.replace(/-----BEGIN [^-]+-----/g, "").replace(/-----END [^-]+-----/g, "").replace(/\s+/g, "");
  const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const der = isPkcs1 ? wrapPkcs1InPkcs8(raw) : raw;
  const copy = new Uint8Array(der.byteLength);
  copy.set(der);
  return copy.buffer;
}

async function createAppJwt(appId: string, privateKeyPem: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${jsonB64Url({ alg: "RS256", typ: "JWT" })}.${jsonB64Url({ iat: now - 60, exp: now + 540, iss: appId })}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToPkcs8Der(privateKeyPem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${toB64Url(new Uint8Array(sig))}`;
}

async function fetchAppInstallationToken(repo: string, appId: string, privateKeyPem: string) {
  const cacheKey = `${appId}:${repo}`;
  const mem = memAppTokens.get(cacheKey);
  if (mem && Date.now() < mem.expMs - 300_000) return mem;

  const jwt = await createAppJwt(appId, privateKeyPem);
  const instRes = await fetch(`https://api.github.com/repos/${repo}/installation`, { headers: ghHeaders(jwt) }).catch(() => null);
  if (!instRes?.ok) return null;
  const inst: any = await instRes.json().catch(() => null);
  if (!inst?.id) return null;

  const tokRes = await fetch(`https://api.github.com/app/installations/${inst.id}/access_tokens`, {
    method: "POST",
    headers: ghHeaders(jwt)
  }).catch(() => null);
  if (!tokRes?.ok) return null;
  const tokData: any = await tokRes.json().catch(() => null);
  if (!tokData?.token) return null;

  const rawExp = Date.parse(String(tokData.expires_at || "")) || Date.now() + 45 * 60_000;
  const actionsPerm = String(tokData.permissions?.actions || "").toLowerCase();
  const canActions = actionsPerm === "write" || actionsPerm === "read";
  const expMs = canActions ? rawExp : Math.min(rawExp, Date.now() + 6 * 60_000);
  const entry = { token: String(tokData.token), expMs, canActions };
  memAppTokens.set(cacheKey, entry);
  return entry;
}

export async function resolveGithubToken(
  repo: string,
  env?: Record<string, any>,
  scope: "actions" | "contents" = "actions"
): Promise<GithubTokenContext | null> {
  const appId = String(env?.APRGIT_BOT_APP_ID || "").trim();
  const appKey = String(env?.APRGIT_BOT_PRIVATE_KEY || "").trim();
  if (appId && appKey && repo.includes("/")) {
    const appTok = await fetchAppInstallationToken(repo, appId, appKey).catch(() => null);
    if (appTok && (scope !== "actions" || appTok.canActions)) {
      return { token: appTok.token, source: "app", tag: `app_${appId}` };
    }
  }
  const pat = String(env?.GITHUB_TOKEN || "").trim();
  return pat ? { token: pat, source: "pat", tag: "pat" } : null;
}

async function isRateLimited(tag: string, env?: Record<string, any>): Promise<boolean> {
  const memUntil = memRateLimits.get(tag) || 0;
  if (Date.now() < memUntil) return true;
  const raw = await getSetting(`gh_rl_until:${tag}`, env).catch(() => null);
  const until = Number(raw || 0);
  if (until > Date.now()) {
    memRateLimits.set(tag, until);
    return true;
  }
  return false;
}

async function markRateLimited(res: Response, tag: string, env?: Record<string, any>) {
  const remaining = res.headers.get("x-ratelimit-remaining");
  if (res.status !== 429 && !(res.status === 403 && remaining === "0")) return false;
  const resetSec = Number(res.headers.get("x-ratelimit-reset") || 0);
  const retryAfter = Number(res.headers.get("retry-after") || 0);
  const until = resetSec > 0 ? Math.min(resetSec * 1000, Date.now() + 15 * 60_000) : Date.now() + Math.max(30, retryAfter || 60) * 1000;
  memRateLimits.set(tag, until);
  await setSetting(`gh_rl_until:${tag}`, String(until), env).catch(() => {});
  return true;
}

export async function ghGetJsonCached<T = any>(
  url: string,
  cacheKey: string,
  ttlMs: number,
  ctx: GithubTokenContext,
  env?: Record<string, any>
): Promise<CachedGithubResult<T>> {
  const d1Key = `gh_cache:${cacheKey}`;
  const raw = await getSetting(d1Key, env).catch(() => null);
  let cached: { ts: number; etag?: string; data: T } | null = null;
  if (raw) {
    try { cached = JSON.parse(raw); } catch {}
  }

  if (cached && Date.now() - Number(cached.ts || 0) < ttlMs) {
    return { ok: true, status: 200, data: cached.data, fromCache: true };
  }
  if (await isRateLimited(ctx.tag, env)) {
    return { ok: false, status: 403, data: cached?.data ?? null, rateLimited: true, fromCache: Boolean(cached) };
  }

  const headers: Record<string, string> = { ...ghHeaders(ctx.token) };
  if (cached?.etag) headers["If-None-Match"] = cached.etag;

  const res = await fetch(url, { headers }).catch(() => null);
  if (!res) return { ok: false, status: 0, data: cached?.data ?? null };

  if (res.status === 304 && cached) {
    await setSetting(d1Key, JSON.stringify({ ...cached, ts: Date.now() }), env).catch(() => {});
    return { ok: true, status: 200, data: cached.data, fromCache: true };
  }
  if (!res.ok) {
    const rateLimited = await markRateLimited(res, ctx.tag, env);
    return { ok: false, status: res.status, data: cached?.data ?? null, rateLimited };
  }

  const data = (await res.json().catch(() => null)) as T | null;
  if (data !== null) {
    const etag = res.headers.get("etag") || undefined;
    await setSetting(d1Key, JSON.stringify({ ts: Date.now(), etag, data }), env).catch(() => {});
  }
  return { ok: true, status: res.status, data };
}

export async function invalidateGhCache(cacheKey: string, env?: Record<string, any>) {
  await setSetting(`gh_cache:${cacheKey}`, "", env).catch(() => {});
}
