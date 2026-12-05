import { getHeaders } from "./api";
import {
  AprgitChangeItem,
  AprgitChangeStatus,
  AprgitProdTarget,
  AprgitProjectConfig,
  AprgitProjectSummary
} from "../types/aprgit";

export async function fetchAprgitProjects(): Promise<AprgitProjectSummary[]> {
  const res = await fetch("/api/aprgit/projects", { cache: "no-store", headers: getHeaders() });
  const data = await res.json();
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
    headers: getHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al guardar proyecto en Aprgit");
}

export async function fetchAprgitChanges(projectId: string): Promise<{
  config: AprgitProjectConfig;
  changes: AprgitChangeItem[];
}> {
  const res = await fetch(`/api/aprgit/changes?projectId=${encodeURIComponent(projectId)}`, {
    cache: "no-store",
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al cargar cambios");
  return { config: data.config, changes: data.changes || [] };
}

export async function createAprgitChange(payload: {
  projectId: string;
  parentChangeId?: string | null;
  title: string;
  description?: string;
  branch?: string;
  commitSha?: string;
}): Promise<AprgitChangeItem[]> {
  const res = await fetch("/api/aprgit/changes", {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al registrar cambio");
  return data.changes || [];
}

export interface AprgitDeployInfo {
  triggered: boolean;
  repo?: string;
  actionsUrl?: string;
  reason?: string;
}

export async function updateAprgitChangeStatus(payload: {
  projectId: string;
  id: string;
  status: AprgitChangeStatus;
  rejectionComment?: string;
}): Promise<{ changes: AprgitChangeItem[]; deploy?: AprgitDeployInfo }> {
  const res = await fetch("/api/aprgit/changes", {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al actualizar estado");
  return { changes: data.changes || [], deploy: data.deploy };
}

export async function approveAllReviewedChanges(projectId: string): Promise<{ changes: AprgitChangeItem[]; deploy?: AprgitDeployInfo }> {
  const res = await fetch("/api/aprgit/changes", {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ projectId, action: "approve-reviewed" })
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al aprobar revisados");
  return { changes: data.changes || [], deploy: data.deploy };
}

export async function triggerAprgitDeploy(projectId: string): Promise<AprgitDeployInfo> {
  const res = await fetch("/api/aprgit/deploy", {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ projectId })
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo disparar el deploy");
  return data.deploy;
}

export async function markApprovedChangesUploaded(projectId: string): Promise<AprgitChangeItem[]> {
  const res = await fetch("/api/aprgit/changes", {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ projectId, action: "mark-uploaded" })
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al marcar como subidos");
  return data.changes || [];
}

export async function deleteAprgitChange(projectId: string, id: string): Promise<AprgitChangeItem[]> {
  const res = await fetch(
    `/api/aprgit/changes?projectId=${encodeURIComponent(projectId)}&id=${encodeURIComponent(id)}`,
    { method: "DELETE", headers: getHeaders() }
  );
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al eliminar cambio");
  return data.changes || [];
}

export async function fetchAprgitApiKey(rotate = false): Promise<{ key: string; createdAt: string }> {
  const res = await fetch("/api/aprgit/key", {
    method: rotate ? "POST" : "GET",
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Error al obtener API Key");
  return { key: data.key, createdAt: data.createdAt };
}
