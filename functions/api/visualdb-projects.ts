import { verifySessionToken } from "./_auth";
import { getVisualProjects, saveVisualProjects, VisualProjectRecord, ProjectDatabaseRef } from "./_store";

function jsonRes(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-cache, no-store" }
  });
}

async function authorize(context: any): Promise<boolean> {
  const token = context.request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || null;
  return verifySessionToken(token);
}

export const onRequestGet = async (context: any) => {
  if (!(await authorize(context))) return jsonRes({ error: "No autorizado" }, 401);
  try {
    const projects = await getVisualProjects(context.env);
    return jsonRes({ success: true, projects });
  } catch (err: any) {
    return jsonRes({ success: false, error: err.message }, 500);
  }
};

export const onRequestPost = async (context: any) => {
  if (!(await authorize(context))) return jsonRes({ error: "No autorizado" }, 401);
  try {
    const body = await context.request.json().catch(() => ({}));
    const id = body.id ? String(body.id).trim() : "";
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const color = String(body.color || "emerald").trim();
    const rawDbs = Array.isArray(body.databases) ? body.databases : [];

    if (!name) {
      return jsonRes({ success: false, error: "El nombre del proyecto es requerido" }, 400);
    }

    const databases: ProjectDatabaseRef[] = rawDbs
      .filter((d: any) => d && d.dbUuid && d.accountKey)
      .map((d: any) => ({
        dbUuid: String(d.dbUuid),
        accountKey: String(d.accountKey),
        dbName: d.dbName ? String(d.dbName) : undefined,
        accountEmail: d.accountEmail ? String(d.accountEmail) : undefined
      }));

    const existing = await getVisualProjects(context.env);
    const now = new Date().toISOString();
    let updated: VisualProjectRecord[];
    let savedProject: VisualProjectRecord;

    if (id && existing.some((p) => p.id === id)) {
      updated = existing.map((p) => {
        if (p.id !== id) return p;
        savedProject = { ...p, name, description, color, databases, updatedAt: now };
        return savedProject;
      });
      savedProject = updated.find((p) => p.id === id)!;
    } else {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "proj";
      savedProject = {
        id: `${slug}-${Date.now().toString(36)}`,
        name,
        description,
        color,
        databases,
        createdAt: now,
        updatedAt: now
      };
      updated = [...existing, savedProject];
    }

    await saveVisualProjects(updated, context.env);
    return jsonRes({ success: true, project: savedProject, projects: updated });
  } catch (err: any) {
    return jsonRes({ success: false, error: err.message }, 500);
  }
};

export const onRequestDelete = async (context: any) => {
  if (!(await authorize(context))) return jsonRes({ error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const id = url.searchParams.get("id") || "";
    if (!id) {
      return jsonRes({ success: false, error: "ID de proyecto requerido" }, 400);
    }

    const existing = await getVisualProjects(context.env);
    const filtered = existing.filter((p) => p.id !== id);
    await saveVisualProjects(filtered, context.env);
    return jsonRes({ success: true, projects: filtered });
  } catch (err: any) {
    return jsonRes({ success: false, error: err.message }, 500);
  }
};
