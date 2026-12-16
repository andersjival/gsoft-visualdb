import { getHeaders } from "./api";
import { getDefaultVisualAccountEmail, getStoredUserEmail, resolveUserDisplayName } from "./auth";
import {
  AprgitChangeItem,
  AprgitChangeStatus,
  AprgitChangesQuery,
  AprgitDeployLogSnapshot,
  AprgitPaginationInfo,
  AprgitProdTarget,
  AprgitProjectConfig,
  AprgitProjectSummary,
  AprgitStatusCounts,
  AprgitUserCount
} from "../types/aprgit";

export interface AprgitChangesResult {
  changes: AprgitChangeItem[];
  counts?: AprgitStatusCounts;
  userCounts?: AprgitUserCount[];
  pagination?: AprgitPaginationInfo;
}

function buildChangesUrl(params: Record<string, string | undefined>, query?: AprgitChangesQuery): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  if (query) {
    if (query.page) qs.set("page", String(query.page));
    if (query.limit) qs.set("limit", String(query.limit));
    if (query.status && query.status !== "all") qs.set("status", query.status);
    if (query.author && query.author !== "all") qs.set("author", query.author);
    if (query.fallbackEmail) qs.set("fallbackEmail", query.fallbackEmail);
  }
  const s = qs.toString();
  return s ? `/api/aprgit/changes?${s}` : "/api/aprgit/changes";
}

export interface AprgitDeployInfo {
  triggered: boolean;
  deduplicated?: boolean;
  repo?: string;
  actionsUrl?: string;
  reason?: string;
}

export interface AprgitWorkflowRunInfo {
  id?: number;
  status: string;
  conclusion: string | null;
  htmlUrl?: string;
  runNumber?: number;
  displayTitle?: string;
  staleQueue?: boolean;
  createdAt?: string;
  updatedAt?: string;
  failedStep?: string;
  optimistic?: boolean;
}

export function getLocalClientTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const offsetMin = -now.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const absH = Math.floor(Math.abs(offsetMin) / 60);
  const absM = Math.abs(offsetMin) % 60;
  const tz = absM ? `UTC${sign}${absH}:${pad(absM)}` : `UTC${sign}${absH}`;
  return `${date} ${time} (${tz})`;
}

function getActiveAprgitEmail(): string {
  return getStoredUserEmail() || getDefaultVisualAccountEmail();
}

function getActiveAprgitName(): string {
  return resolveUserDisplayName(getActiveAprgitEmail());
}

function getAprgitHeaders(): HeadersInit {
  const email = getActiveAprgitEmail();
  return {
    ...getHeaders(),
    ...(email ? { "X-Aprgit-User": email } : {})
  };
}

async function parseAprgitJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: `HTTP ${res.status}: ${text.slice(0, 140) || "Respuesta inválida"}` };
  }
}

export async function fetchAprgitProjects(): Promise<AprgitProjectSummary[]> {
  const res = await fetch("/api/aprgit/projects", { cache: "no-store", headers: getAprgitHeaders() });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al cargar proyectos en Aprgit");
  return data.projects || [];
}

export async function saveAprgitProject(payload: {
  id?: string;
  name: string;
  description?: string;
  color?: string;
  previewBranch?: string;
  previewUrl?: string;
  prodTargets?: AprgitProdTarget[];
  githubRepo?: string;
}): Promise<void> {
  const res = await fetch("/api/aprgit/projects", {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al guardar proyecto en Aprgit");
}

export async function fetchAprgitChanges(
  projectId: string,
  query?: AprgitChangesQuery
): Promise<AprgitChangesResult & { config: AprgitProjectConfig }> {
  const res = await fetch(buildChangesUrl({ projectId }, query), {
    cache: "no-store",
    headers: getAprgitHeaders()
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al cargar cambios");
  return {
    config: data.config,
    changes: data.changes || [],
    counts: data.counts,
    userCounts: data.userCounts,
    pagination: data.pagination
  };
}

export async function createAprgitChange(
  payload: {
    projectId: string;
    parentChangeId?: string | null;
    title: string;
    description?: string;
    branch?: string;
    commitSha?: string;
  },
  query?: AprgitChangesQuery
): Promise<AprgitChangesResult> {
  const res = await fetch(buildChangesUrl({}, query), {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify({
      ...payload,
      authorEmail: getActiveAprgitEmail(),
      authorName: getActiveAprgitName(),
      clientTimestamp: getLocalClientTimestamp()
    })
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al registrar cambio");
  return { changes: data.changes || [], counts: data.counts, userCounts: data.userCounts, pagination: data.pagination };
}

export async function updateAprgitChangeStatus(
  payload: {
    projectId: string;
    id: string;
    status: AprgitChangeStatus;
    rejectionComment?: string;
  },
  query?: AprgitChangesQuery
): Promise<AprgitChangesResult & { deploy?: AprgitDeployInfo }> {
  const res = await fetch(buildChangesUrl({}, query), {
    method: "PATCH",
    headers: getAprgitHeaders(),
    body: JSON.stringify({
      ...payload,
      authorEmail: getActiveAprgitEmail(),
      authorName: getActiveAprgitName(),
      clientTimestamp: getLocalClientTimestamp()
    })
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al actualizar estado");
  return { changes: data.changes || [], counts: data.counts, userCounts: data.userCounts, pagination: data.pagination, deploy: data.deploy };
}

export async function approveAllReviewedChanges(
  projectId: string,
  query?: AprgitChangesQuery
): Promise<AprgitChangesResult & { deploy?: AprgitDeployInfo }> {
  const res = await fetch(buildChangesUrl({}, query), {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify({
      projectId,
      action: "approve-reviewed",
      authorEmail: getActiveAprgitEmail(),
      authorName: getActiveAprgitName(),
      clientTimestamp: getLocalClientTimestamp()
    })
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al aprobar revisados");
  return { changes: data.changes || [], counts: data.counts, userCounts: data.userCounts, pagination: data.pagination, deploy: data.deploy };
}

export async function triggerAprgitDeploy(projectId: string): Promise<AprgitDeployInfo> {
  const res = await fetch("/api/aprgit/deploy", {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify({ projectId })
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo disparar el deploy");
  return data.deploy;
}

export async function fetchAprgitDeployRun(projectId: string): Promise<AprgitWorkflowRunInfo | null> {
  const res = await fetch(`/api/aprgit/deploy?projectId=${encodeURIComponent(projectId)}`, {
    cache: "no-store",
    headers: getAprgitHeaders()
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.success ? (data.run || null) : null;
}

export async function fetchAprgitDeployLogs(projectId: string): Promise<AprgitDeployLogSnapshot> {
  const res = await fetch(`/api/aprgit/deploy?projectId=${encodeURIComponent(projectId)}&logs=1`, {
    cache: "no-store",
    headers: getAprgitHeaders()
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al consultar logs de subida");
  return { repo: data.repo || "", run: data.run || null, reason: data.reason };
}

export async function markApprovedChangesUploaded(
  projectId: string,
  query?: AprgitChangesQuery
): Promise<AprgitChangesResult> {
  const res = await fetch(buildChangesUrl({}, query), {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify({
      projectId,
      action: "mark-uploaded",
      authorEmail: getActiveAprgitEmail(),
      authorName: getActiveAprgitName(),
      clientTimestamp: getLocalClientTimestamp()
    })
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al marcar como subidos");
  return { changes: data.changes || [], counts: data.counts, userCounts: data.userCounts, pagination: data.pagination };
}

export async function deleteAprgitChange(
  projectId: string,
  id: string,
  query?: AprgitChangesQuery
): Promise<AprgitChangesResult> {
  const res = await fetch(buildChangesUrl({ projectId, id }, query), {
    method: "DELETE",
    headers: getAprgitHeaders()
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al eliminar cambio");
  return { changes: data.changes || [], counts: data.counts, userCounts: data.userCounts, pagination: data.pagination };
}

export async function fetchAprgitApiKey(rotate = false): Promise<{ key: string; createdAt: string }> {
  const res = await fetch("/api/aprgit/key", {
    method: rotate ? "POST" : "GET",
    headers: getAprgitHeaders()
  });
  const data = await parseAprgitJson(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al obtener API Key");
  return { key: data.key, createdAt: data.createdAt };
}
