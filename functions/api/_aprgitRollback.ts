import { resolveCfCredentials } from "./_cf";
import {
  AprgitChangeItem,
  AprgitDbImpactSummary,
  AprgitProjectConfig,
  AprgitRollbackMeta,
  buildDefaultProjectConfig,
  getAprgitChanges,
  getAprgitProjectsMeta,
  getVisualProjects,
  markChangeRevertedD1,
  VisualProjectRecord
} from "./_aprgitStore";
import { analyzeCommitDbImpactOnDemand } from "./_aprgitDbGuard";
import { restoreD1Targets, rollbackPagesTargets } from "./_aprgitCfRollback";
import { ghHeaders, invalidateGhCache, resolveGithubToken } from "./_aprgitGithub";

async function resolveImpact(change: AprgitChangeItem, config: AprgitProjectConfig, env?: Record<string, any>): Promise<AprgitDbImpactSummary> {
  if (change.dbImpactSummary?.items?.length) return change.dbImpactSummary;
  if (change.dbImpact && change.dbImpact !== "none") {
    return { level: change.dbImpact, summary: `Cambio ${change.dbImpact} en BD detectado.`, items: [], tables: [], files: [] };
  }
  const sha = change.uploadedCommitSha || change.commitSha || "";
  if (config.githubRepo && sha) return analyzeCommitDbImpactOnDemand(config.githubRepo, sha, env);
  return { level: "none", summary: "", items: [], tables: [], files: [] };
}

async function dispatchGitRollback(repo: string, projectId: string, change: AprgitChangeItem, skipPagesDeploy: boolean, env?: Record<string, any>) {
  if (!repo || !repo.includes("/")) return { triggered: false, reason: "Sin repo GitHub configurado" };
  const ghCtx = await resolveGithubToken(repo, env, "actions");
  if (!ghCtx) return { triggered: false, reason: "Falta GITHUB_TOKEN o GitHub App" };
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/aprgit-rollback.yml/dispatches`, {
    method: "POST",
    headers: ghHeaders(ghCtx.token),
    body: JSON.stringify({
      ref: "main",
      inputs: {
        project_id: projectId,
        change_id: change.id,
        uploaded_commit_sha: change.uploadedCommitSha || "",
        change_commit_sha: change.commitSha || "",
        skip_pages_deploy: skipPagesDeploy ? "true" : "false"
      }
    })
  }).catch(() => null);
  if (!res?.ok) {
    const msg = res ? await res.text().catch(() => "") : "red";
    return { triggered: false, reason: `GitHub (${res?.status || 0}): ${msg.slice(0, 100)}` };
  }
  await invalidateGhCache(`runs:${repo}`, env);
  return { triggered: true, actionsUrl: `https://github.com/${repo}/actions/workflows/aprgit-rollback.yml` };
}

export async function preflightAprgitRollback(projectId: string, id: string, env?: Record<string, any>) {
  const [changes, visualProjects, metaMap] = await Promise.all([
    getAprgitChanges(projectId, env),
    getVisualProjects(env),
    getAprgitProjectsMeta(env)
  ]);
  const change = changes.find((c) => c.id === id);
  if (!change) throw new Error("Cambio no encontrado");
  const proj = visualProjects.find((p) => p.id === projectId);
  if (!proj) throw new Error("Proyecto no encontrado");
  const config = metaMap[projectId] || buildDefaultProjectConfig(proj);
  const impact = await resolveImpact(change, config, env);
  const canRestoreD1 = Boolean(change.rollbackMeta?.d1Bookmarks?.length || proj.databases?.length);
  return { change, impact, canRestoreD1, hasPagesSnapshot: Boolean(change.rollbackMeta?.pagesDeployments?.length) };
}

export async function executeAprgitRollback(params: {
  projectId: string;
  id: string;
  restoreDb?: boolean;
  confirmDbNotice?: boolean;
  actorEmail?: string;
  clientTimestamp?: string;
  env?: Record<string, any>;
}) {
  const [changes, visualProjects, metaMap] = await Promise.all([
    getAprgitChanges(params.projectId, params.env),
    getVisualProjects(params.env),
    getAprgitProjectsMeta(params.env)
  ]);
  const change = changes.find((c) => c.id === params.id);
  if (!change) throw new Error("Cambio no encontrado");
  if (change.status !== "uploaded") throw new Error("Solo se puede deshacer un cambio en estado Subido");

  const proj: VisualProjectRecord | undefined = visualProjects.find((p) => p.id === params.projectId);
  if (!proj) throw new Error("Proyecto no encontrado");
  const config = metaMap[params.projectId] || buildDefaultProjectConfig(proj);
  const impact = await resolveImpact(change, config, params.env);

  if (impact.level !== "none" && !params.confirmDbNotice) {
    return {
      ok: false,
      requiresConfirmation: true,
      impact,
      canRestoreD1: Boolean(change.rollbackMeta?.d1Bookmarks?.length || proj.databases?.length)
    };
  }

  const acctHint = change.rollbackMeta?.accountId || proj.databases?.[0]?.accountKey || "george";
  const cred = await resolveCfCredentials(params.env, acctHint);
  const { instantPagesReverted, pagesRestored } = await rollbackPagesTargets(
    config,
    proj,
    change.rollbackMeta,
    change.uploadedAt,
    cred.accountId,
    cred.token
  );

  const d1Res = params.restoreDb
    ? await restoreD1Targets(proj, change.rollbackMeta, change.uploadedAt || change.updatedAt, acctHint, params.env)
    : { d1Restored: [], preRollbackBookmarks: [] };

  const gitRes = await dispatchGitRollback(config.githubRepo || "", params.projectId, change, instantPagesReverted, params.env);
  const nextMeta: AprgitRollbackMeta = {
    ...(change.rollbackMeta || {}),
    ...(d1Res.preRollbackBookmarks.length ? { preRollbackBookmarks: d1Res.preRollbackBookmarks } : {})
  };
  const updated = await markChangeRevertedD1(
    {
      projectId: params.projectId,
      id: params.id,
      actorEmail: params.actorEmail,
      clientTimestamp: params.clientTimestamp,
      rollbackMeta: nextMeta
    },
    params.env
  );

  return {
    ok: instantPagesReverted || gitRes.triggered,
    requiresConfirmation: false,
    impact,
    instantPagesReverted,
    pagesRestored,
    d1Restored: d1Res.d1Restored,
    gitRevertTriggered: gitRes.triggered,
    actionsUrl: gitRes.actionsUrl,
    reason: !instantPagesReverted && !gitRes.triggered ? gitRes.reason || "Sin snapshot de Pages ni workflow Git" : undefined,
    change: updated || change
  };
}
