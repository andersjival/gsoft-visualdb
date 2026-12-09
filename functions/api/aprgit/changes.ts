import {
  aprgitCorsHeaders,
  aprgitJson,
  approveReviewedChangesD1,
  authorizeAprgit,
  buildDefaultProjectConfig,
  deleteAprgitChangeD1,
  getAprgitChanges,
  getAprgitProjectsMeta,
  getSetting,
  getVisualProjects,
  insertAprgitChange,
  markChangesUploadedD1,
  resolveAprgitActorEmail,
  resolveAprgitActorName,
  setSetting,
  updateAprgitChangeStatusD1,
  AprgitChangeItem,
  AprgitChangeStatus,
  AprgitDeployTarget
} from "../_aprgitStore";
import { triggerGithubDeployForProject } from "../_aprgitDeploy";
import { reconcileApprovedChangesWithGithub } from "../_aprgitReconcile";
import { notifyAprgitChanges, runAprgitBackground } from "../_aprgitNotify";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

const VALID_STATUSES: AprgitChangeStatus[] = ["pending", "reviewed", "approved", "rejected", "uploaded"];
const VALID_TARGETS: AprgitDeployTarget[] = ["vr2", "v2", "r2"];

export const onRequestGet = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const projectIdParam = (url.searchParams.get("projectId") || "").trim();
    const projectNameParam = (url.searchParams.get("projectName") || "").trim().toLowerCase();
    const statusFilter = (url.searchParams.get("status") || "").trim().toLowerCase();

    const visualProjects = await getVisualProjects(context.env);
    const proj = projectIdParam
      ? visualProjects.find((p) => p.id === projectIdParam)
      : visualProjects.find((p) => p.name.trim().toLowerCase() === projectNameParam);
    if (!proj) return aprgitJson({ success: false, error: "Proyecto no encontrado" }, 404);

    const [rawItems, metaMap] = await Promise.all([
      getAprgitChanges(proj.id, context.env),
      getAprgitProjectsMeta(context.env)
    ]);
    const forceReconcile = url.searchParams.get("reconcile") === "1";
    const hasApproved = rawItems.some((i) => i.status === "approved");
    let items = rawItems;
    if (!statusFilter && hasApproved) {
      const tsKey = `aprgit_reconcile_ts:${proj.id}`;
      const lastTs = forceReconcile ? 0 : Number((await getSetting(tsKey, context.env).catch(() => "0")) || 0);
      if (forceReconcile || Date.now() - lastTs >= 45_000) {
        await setSetting(tsKey, String(Date.now()), context.env).catch(() => {});
        items = await reconcileApprovedChangesWithGithub(proj.id, rawItems, context.env, context).catch(() => rawItems);
      }
    }
    const filtered = statusFilter ? items.filter((i) => i.status === statusFilter) : items;
    const config = metaMap[proj.id] || buildDefaultProjectConfig(proj);

    return aprgitJson({ success: true, project: proj, config, changes: filtered, allCount: items.length });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestPost = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const body = await context.request.json().catch(() => ({}));
    const projectId = String(body.projectId || "").trim();
    if (!projectId) return aprgitJson({ success: false, error: "projectId es requerido" }, 400);

    const actorEmail = await resolveAprgitActorEmail(context, body);
    const actorName = await resolveAprgitActorName(context, body, actorEmail);
    const clientTimestamp = body.clientTimestamp ? String(body.clientTimestamp).trim() : undefined;

    if (body.action === "approve-reviewed") {
      const updatedCount = await approveReviewedChangesD1(projectId, actorEmail, clientTimestamp, context.env, actorName);
      const next = await getAprgitChanges(projectId, context.env);
      const deploy = updatedCount > 0
        ? await triggerGithubDeployForProject(projectId, context.env).catch((e: any) => ({ triggered: false, reason: e.message }))
        : { triggered: false, reason: "Sin cambios revisados" };
      return aprgitJson({ success: true, updatedCount, changes: next, deploy });
    }

    if (body.action === "mark-uploaded") {
      const targetIds = Array.isArray(body.ids) ? body.ids.map((v: any) => String(v)) : null;
      const uploadedSha = body.uploadedCommitSha ? String(body.uploadedCommitSha).trim() : undefined;
      const prev = await getAprgitChanges(projectId, context.env);
      const targetSet = targetIds ? new Set(targetIds) : null;
      const candidateIds = new Set(
        prev
          .filter((c) => c.status !== "uploaded" && (targetSet ? targetSet.has(c.id) : c.status === "approved"))
          .map((c) => c.id)
      );
      const updatedCount = await markChangesUploadedD1(projectId, targetIds, uploadedSha, actorEmail, clientTimestamp, context.env);
      const next = await getAprgitChanges(projectId, context.env);
      const newlyUploaded = next.filter((c) => candidateIds.has(c.id) && c.status === "uploaded");
      if (newlyUploaded.length > 0) {
        await runAprgitBackground(
          context,
          notifyAprgitChanges({ projectId, changes: newlyUploaded, eventType: "uploaded", shaOverride: uploadedSha }, context.env)
        );
      }
      return aprgitJson({ success: true, updatedCount, changes: next });
    }

    const title = String(body.title || "").trim();
    if (!title) return aprgitJson({ success: false, error: "El nombre/título del cambio es requerido" }, 400);

    const rawTarget = String(body.deployTarget || "").trim().toLowerCase() as AprgitDeployTarget;
    const deployTarget = VALID_TARGETS.includes(rawTarget) ? rawTarget : undefined;
    const rawAgentName = String(body.agentName || "").trim();
    const autoApprove = body.autoApprove === true || body.status === "approved";
    const resolvedAgentName = rawAgentName || (autoApprove ? "Agente IA" : undefined);
    const initialStatus: AprgitChangeStatus = autoApprove
      ? "approved"
      : VALID_STATUSES.includes(body.status)
        ? body.status
        : "pending";
    const agentSlug = resolvedAgentName
      ? `agent:${resolvedAgentName.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-|-$/g, "") || "ia"}`
      : undefined;

    const now = new Date().toISOString();
    const newItem: AprgitChangeItem = {
      id: `chg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      projectId,
      parentChangeId: body.parentChangeId ? String(body.parentChangeId).trim() : null,
      title,
      description: body.description ? String(body.description).trim() : undefined,
      branch: String(body.branch || "pw").trim(),
      commitSha: body.commitSha ? String(body.commitSha).trim() : undefined,
      ...(deployTarget ? { deployTarget } : {}),
      ...(resolvedAgentName ? { agentName: resolvedAgentName } : {}),
      status: initialStatus,
      authorEmail: actorEmail || agentSlug,
      clientTimestamp,
      ...(autoApprove
        ? {
            approvedAt: now,
            approvedBy: agentSlug || actorEmail || "agent:ia",
            approvedByName: resolvedAgentName ? `Agente IA (${resolvedAgentName})` : "Agente IA",
            approvedClientTimestamp: clientTimestamp,
            lastActionBy: agentSlug || actorEmail || "agent:ia",
            lastActionClientTimestamp: clientTimestamp
          }
        : {}),
      createdAt: now,
      updatedAt: now
    };
    await insertAprgitChange(newItem, context.env);
    const next = await getAprgitChanges(projectId, context.env);
    await runAprgitBackground(
      context,
      notifyAprgitChanges({ projectId, changes: [newItem], eventType: "created" }, context.env)
    );
    const deploy = autoApprove
      ? await triggerGithubDeployForProject(projectId, context.env, newItem).catch((e: any) => ({ triggered: false, reason: e.message }))
      : undefined;
    return aprgitJson({ success: true, change: newItem, changes: next, ...(deploy ? { deploy } : {}) });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestPatch = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const body = await context.request.json().catch(() => ({}));
    const projectId = String(body.projectId || "").trim();
    const id = String(body.id || "").trim();
    const status = String(body.status || "").trim() as AprgitChangeStatus;

    if (!projectId || !id) return aprgitJson({ success: false, error: "projectId e id son requeridos" }, 400);
    if (!VALID_STATUSES.includes(status)) return aprgitJson({ success: false, error: "Estado inválido" }, 400);

    const rejectionComment = body.rejectionComment !== undefined ? String(body.rejectionComment).trim() : undefined;
    if (status === "rejected" && !rejectionComment) {
      return aprgitJson({ success: false, error: "Debes escribir un comentario explicando por qué se rechaza." }, 400);
    }

    const actorEmail = await resolveAprgitActorEmail(context, body);
    const actorName = await resolveAprgitActorName(context, body, actorEmail);
    const clientTimestamp = body.clientTimestamp ? String(body.clientTimestamp).trim() : undefined;

    const updatedItem = await updateAprgitChangeStatusD1(
      {
        projectId,
        id,
        status,
        rejectionComment,
        uploadedCommitSha: body.uploadedCommitSha ? String(body.uploadedCommitSha).trim() : undefined,
        actorEmail,
        actorName,
        clientTimestamp
      },
      context.env
    );

    if (!updatedItem) return aprgitJson({ success: false, error: "Cambio no encontrado" }, 404);
    const next = await getAprgitChanges(projectId, context.env);
    if (status === "uploaded") {
      await runAprgitBackground(
        context,
        notifyAprgitChanges({ projectId, changes: [updatedItem], eventType: "uploaded" }, context.env)
      );
    }
    const deploy = status === "approved"
      ? await triggerGithubDeployForProject(projectId, context.env, updatedItem).catch((e: any) => ({ triggered: false, reason: e.message }))
      : undefined;
    return aprgitJson({ success: true, change: updatedItem, changes: next, ...(deploy ? { deploy } : {}) });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestDelete = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const projectId = (url.searchParams.get("projectId") || "").trim();
    const id = (url.searchParams.get("id") || "").trim();
    if (!projectId || !id) return aprgitJson({ success: false, error: "projectId e id son requeridos" }, 400);
    await deleteAprgitChangeD1(projectId, id, context.env);
    const next = await getAprgitChanges(projectId, context.env);
    return aprgitJson({ success: true, changes: next });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};
