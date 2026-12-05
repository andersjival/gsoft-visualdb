import {
  aprgitCorsHeaders,
  aprgitJson,
  authorizeAprgit,
  buildDefaultProjectConfig,
  getAllAprgitStatusCounts,
  getAprgitProjectsMeta,
  getVisualProjects,
  saveVisualProjects,
  upsertAprgitProjectMeta,
  AprgitProjectConfig,
  VisualProjectRecord
} from "../_aprgitStore";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

const EMPTY_COUNTS = { pending: 0, reviewed: 0, approved: 0, rejected: 0, uploaded: 0, total: 0 };

export const onRequestGet = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const [visualProjects, metaMap] = await Promise.all([
      getVisualProjects(context.env),
      getAprgitProjectsMeta(context.env)
    ]);
    const countsByProject = await getAllAprgitStatusCounts(visualProjects.map((p) => p.id), context.env);

    const projects = visualProjects.map((vp) => ({
      id: vp.id,
      name: vp.name,
      description: vp.description || "",
      color: vp.color || "emerald",
      databasesCount: Array.isArray(vp.databases) ? vp.databases.length : 0,
      config: metaMap[vp.id] || buildDefaultProjectConfig(vp),
      counts: countsByProject[vp.id] || { ...EMPTY_COUNTS }
    }));

    return aprgitJson({ success: true, projects });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestPost = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const body = await context.request.json().catch(() => ({}));
    const rawId = String(body.id || body.projectId || "").trim();
    const name = String(body.name || "").trim();
    const description = body.description !== undefined ? String(body.description).trim() : undefined;
    const color = String(body.color || "emerald").trim();

    const visualProjects = await getVisualProjects(context.env);
    const metaMap = await getAprgitProjectsMeta(context.env);
    const now = new Date().toISOString();

    let target: VisualProjectRecord | undefined =
      (rawId ? visualProjects.find((p) => p.id === rawId) : undefined) ||
      (name ? visualProjects.find((p) => p.name.trim().toLowerCase() === name.toLowerCase()) : undefined);

    if (!target) {
      if (!name) return aprgitJson({ success: false, error: "El nombre del proyecto es requerido" }, 400);
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "proj";
      target = {
        id: `${slug}-${Date.now().toString(36)}`,
        name,
        description: description || "",
        color,
        databases: [],
        createdAt: now,
        updatedAt: now
      };
      await saveVisualProjects([...visualProjects, target], context.env);
    } else if (name || description !== undefined) {
      const updatedList = visualProjects.map((p) =>
        p.id === target!.id
          ? { ...p, name: name || p.name, description: description ?? p.description, color: body.color ? color : p.color, updatedAt: now }
          : p
      );
      await saveVisualProjects(updatedList, context.env);
      target = updatedList.find((p) => p.id === target!.id)!;
    }

    const baseCfg = metaMap[target.id] || buildDefaultProjectConfig(target);
    const nextProdTargets = Array.isArray(body.prodTargets)
      ? body.prodTargets
          .filter((t: any) => t && String(t.url || "").trim())
          .map((t: any) => ({ label: String(t.label || "prod").trim(), url: String(t.url).trim() }))
      : baseCfg.prodTargets;

    const nextCfg: AprgitProjectConfig = {
      projectId: target.id,
      previewBranch: String(body.previewBranch || baseCfg.previewBranch || "pw").trim(),
      previewUrl: String(body.previewUrl || baseCfg.previewUrl || "").trim(),
      prodTargets: nextProdTargets,
      githubRepo: body.githubRepo !== undefined ? String(body.githubRepo).trim() : baseCfg.githubRepo,
      updatedAt: now
    };
    await upsertAprgitProjectMeta(nextCfg, context.env);

    return aprgitJson({
      success: true,
      project: {
        id: target.id,
        name: target.name,
        description: target.description || "",
        color: target.color,
        databasesCount: target.databases.length,
        config: nextCfg
      }
    });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};
