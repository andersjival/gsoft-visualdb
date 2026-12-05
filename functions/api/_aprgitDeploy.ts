import { buildDefaultProjectConfig, getAprgitProjectsMeta, getVisualProjects } from "./_aprgitStore";

export interface AprgitDeployTriggerResult {
  triggered: boolean;
  repo?: string;
  actionsUrl?: string;
  reason?: string;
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

  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${githubToken}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "gsoft-aprgit",
      "Content-Type": "application/json"
    },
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
