import {
  aprgitCorsHeaders,
  aprgitJson,
  authorizeAprgit,
  buildDefaultProjectConfig,
  getAprgitChanges,
  getAprgitProjectsMeta,
  getVisualProjects,
  saveAprgitChanges,
  AprgitChangeItem,
  AprgitChangeStatus
} from "../_aprgitStore";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

const VALID_STATUSES: AprgitChangeStatus[] = ["pending", "reviewed", "approved", "rejected", "uploaded"];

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

    const [items, metaMap] = await Promise.all([
      getAprgitChanges(proj.id, context.env),
      getAprgitProjectsMeta(context.env)
    ]);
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

    const items = await getAprgitChanges(projectId, context.env);
    const now = new Date().toISOString();

    if (body.action === "approve-reviewed") {
      let updatedCount = 0;
      const next = items.map((it) => {
        if (it.status !== "reviewed") return it;
        updatedCount++;
        return { ...it, status: "approved" as const, approvedAt: now, updatedAt: now };
      });
      await saveAprgitChanges(projectId, next, context.env);
      return aprgitJson({ success: true, updatedCount, changes: next });
    }

    if (body.action === "mark-uploaded") {
      const targetIds: Set<string> | null = Array.isArray(body.ids)
        ? new Set(body.ids.map((v: any) => String(v)))
        : null;
      const uploadedSha = body.uploadedCommitSha ? String(body.uploadedCommitSha).trim() : undefined;
      let updatedCount = 0;
      const next = items.map((it) => {
        const matches = targetIds ? targetIds.has(it.id) : it.status === "approved";
        if (!matches) return it;
        updatedCount++;
        return {
          ...it,
          status: "uploaded" as const,
          uploadedAt: now,
          updatedAt: now,
          ...(uploadedSha ? { uploadedCommitSha: uploadedSha } : {})
        };
      });
      await saveAprgitChanges(projectId, next, context.env);
      return aprgitJson({ success: true, updatedCount, changes: next });
    }

    const title = String(body.title || "").trim();
    if (!title) return aprgitJson({ success: false, error: "El nombre/título del cambio es requerido" }, 400);

    const newItem: AprgitChangeItem = {
      id: `chg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      projectId,
      parentChangeId: body.parentChangeId ? String(body.parentChangeId).trim() : null,
      title,
      description: body.description ? String(body.description).trim() : undefined,
      branch: String(body.branch || "pw").trim(),
      commitSha: body.commitSha ? String(body.commitSha).trim() : undefined,
      status: VALID_STATUSES.includes(body.status) ? body.status : "pending",
      createdAt: now,
      updatedAt: now
    };
    const next = [...items, newItem];
    await saveAprgitChanges(projectId, next, context.env);
    return aprgitJson({ success: true, change: newItem, changes: next });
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

    const items = await getAprgitChanges(projectId, context.env);
    const now = new Date().toISOString();
    let updatedItem: AprgitChangeItem | null = null;
    const next = items.map((it) => {
      if (it.id !== id) return it;
      updatedItem = {
        ...it,
        status,
        updatedAt: now,
        ...(status === "reviewed" ? { reviewedAt: now } : {}),
        ...(status === "approved" ? { approvedAt: now } : {}),
        ...(status === "rejected" ? { rejectedAt: now, rejectionComment } : {}),
        ...(status === "uploaded"
          ? { uploadedAt: now, ...(body.uploadedCommitSha ? { uploadedCommitSha: String(body.uploadedCommitSha).trim() } : {}) }
          : {})
      };
      return updatedItem;
    });

    if (!updatedItem) return aprgitJson({ success: false, error: "Cambio no encontrado" }, 404);
    await saveAprgitChanges(projectId, next, context.env);
    return aprgitJson({ success: true, change: updatedItem, changes: next });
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
    const items = await getAprgitChanges(projectId, context.env);
    const next = items.filter((it) => it.id !== id);
    await saveAprgitChanges(projectId, next, context.env);
    return aprgitJson({ success: true, changes: next });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};
