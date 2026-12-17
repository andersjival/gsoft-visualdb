import { getHeaders } from "./api";
import { getDefaultVisualAccountEmail, getStoredUserEmail } from "./auth";
import { getLocalClientTimestamp } from "./aprgitApi";
import { AprgitChangeItem, AprgitDbImpactSummary } from "../types/aprgit";

export interface AprgitRollbackPreflight {
  change: AprgitChangeItem;
  impact: AprgitDbImpactSummary;
  canRestoreD1: boolean;
  hasPagesSnapshot: boolean;
}

export interface AprgitRollbackResponse {
  ok: boolean;
  requiresConfirmation?: boolean;
  impact: AprgitDbImpactSummary;
  canRestoreD1?: boolean;
  instantPagesReverted?: boolean;
  pagesRestored?: Array<{ project: string; deploymentId: string; ok: boolean; error?: string }>;
  d1Restored?: Array<{ databaseId: string; databaseName?: string; ok: boolean; safetyBookmark?: string; error?: string }>;
  gitRevertTriggered?: boolean;
  actionsUrl?: string;
  reason?: string;
  change?: AprgitChangeItem;
}

function headers(): HeadersInit {
  const email = getStoredUserEmail() || getDefaultVisualAccountEmail();
  return { ...getHeaders(), ...(email ? { "X-Aprgit-User": email } : {}) };
}

export async function preflightAprgitRollbackApi(projectId: string, id: string): Promise<AprgitRollbackPreflight> {
  const res = await fetch("/api/aprgit/rollback", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ projectId, id, action: "preflight" })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo verificar impacto del cambio");
  return { change: data.change, impact: data.impact, canRestoreD1: Boolean(data.canRestoreD1), hasPagesSnapshot: Boolean(data.hasPagesSnapshot) };
}

export async function executeAprgitRollbackApi(params: {
  projectId: string;
  id: string;
  restoreDb?: boolean;
  confirmDbNotice?: boolean;
}): Promise<AprgitRollbackResponse> {
  const res = await fetch("/api/aprgit/rollback", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      ...params,
      authorEmail: getStoredUserEmail() || getDefaultVisualAccountEmail(),
      clientTimestamp: getLocalClientTimestamp()
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo deshacer la subida");
  return data as AprgitRollbackResponse;
}
