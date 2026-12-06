import { buildDefaultProjectConfig, getAprgitProjectsMeta, getVisualProjects } from "./_aprgitStore";

export interface AprgitDeployTriggerResult {
  triggered: boolean;
  deduplicated?: boolean;
  repo?: string;
  actionsUrl?: string;
  reason?: string;
}

export interface AprgitWorkflowRunStatus {
  status: string;
  conclusion: string | null;
  htmlUrl?: string;
  runNumber?: number;
  updatedAt?: string;
}

const ghHeaders = (githubToken: string) => ({
  Authorization: `Bearer ${githubToken}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "gsoft-aprgit",
  "Content-Type": "application/json"
});

async function resolveProjectGithubRepo(projectId: string, env?: Record<string, any>): Promise<string> {
  const [visualProjects, metaMap] = await Promise.all([
    getVisualProjects(env),
    getAprgitProjectsMeta(env)
  ]);
  const proj = visualProjects.find((p) => p.id === projectId);
  if (!proj) return "";
  const config = metaMap[proj.id] || buildDefaultProjectConfig(proj);
  return (config.githubRepo || "").trim();
}

export async function fetchLatestWorkflowRun(
  projectId: string,
  env?: Record<string, any>
): Promise<AprgitWorkflowRunStatus | null> {
  const githubToken = String(env?.GITHUB_TOKEN || "").trim();
  const repo = await resolveProjectGithubRepo(projectId, env);
  if (!githubToken || !repo || !repo.includes("/")) return null;
  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/runs?per_page=1`,
    { headers: ghHeaders(githubToken) }
  ).catch(() => null);
  if (!res || !res.ok) return null;
  const data: any = await res.json().catch(() => ({}));
  const run = data?.workflow_runs?.[0];
  if (!run) return null;
  return {
    status: String(run.status || ""),
    conclusion: run.conclusion ? String(run.conclusion) : null,
    htmlUrl: run.html_url ? String(run.html_url) : undefined,
    runNumber: Number(run.run_number || 0) || undefined,
    updatedAt: run.updated_at ? String(run.updated_at) : undefined
  };
}

export async function triggerGithubDeployForProject(
  projectId: string,
  env?: Record<string, any>
): Promise<AprgitDeployTriggerResult> {
  const githubToken = String(env?.GITHUB_TOKEN || "").trim();
  if (!githubToken) {
    return { triggered: false, reason: "Falta GITHUB_TOKEN en Cloudflare Pages" };
  }

  const [visualProjects, metaMap] = await Promise.all([
    getVisualProjects(env),
    getAprgitProjectsMeta(env)
  ]);
  const proj = visualProjects.find((p) => p.id === projectId);
  if (!proj) return { triggered: false, reason: "Proyecto no encontrado" };

  const config = metaMap[proj.id] || buildDefaultProjectConfig(proj);
  const repo = (config.githubRepo || "").trim();
  if (!repo || !repo.includes("/")) {
    return { triggered: false, reason: "Sin repo GitHub configurado" };
  }

  // Evitar cancelar corridas en cola cuando el usuario aprueba varios cambios seguidos
  const runsRes = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/runs?per_page=5`,
    { headers: ghHeaders(githubToken) }
  ).catch(() => null);
  if (runsRes?.ok) {
    const runsData: any = await runsRes.json().catch(() => ({}));
    const runs = Array.isArray(runsData?.workflow_runs) ? runsData.workflow_runs : [];
    const queuedRun = runs.find((r: any) => r.status === "queued" || r.status === "waiting" || r.status === "pending");
    if (queuedRun) {
      return {
        triggered: true,
        deduplicated: true,
        repo,
        actionsUrl: queuedRun.html_url || `https://github.com/${repo}/actions`
      };
    }
  }

  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/dispatches`, {
    method: "POST",
    headers: ghHeaders(githubToken),
    body: JSON.stringify({
      ref: "main",
      inputs: {
        project_id: projectId,
        preview_branch: config.previewBranch || "pw"
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { triggered: false, repo, reason: `GitHub API (${res.status}): ${errText.slice(0, 120)}` };
  }

  return { triggered: true, repo, actionsUrl: `https://github.com/${repo}/actions` };
}
