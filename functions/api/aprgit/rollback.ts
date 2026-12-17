import {
  aprgitCorsHeaders,
  aprgitJson,
  authorizeAprgit,
  markChangeRevertedD1,
  resolveAprgitActorEmail
} from "../_aprgitStore";
import { executeAprgitRollback, preflightAprgitRollback } from "../_aprgitRollback";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

export const onRequestPost = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const body = await context.request.json().catch(() => ({}));
    const projectId = String(body.projectId || "").trim();
    const id = String(body.id || "").trim();
    if (!projectId || !id) return aprgitJson({ success: false, error: "projectId e id son requeridos" }, 400);

    const actorEmail = await resolveAprgitActorEmail(context, body);
    const clientTimestamp = body.clientTimestamp ? String(body.clientTimestamp).trim() : undefined;

    if (body.action === "preflight") {
      const pre = await preflightAprgitRollback(projectId, id, context.env);
      return aprgitJson({ success: true, ...pre });
    }

    if (body.action === "confirm-git-revert") {
      const updated = await markChangeRevertedD1(
        {
          projectId,
          id,
          actorEmail: actorEmail || "github-actions",
          clientTimestamp,
          revertedCommitSha: body.revertedCommitSha ? String(body.revertedCommitSha).trim() : undefined
        },
        context.env
      );
      if (!updated) return aprgitJson({ success: false, error: "Cambio no encontrado" }, 404);
      return aprgitJson({ success: true, change: updated });
    }

    const result = await executeAprgitRollback({
      projectId,
      id,
      restoreDb: body.restoreDb === true,
      confirmDbNotice: body.confirmDbNotice === true,
      actorEmail,
      clientTimestamp,
      env: context.env
    });

    if (!result.ok && !result.requiresConfirmation) {
      return aprgitJson({ success: false, error: result.reason || "No se pudo revertir el despliegue", ...result }, 400);
    }
    return aprgitJson({ success: true, ...result });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message || "Error en rollback" }, 500);
  }
};
