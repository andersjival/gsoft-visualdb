import { aprgitCorsHeaders, aprgitJson, authorizeAprgit } from "../_aprgitStore";
import { fetchDeployLogSnapshot, fetchLatestWorkflowRun, triggerGithubDeployForProject } from "../_aprgitDeploy";

export const onRequestOptions = async () => new Response(null, { status: 204, headers: aprgitCorsHeaders() });

export const onRequestGet = async (context: any) => {
  if (!(await authorizeAprgit(context))) return aprgitJson({ success: false, error: "No autorizado" }, 401);
  try {
    const url = new URL(context.request.url);
    const projectId = String(url.searchParams.get("projectId") || "").trim();
    if (!projectId) return aprgitJson({ success: false, error: "projectId es requerido" }, 400);
    if (url.searchParams.get("logs") === "1") {
      const snapshot = await fetchDeployLogSnapshot(projectId, context.env);
      return aprgitJson({ success: true, ...snapshot });
    }
    const run = await fetchLatestWorkflowRun(projectId, context.env);
    return aprgitJson({ success: true, run });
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

    const deploy = await triggerGithubDeployForProject(projectId, context.env);
    if (!deploy.triggered) {
      return aprgitJson({ success: false, error: deploy.reason || "No se pudo iniciar el deploy", deploy }, 400);
    }
    return aprgitJson({ success: true, deploy });
  } catch (err: any) {
    return aprgitJson({ success: false, error: err.message }, 500);
  }
};
