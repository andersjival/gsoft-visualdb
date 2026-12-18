import { aprgitCorsHeaders, aprgitJson, authorizeAprgit, resolveAprgitActorEmail, resolveAprgitActorName } from "../_aprgitStore";
import {
  addCpdMessageD1,
  createCpdThreadD1,
  CpdThreadStatus,
  deleteCpdThreadD1,
  listCpdThreadsD1,
  updateCpdThreadStatusD1,
} from "../_aprgitCpdStore";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

const VALID_STATUSES: CpdThreadStatus[] = ["pending", "seen", "reviewed", "approved"];

export const onRequestGet = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const statusFilter = (url.searchParams.get("status") || "").trim().toLowerCase();
    const authorFilter = (url.searchParams.get("author") || "").trim().toLowerCase();
    const threadId = (url.searchParams.get("threadId") || "").trim();
    const allThreads = await listCpdThreadsD1(context.env);
    const filtered = allThreads.filter((t) => {
      if (threadId && t.id !== threadId) return false;
      if (statusFilter && statusFilter !== "all" && t.status !== statusFilter) return false;
      if (authorFilter && authorFilter !== "all") {
        const matchThread = String(t.authorEmail || "").trim().toLowerCase() === authorFilter;
        const matchMsg = t.messages.some((m) => String(m.authorEmail || "").trim().toLowerCase() === authorFilter);
        if (!matchThread && !matchMsg) return false;
      }
      return true;
    });
    return aprgitJson({ success: true, threads: filtered });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestPost = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const actorEmail = await resolveAprgitActorEmail(context, body);
    const actorName = await resolveAprgitActorName(context, body, actorEmail);
    const clientTimestamp = body.clientTimestamp ? String(body.clientTimestamp).trim() : undefined;

    if (body.action === "add-message") {
      const threadId = String(body.threadId || "").trim();
      const content = String(body.content || "").trim();
      if (!threadId || !content) {
        return aprgitJson({ success: false, error: "Se requiere threadId y content" }, 400);
      }
      const role = body.role === "assistant" || body.role === "system" ? body.role : "user";
      const message = await addCpdMessageD1(
        {
          threadId,
          role,
          authorName: body.authorName ? String(body.authorName).trim() : actorName,
          authorEmail: actorEmail,
          content,
          clientTimestamp,
        },
        context.env
      );
      if (!message) return aprgitJson({ success: false, error: "Hilo no encontrado" }, 404);
      const threads = await listCpdThreadsD1(context.env);
      return aprgitJson({ success: true, message, threads });
    }

    const title = String(body.title || "").trim();
    if (!title) return aprgitJson({ success: false, error: "El nombre del hilo es requerido" }, 400);

    const initialMessages: Array<{ role: "user" | "assistant" | "system"; authorName?: string; authorEmail?: string; content: string }> = [];
    if (Array.isArray(body.messages)) {
      for (const m of body.messages) {
        const text = String(m?.content || "").trim();
        if (!text) continue;
        initialMessages.push({
          role: m.role === "assistant" || m.role === "system" ? m.role : "user",
          authorName: m.authorName ? String(m.authorName).trim() : undefined,
          authorEmail: m.authorEmail ? String(m.authorEmail).trim() : undefined,
          content: text,
        });
      }
    } else {
      const q = String(body.question || "").trim();
      const a = String(body.answer || "").trim();
      if (q) initialMessages.push({ role: "user", authorName: actorName, authorEmail: actorEmail, content: q });
      if (a) initialMessages.push({ role: "assistant", authorName: String(body.agentName || "Antigravity").trim(), content: a });
    }

    const thread = await createCpdThreadD1(
      {
        title,
        projectId: body.projectId ? String(body.projectId).trim() : undefined,
        projectName: body.projectName ? String(body.projectName).trim() : undefined,
        authorEmail: actorEmail,
        authorName: actorName,
        clientTimestamp,
        initialMessages,
      },
      context.env
    );
    const threads = await listCpdThreadsD1(context.env);
    return aprgitJson({ success: true, thread, threads });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestPatch = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const body: any = await context.request.json().catch(() => ({}));
    const id = String(body.id || "").trim();
    const status = String(body.status || "").trim().toLowerCase() as CpdThreadStatus;
    if (!id || !VALID_STATUSES.includes(status)) {
      return aprgitJson({ success: false, error: "ID y estado válido (pending/seen/reviewed/approved) requeridos" }, 400);
    }
    const actorEmail = await resolveAprgitActorEmail(context, body);
    const actorName = await resolveAprgitActorName(context, body, actorEmail);
    const actorLabel = actorName && actorEmail ? `${actorName} (${actorEmail})` : (actorName || actorEmail || "Admin");
    const updated = await updateCpdThreadStatusD1(id, status, actorLabel, context.env);
    if (!updated) return aprgitJson({ success: false, error: "Hilo no encontrado" }, 404);
    const threads = await listCpdThreadsD1(context.env);
    return aprgitJson({ success: true, threads });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};

export const onRequestDelete = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const id = String(url.searchParams.get("id") || "").trim();
    if (!id) return aprgitJson({ success: false, error: "ID requerido" }, 400);
    await deleteCpdThreadD1(id, context.env);
    const threads = await listCpdThreadsD1(context.env);
    return aprgitJson({ success: true, threads });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};
