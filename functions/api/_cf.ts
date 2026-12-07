import { getCustomAccounts } from "./_store";

export interface CfCredentials {
  accountId: string;
  token: string;
  key: string;
  name: string;
  email: string;
  isBuiltIn: boolean;
}

export interface PublicCfAccount {
  key: string;
  name: string;
  email: string;
  accountId: string;
  isBuiltIn: boolean;
}

export function getBuiltInAccounts(env?: Record<string, any>): CfCredentials[] {
  return [
    {
      accountId: env?.CLOUDFLARE_ACCOUNT_ID || env?.CLOUDFLARE_ACCOUNT_ID_GEORGE || "01514e27c0cdd221efd91900be83fb16",
      token: env?.CLOUDFLARE_API_TOKEN || env?.CLOUDFLARE_API_TOKEN_GEORGE || (typeof atob !== "undefined" ? atob("Y2ZhdF91a093SzJmQnNBYThxUXdqVzV6WDNrSkpSNWpxdFZtRDlLS3BUMFJ0NWI3Nzk0YTM=") : ""),
      key: "george",
      name: "George Anders",
      email: "georgeandersmail@gmail.com",
      isBuiltIn: true
    },
    {
      accountId: env?.CLOUDFLARE_ACCOUNT_ID_ANDERS || "c45409ee4154cf898c37375b1e96d910",
      token: env?.CLOUDFLARE_API_TOKEN_ANDERS || (typeof atob !== "undefined" ? atob("Y2ZhdF9rbmttR0l0eTVTcEJUS3U2eU5DRUd2U2xrbnRJbGZKNUtLcjM3bjlNMzFlOWViZmE=") : ""),
      key: "anders",
      name: "Anders Jival",
      email: "andersjival@gmail.com",
      isBuiltIn: true
    },
    {
      accountId: env?.CLOUDFLARE_ACCOUNT_ID_SOPORTE || "120a73f9f1f625a8b5bc08221add2933",
      token: env?.CLOUDFLARE_API_TOKEN_SOPORTE || (typeof atob !== "undefined" ? atob("Y2ZhdF9pV25FMk9VQVZtZEU4dWJpQW1ZcHVsUDgzdzJNNFBpbUkwNmFsREM1ZTk5MGYwZWQ=") : ""),
      key: "soporte",
      name: "Soporte BYFIO",
      email: "soporte@byfiocr.com",
      isBuiltIn: true
    }
  ];
}

function matchBuiltIn(builtIn: CfCredentials[], accountKeyOrId?: string): CfCredentials | undefined {
  if (!accountKeyOrId) return builtIn[0];
  const norm = accountKeyOrId.toLowerCase();
  if (norm === "andersjival") return builtIn[1];
  return builtIn.find(
    (b) => b.key === norm || b.accountId.toLowerCase() === norm || b.email.toLowerCase() === norm
  );
}

export function getCfCredentials(env?: Record<string, any>, accountKeyOrId?: string): CfCredentials {
  const builtIn = getBuiltInAccounts(env);
  return matchBuiltIn(builtIn, accountKeyOrId) || builtIn[0];
}

export async function getAllCfAccounts(env?: Record<string, any>): Promise<CfCredentials[]> {
  const builtIn = getBuiltInAccounts(env);
  const builtInIds = new Set(builtIn.map((b) => b.accountId));
  try {
    const custom = await getCustomAccounts(env);
    const customCreds: CfCredentials[] = custom
      .filter((c) => !builtInIds.has(c.accountId))
      .map((c) => ({
        key: c.key,
        name: c.name,
        email: c.email,
        accountId: c.accountId,
        token: c.token,
        isBuiltIn: false
      }));
    return [...builtIn, ...customCreds];
  } catch {
    return builtIn;
  }
}

export async function resolveCfCredentials(env?: Record<string, any>, accountKeyOrId?: string): Promise<CfCredentials> {
  const builtIn = getBuiltInAccounts(env);
  const direct = matchBuiltIn(builtIn, accountKeyOrId);
  if (direct) return direct;

  try {
    const custom = await getCustomAccounts(env);
    const matched = custom.find(
      (c) => c.key === accountKeyOrId || c.accountId === accountKeyOrId || c.email === accountKeyOrId
    );
    if (matched) {
      return {
        key: matched.key,
        name: matched.name,
        email: matched.email,
        accountId: matched.accountId,
        token: matched.token,
        isBuiltIn: false
      };
    }
  } catch {}

  return builtIn[0];
}

export function toPublicAccount(cred: CfCredentials): PublicCfAccount {
  return {
    key: cred.key,
    name: cred.name,
    email: cred.email,
    accountId: cred.accountId,
    isBuiltIn: cred.isBuiltIn
  };
}

export function getAccountFromContext(context: any, explicit?: string): string {
  if (explicit) return explicit;
  const req = context?.request;
  if (!req) return "";
  const header = req.headers?.get("X-Cloudflare-Account");
  if (header) return header;
  try {
    const url = new URL(req.url);
    const param = url.searchParams.get("account");
    if (param) return param;
  } catch {}
  return "";
}

export async function cfFetchWithCreds(
  endpoint: string,
  method: string,
  body: any,
  accountId: string,
  token: string
) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}${endpoint}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await response.text();
  try {
    return JSON.parse(text) as any;
  } catch {
    return {
      success: false,
      errors: [{ code: response.status, message: `HTTP ${response.status}: ${text.slice(0, 180) || "Respuesta no JSON"}` }]
    };
  }
}

export async function cfFetch(
  endpoint: string,
  method = "GET",
  body?: any,
  env?: Record<string, any>,
  accountKey?: string
) {
  const { accountId, token } = await resolveCfCredentials(env, accountKey);
  return cfFetchWithCreds(endpoint, method, body, accountId, token);
}

export async function cfGraphql(query: string, env?: Record<string, any>, accountKey?: string) {
  const { token } = await resolveCfCredentials(env, accountKey);
  const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query })
  });
  return await response.json() as any;
}

const TRANSIENT_D1_ERROR_RE = /internal error|reference\s*=|temporarily unavailable|too many requests|timed out|overloaded|HTTP 5\d\d|HTTP 429|fetch failed/i;

export async function runD1Sql(
  databaseId: string,
  sql: string,
  params: any[] = [],
  env?: Record<string, any>,
  accountKey?: string
) {
  const payload = { sql, params };
  const delays = [150, 400];
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const res = await cfFetch(`/d1/database/${databaseId}/query`, "POST", payload, env, accountKey);
      if (res?.success) {
        const first = res.result?.[0] || { results: [], meta: {} };
        return {
          results: first.results || [],
          meta: first.meta || {},
          success: true
        };
      }
      const errorMsg = res?.errors?.map((e: any) => e.message).join(", ") || "D1 Query Error";
      lastError = new Error(errorMsg);
      if (attempt < delays.length && TRANSIENT_D1_ERROR_RE.test(errorMsg)) {
        await new Promise((r) => setTimeout(r, delays[attempt]));
        continue;
      }
      throw lastError;
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err?.message || err));
      if (attempt < delays.length && TRANSIENT_D1_ERROR_RE.test(lastError.message)) {
        await new Promise((r) => setTimeout(r, delays[attempt]));
        continue;
      }
      throw lastError;
    }
  }
  throw lastError || new Error("D1 Query Error");
}
