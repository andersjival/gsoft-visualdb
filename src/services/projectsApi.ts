import { getHeaders } from "./api";
import {
  D1Database,
  CloudflareAccountInfo,
  VisualProject,
  ProjectDatabaseRef,
  AccountFetchError
} from "../types";

export async function fetchAllDatabases(): Promise<{
  databases: D1Database[];
  accounts: CloudflareAccountInfo[];
  accountErrors: AccountFetchError[];
}> {
  const res = await fetch("/api/all-databases", { headers: getHeaders() });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al obtener catálogo multi-cuenta");
  return {
    databases: data.databases || [],
    accounts: data.accounts || [],
    accountErrors: data.accountErrors || []
  };
}

export async function fetchCloudflareAccounts(): Promise<CloudflareAccountInfo[]> {
  const res = await fetch("/api/visualdb-accounts", { headers: getHeaders() });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al obtener cuentas");
  return data.accounts || [];
}

export async function createCloudflareAccount(payload: {
  name: string;
  email: string;
  accountId: string;
  token: string;
}): Promise<{ account: CloudflareAccountInfo; accounts: CloudflareAccountInfo[]; databasesCount: number }> {
  const res = await fetch("/api/visualdb-accounts", {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo validar o guardar la cuenta");
  return data;
}

export async function deleteCloudflareAccount(key: string): Promise<{
  accounts: CloudflareAccountInfo[];
  projects: VisualProject[];
}> {
  const res = await fetch(`/api/visualdb-accounts?key=${encodeURIComponent(key)}`, {
    method: "DELETE",
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al eliminar cuenta");
  return data;
}

export async function fetchVisualProjects(): Promise<VisualProject[]> {
  const res = await fetch("/api/visualdb-projects", { headers: getHeaders() });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al cargar proyectos");
  return data.projects || [];
}

export async function saveVisualProject(payload: {
  id?: string;
  name: string;
  description?: string;
  color: string;
  databases: ProjectDatabaseRef[];
}): Promise<{ project: VisualProject; projects: VisualProject[] }> {
  const res = await fetch("/api/visualdb-projects", {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al guardar proyecto");
  return data;
}

export async function deleteVisualProject(id: string): Promise<VisualProject[]> {
  const res = await fetch(`/api/visualdb-projects?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al eliminar proyecto");
  return data.projects || [];
}
