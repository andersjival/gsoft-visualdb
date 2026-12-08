import { AprgitChangeItem, buildDefaultProjectConfig, getAprgitChanges, getAprgitProjectsMeta, getVisualProjects } from "./_aprgitStore";

export interface AprgitDeployTriggerResult {
  triggered: boolean;
  deduplicated?: boolean;
  repo?: string;
  actionsUrl?: string;
  reason?: string;
}

export interface AprgitWorkflowStep {
  number: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt?: string;
  completedAt?: string;
}

export interface AprgitWorkflowJob {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt?: string;
  completedAt?: string;
  steps: AprgitWorkflowStep[];
}

export interface AprgitWorkflowRunStatus {
  id?: number;
  status: string;
  conclusion: string | null;
  htmlUrl?: string;
  runNumber?: number;
  displayTitle?: string;
  staleQueue?: boolean;
  createdAt?: string;
  updatedAt?: string;
  failedStep?: string;
  jobs?: AprgitWorkflowJob[];
  logText?: string;
}

export interface AprgitDeployLogSnapshot {
  repo: string;
  run: AprgitWorkflowRunStatus | null;
  reason?: string;
}

const ghHeaders = (githubToken: string) => ({
  Authorization: `Bearer ${githubToken}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "Cache-Control": "no-cache, no-store",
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

const STALE_QUEUE_MS = 10 * 60 * 1000;

function isRunStaleQueue(run: any): boolean {
  const st = String(run?.status || "");
  if (!["queued", "waiting", "pending"].includes(st)) return false;
  const createdMs = Date.parse(String(run?.created_at || ""));
  return !Number.isNaN(createdMs) && Date.now() - createdMs > STALE_QUEUE_MS;
}

function selectActiveOrLatestRun(runs: any[]): any {
  return (
    runs.find((r: any) => String(r?.status || "") === "in_progress") ||
    runs.find((r: any) => ["queued", "waiting", "pending"].includes(String(r?.status || "")) && !isRunStaleQueue(r)) ||
    runs[0]
  );
}

export async function fetchLatestWorkflowRun(
  projectId: string,
  env?: Record<string, any>
): Promise<AprgitWorkflowRunStatus | null> {
  const githubToken = String(env?.GITHUB_TOKEN || "").trim();
  const repo = await resolveProjectGithubRepo(projectId, env);
  if (!githubToken || !repo || !repo.includes("/")) return null;
  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/runs?per_page=5`,
    { headers: ghHeaders(githubToken) }
  ).catch(() => null);
  if (!res || !res.ok) return null;
  const data: any = await res.json().catch(() => ({}));
  const runs = Array.isArray(data?.workflow_runs) ? data.workflow_runs : [];
  const run = selectActiveOrLatestRun(runs);
  if (!run) return null;
  const conclusion = run.conclusion ? String(run.conclusion) : null;
  let failedStep: string | undefined;
  if (run.status === "completed" && conclusion && conclusion !== "success" && run.id) {
    const jobsRes = await fetch(
      `https://api.github.com/repos/${repo}/actions/runs/${run.id}/jobs?per_page=5`,
      { headers: ghHeaders(githubToken) }
    ).catch(() => null);
    if (jobsRes?.ok) {
      const jobsData: any = await jobsRes.json().catch(() => ({}));
      const jobs = Array.isArray(jobsData?.jobs) ? jobsData.jobs : [];
      for (const job of jobs) {
        const badStep = Array.isArray(job?.steps)
          ? job.steps.find((s: any) => s?.conclusion === "failure")
          : null;
        if (badStep?.name) {
          failedStep = String(badStep.name);
          break;
        }
      }
    }
  }
  return {
    id: Number(run.id || 0) || undefined,
    status: String(run.status || ""),
    conclusion,
    htmlUrl: run.html_url ? String(run.html_url) : undefined,
    runNumber: Number(run.run_number || 0) || undefined,
    displayTitle: run.display_title ? String(run.display_title) : undefined,
    staleQueue: isRunStaleQueue(run),
    createdAt: run.created_at ? String(run.created_at) : undefined,
    updatedAt: run.updated_at ? String(run.updated_at) : undefined,
    ...(failedStep ? { failedStep } : {})
  };
}

const stripAnsi = (raw: string) => raw.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");

async function fetchJobLogTail(repo: string, jobId: number, githubToken: string): Promise<string | undefined> {
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/jobs/${jobId}/logs`, {
    headers: ghHeaders(githubToken),
    redirect: "manual"
  }).catch(() => null);
  if (!res) return undefined;
  let text = "";
  if (res.status === 301 || res.status === 302) {
    const loc = res.headers.get("location");
    if (!loc) return undefined;
    const blobRes = await fetch(loc).catch(() => null);
    if (!blobRes?.ok) return undefined;
    text = await blobRes.text().catch(() => "");
  } else if (res.ok) {
    text = await res.text().catch(() => "");
  }
  if (!text) return undefined;
  const clean = stripAnsi(text);
  const lines = clean.split(/\r?\n/);
  const tail = lines.slice(-220).join("\n");
  return tail.length > 16000 ? tail.slice(-16000) : tail;
}

export async function fetchDeployLogSnapshot(
  projectId: string,
  env?: Record<string, any>
): Promise<AprgitDeployLogSnapshot> {
  const githubToken = String(env?.GITHUB_TOKEN || "").trim();
  const repo = await resolveProjectGithubRepo(projectId, env);
  if (!githubToken) return { repo, run: null, reason: "Falta GITHUB_TOKEN en Cloudflare Pages" };
  if (!repo || !repo.includes("/")) return { repo, run: null, reason: "Sin repo GitHub configurado en Entornos" };

  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/runs?per_page=5`,
    { headers: ghHeaders(githubToken) }
  ).catch(() => null);
  if (!res || !res.ok) return { repo, run: null, reason: `No se pudo consultar GitHub (${res?.status || "red"})` };

  const data: any = await res.json().catch(() => ({}));
  const runs = Array.isArray(data?.workflow_runs) ? data.workflow_runs : [];
  const run = selectActiveOrLatestRun(runs);
  if (!run) return { repo, run: null, reason: "Aún no hay corridas registradas en aprgit-deploy.yml" };

  const jobsRes = await fetch(
    `https://api.github.com/repos/${repo}/actions/runs/${run.id}/jobs?per_page=5`,
    { headers: ghHeaders(githubToken) }
  ).catch(() => null);
  const jobsData: any = jobsRes?.ok ? await jobsRes.json().catch(() => ({})) : {};
  const rawJobs = Array.isArray(jobsData?.jobs) ? jobsData.jobs : [];
  const jobs: AprgitWorkflowJob[] = rawJobs.map((j: any) => ({
    id: Number(j.id || 0),
    name: String(j.name || "deploy"),
    status: String(j.status || ""),
    conclusion: j.conclusion ? String(j.conclusion) : null,
    startedAt: j.started_at ? String(j.started_at) : undefined,
    completedAt: j.completed_at ? String(j.completed_at) : undefined,
    steps: Array.isArray(j.steps)
      ? j.steps.map((s: any) => ({
          number: Number(s.number || 0),
          name: String(s.name || ""),
          status: String(s.status || ""),
          conclusion: s.conclusion ? String(s.conclusion) : null,
          startedAt: s.started_at ? String(s.started_at) : undefined,
          completedAt: s.completed_at ? String(s.completed_at) : undefined
        }))
      : []
  }));

  const targetJob = jobs.find((j) => j.status === "completed") || jobs[0];
  const logText = targetJob?.status === "completed" && targetJob.id
    ? await fetchJobLogTail(repo, targetJob.id, githubToken)
    : undefined;

  const failedStep = jobs.flatMap((j) => j.steps).find((s) => s.conclusion === "failure")?.name;
  return {
    repo,
    run: {
      id: Number(run.id || 0) || undefined,
      status: String(run.status || ""),
      conclusion: run.conclusion ? String(run.conclusion) : null,
      htmlUrl: run.html_url ? String(run.html_url) : undefined,
      runNumber: Number(run.run_number || 0) || undefined,
      displayTitle: run.display_title ? String(run.display_title) : undefined,
      staleQueue: isRunStaleQueue(run),
      createdAt: run.created_at ? String(run.created_at) : undefined,
      updatedAt: run.updated_at ? String(run.updated_at) : undefined,
      ...(failedStep ? { failedStep } : {}),
      jobs,
      ...(logText ? { logText } : {})
    }
  };
}

function buildDispatchMetadata(approved: AprgitChangeItem[], triggerChange?: Partial<AprgitChangeItem>) {
  const primary = triggerChange?.id ? triggerChange : approved[0];
  const rawTitle = String(primary?.title || "").replace(/\s+/g, " ").trim();
  const extraCount = approved.filter((c) => c.id !== primary?.id).length;
  const baseTitle = rawTitle.length > 96 ? `${rawTitle.slice(0, 93)}...` : rawTitle;
  const changeTitle = baseTitle ? (extraCount > 0 ? `${baseTitle} (+${extraCount})` : baseTitle) : "";
  const changeId = primary?.id ? (extraCount > 0 ? `${primary.id}+${extraCount}` : primary.id) : "";
  const targets = new Set(approved.map((c) => String(c.deployTarget || "vr2").toLowerCase()));
  if (triggerChange?.deployTarget) targets.add(String(triggerChange.deployTarget).toLowerCase());
  const deployTarget = targets.has("v2") && !targets.has("r2") ? "v2" : targets.has("r2") && !targets.has("v2") ? "r2" : "vr2";
  return { changeId, changeTitle, deployTarget };
}

export async function triggerGithubDeployForProject(
  projectId: string,
  env?: Record<string, any>,
  triggerChange?: Partial<AprgitChangeItem>
): Promise<AprgitDeployTriggerResult> {
  const githubToken = String(env?.GITHUB_TOKEN || "").trim();
  if (!githubToken) {
    return { triggered: false, reason: "Falta GITHUB_TOKEN en Cloudflare Pages" };
  }

  const [visualProjects, metaMap, changes] = await Promise.all([
    getVisualProjects(env),
    getAprgitProjectsMeta(env),
    getAprgitChanges(projectId, env).catch(() => [] as AprgitChangeItem[])
  ]);
  const proj = visualProjects.find((p) => p.id === projectId);
  if (!proj) return { triggered: false, reason: "Proyecto no encontrado" };

  const config = metaMap[proj.id] || buildDefaultProjectConfig(proj);
  const repo = (config.githubRepo || "").trim();
  if (!repo || !repo.includes("/")) {
    return { triggered: false, reason: "Sin repo GitHub configurado" };
  }

  // Evitar cancelar corridas en cola recientes; limpiar colas estancadas (>10 min) que bloquean concurrency
  const runsRes = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/runs?per_page=8`,
    { headers: ghHeaders(githubToken) }
  ).catch(() => null);
  if (runsRes?.ok) {
    const runsData: any = await runsRes.json().catch(() => ({}));
    const runs = Array.isArray(runsData?.workflow_runs) ? runsData.workflow_runs : [];
    const staleRuns = runs.filter((r: any) => isRunStaleQueue(r) && r?.id);
    if (staleRuns.length > 0) {
      await Promise.all(
        staleRuns.map(async (sr: any) => {
          const cRes = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${sr.id}/cancel`, {
            method: "POST",
            headers: ghHeaders(githubToken)
          }).catch(() => null);
          if (!cRes?.ok) {
            await fetch(`https://api.github.com/repos/${repo}/actions/runs/${sr.id}/force-cancel`, {
              method: "POST",
              headers: ghHeaders(githubToken)
            }).catch(() => null);
          }
        })
      );
    }
    const queuedRun = runs.find(
      (r: any) => ["queued", "waiting", "pending"].includes(String(r?.status || "")) && !isRunStaleQueue(r)
    );
    if (queuedRun) {
      return {
        triggered: true,
        deduplicated: true,
        repo,
        actionsUrl: queuedRun.html_url || `https://github.com/${repo}/actions`
      };
    }
  }

  const approved = changes.filter((c) => c.status === "approved");
  const meta = buildDispatchMetadata(approved, triggerChange);
  const baseInputs = {
    project_id: projectId,
    preview_branch: config.previewBranch || "pw"
  };
  const richInputs = meta.changeTitle
    ? {
        ...baseInputs,
        change_id: meta.changeId,
        change_title: meta.changeTitle,
        deploy_target: meta.deployTarget
      }
    : baseInputs;

  const dispatch = (inputs: Record<string, string>) =>
    fetch(`https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/dispatches`, {
      method: "POST",
      headers: ghHeaders(githubToken),
      body: JSON.stringify({ ref: "main", inputs })
    });

  let res = await dispatch(richInputs);
  if (res.status === 422 && richInputs !== baseInputs) {
    res = await dispatch(baseInputs);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { triggered: false, repo, reason: `GitHub API (${res.status}): ${errText.slice(0, 120)}` };
  }

  return { triggered: true, repo, actionsUrl: `https://github.com/${repo}/actions` };
}
