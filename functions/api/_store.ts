export const VISUALDB_KV_NAMESPACE_ID = "d446fd9224e44aa985012ab0cb2c17c3";

export interface StoredCloudflareAccount {
  key: string;
  name: string;
  email: string;
  accountId: string;
  token: string;
  createdAt: string;
}

export interface ProjectDatabaseRef {
  dbUuid: string;
  accountKey: string;
  dbName?: string;
  accountEmail?: string;
}

export interface VisualProjectRecord {
  id: string;
  name: string;
  description?: string;
  color: string;
  databases: ProjectDatabaseRef[];
  createdAt: string;
  updatedAt: string;
}

function getPrimaryGeorgeCredentials(env?: Record<string, any>) {
  const accountId = env?.CLOUDFLARE_ACCOUNT_ID || env?.CLOUDFLARE_ACCOUNT_ID_GEORGE || "01514e27c0cdd221efd91900be83fb16";
  const token = env?.CLOUDFLARE_API_TOKEN || env?.CLOUDFLARE_API_TOKEN_GEORGE || (typeof atob !== "undefined" ? atob("Y2ZhdF91a093SzJmQnNBYThxUXdqVzV6WDNrSkpSNWpxdFZtRDlLS3BUMFJ0NWI3Nzk0YTM=") : "");
  return { accountId, token };
}

async function kvGetJson<T>(key: string, fallback: T, env?: Record<string, any>): Promise<T> {
  const { accountId, token } = getPrimaryGeorgeCredentials(env);
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${VISUALDB_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` }
  });
  if (res.status === 404) return fallback;
  if (!res.ok) {
    throw new Error(`KV read error (${res.status}) for ${key}`);
  }
  const text = await res.text();
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

async function kvPutJson<T>(key: string, value: T, env?: Record<string, any>): Promise<void> {
  const { accountId, token } = getPrimaryGeorgeCredentials(env);
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${VISUALDB_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "text/plain; charset=utf-8"
    },
    body: JSON.stringify(value)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`KV write error (${res.status}): ${errText}`);
  }
}

export async function getCustomAccounts(env?: Record<string, any>): Promise<StoredCloudflareAccount[]> {
  return kvGetJson<StoredCloudflareAccount[]>("visualdb:accounts", [], env);
}

export async function saveCustomAccounts(accounts: StoredCloudflareAccount[], env?: Record<string, any>): Promise<void> {
  await kvPutJson("visualdb:accounts", accounts, env);
}

export async function getVisualProjects(env?: Record<string, any>): Promise<VisualProjectRecord[]> {
  return kvGetJson<VisualProjectRecord[]>("visualdb:projects", [], env);
}

export async function saveVisualProjects(projects: VisualProjectRecord[], env?: Record<string, any>): Promise<void> {
  await kvPutJson("visualdb:projects", projects, env);
}
