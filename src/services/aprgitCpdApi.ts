import { getHeaders } from "./api";
import { getDefaultVisualAccountEmail, getStoredUserEmail, resolveUserDisplayName } from "./auth";
import { getLocalClientTimestamp } from "./aprgitApi";
import { CpdThread, CpdThreadStatus } from "../types/aprgitCpd";

function getCpdHeaders(): HeadersInit {
  const email = getStoredUserEmail() || getDefaultVisualAccountEmail();
  return {
    ...getHeaders(),
    ...(email ? { "X-Aprgit-User": email } : {}),
  };
}

function getActorMeta(override?: { authorEmail?: string; authorName?: string }) {
  const authorEmail = (override?.authorEmail || getStoredUserEmail() || getDefaultVisualAccountEmail() || "").trim().toLowerCase();
  return {
    authorEmail,
    authorName: (override?.authorName || resolveUserDisplayName(authorEmail)).trim(),
    clientTimestamp: getLocalClientTimestamp(),
  };
}

async function parseJsonSafe(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: `HTTP ${res.status}: ${text.slice(0, 120) || "Respuesta inválida"}` };
  }
}

export async function fetchCpdThreads(): Promise<CpdThread[]> {
  const res = await fetch("/api/aprgit/cpd", { cache: "no-store", headers: getCpdHeaders() });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al cargar consultas");
  return data.threads || [];
}

export async function createCpdThread(input: {
  title: string; projectName?: string; question: string; authorEmail?: string; authorName?: string;
}): Promise<{ thread: CpdThread; threads: CpdThread[] }> {
  const meta = getActorMeta({ authorEmail: input.authorEmail, authorName: input.authorName });
  const res = await fetch("/api/aprgit/cpd", {
    method: "POST",
    headers: getCpdHeaders(),
    body: JSON.stringify({ ...input, ...meta }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al crear hilo");
  return { thread: data.thread, threads: data.threads || [] };
}

export async function addCpdMessage(
  threadId: string,
  content: string,
  role: "user" | "assistant" = "user",
  actorOverride?: { authorEmail?: string; authorName?: string }
): Promise<CpdThread[]> {
  const res = await fetch("/api/aprgit/cpd", {
    method: "POST",
    headers: getCpdHeaders(),
    body: JSON.stringify({ action: "add-message", threadId, content, role, ...getActorMeta(actorOverride) }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al guardar mensaje");
  return data.threads || [];
}

export async function updateCpdThreadStatus(
  id: string,
  status: CpdThreadStatus,
  actorOverride?: { authorEmail?: string; authorName?: string }
): Promise<CpdThread[]> {
  const res = await fetch("/api/aprgit/cpd", {
    method: "PATCH",
    headers: getCpdHeaders(),
    body: JSON.stringify({ id, status, ...getActorMeta(actorOverride) }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al actualizar estado");
  return data.threads || [];
}

export async function deleteCpdThread(id: string): Promise<CpdThread[]> {
  const res = await fetch(`/api/aprgit/cpd?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: getCpdHeaders() });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) throw new Error(data.error || "Error al eliminar hilo");
  return data.threads || [];
}
