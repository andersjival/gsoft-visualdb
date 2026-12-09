import {
  AprgitChangeItem,
  buildDefaultProjectConfig,
  getAprgitChanges,
  getAprgitProjectsMeta,
  getVisualProjects,
  markChangesUploadedD1
} from "./_aprgitStore";
import { ghGetJsonCached, ghHeaders as buildGhHeaders, resolveGithubToken } from "./_aprgitGithub";
import { notifyAprgitChanges, runAprgitBackground } from "./_aprgitNotify";

async function resolveGithubContext(projectId: string, env?: Record<string, any>) {
  const [visualProjects, metaMap] = await Promise.all([
    getVisualProjects(env),
    getAprgitProjectsMeta(env)
  ]);
  const proj = visualProjects.find((p) => p.id === projectId);
  if (!proj) return null;
  const config = metaMap[proj.id] || buildDefaultProjectConfig(proj);
  const repo = (config.githubRepo || "").trim();
  if (!repo || !repo.includes("/")) return null;
  const ghCtx = await resolveGithubToken(repo, env, "contents");
  if (!ghCtx) return null;
  return { ghCtx, repo };
}

interface MainCommitSummary {
  sha: string;
  shortSha: string;
  message: string;
  subject: string;
  dateMs: number;
}

export async function reconcileApprovedChangesWithGithub(
  projectId: string,
  items: AprgitChangeItem[],
  env?: Record<string, any>,
  context?: any
): Promise<AprgitChangeItem[]> {
  const approved = items.filter((c) => c.status === "approved");
  if (approved.length === 0) return items;

  const ctx = await resolveGithubContext(projectId, env);
  if (!ctx) return items;
  const { ghCtx, repo } = ctx;
  const headers = buildGhHeaders(ghCtx.token);

  const [runsRes, commitsRes] = await Promise.all([
    ghGetJsonCached<any>(
      `https://api.github.com/repos/${repo}/actions/workflows/aprgit-deploy.yml/runs?per_page=5`,
      `runs:${repo}`,
      12_000,
      ghCtx,
      env
    ).catch(() => null),
    ghGetJsonCached<any[]>(
      `https://api.github.com/repos/${repo}/commits?sha=main&per_page=20`,
      `commits:${repo}`,
      20_000,
      ghCtx,
      env
    ).catch(() => null)
  ]);

  if (runsRes?.data) {
    const runs = Array.isArray(runsRes.data?.workflow_runs) ? runsRes.data.workflow_runs : [];
    if (runs.some((r: any) => String(r?.status || "") === "in_progress")) {
      return items;
    }
  }

  const rawCommits = commitsRes?.data;
  if (!Array.isArray(rawCommits) || rawCommits.length === 0) return items;

  const mainCommits: MainCommitSummary[] = rawCommits.map((c: any) => {
    const message = String(c?.commit?.message || "");
    const subject = message.split(/\r?\n/)[0].trim();
    const sha = String(c?.sha || "");
    const dateMs = Date.parse(String(c?.commit?.committer?.date || c?.commit?.author?.date || ""));
    return { sha, shortSha: sha.slice(0, 8), message, subject, dateMs: Number.isNaN(dateMs) ? 0 : dateMs };
  });
  const headShortSha = mainCommits[0]?.shortSha || "";

  const matchesBySha = new Map<string, string[]>();
  const addMatch = (prodSha: string, id: string) => {
    const key = prodSha || headShortSha;
    const arr = matchesBySha.get(key) || [];
    arr.push(id);
    matchesBySha.set(key, arr);
  };

  await Promise.all(
    approved.map(async (c) => {
      const marker = `aprgit(${c.id}):`;
      const byMarker = mainCommits.find((mc) => mc.message.includes(marker));
      if (byMarker) {
        addMatch(byMarker.shortSha, c.id);
        return;
      }

      const sha = String(c.commitSha || "").trim();
      if (!sha) return;

      const directHit = mainCommits.find((mc) => mc.sha.startsWith(sha) || sha.startsWith(mc.shortSha));
      if (directHit) {
        addMatch(directHit.shortSha, c.id);
        return;
      }

      const cmpRes = await fetch(
        `https://api.github.com/repos/${repo}/compare/main...${encodeURIComponent(sha)}`,
        { headers }
      ).catch(() => null);
      if (cmpRes?.ok) {
        const cmpData: any = await cmpRes.json().catch(() => ({}));
        if (cmpData?.status === "behind" || cmpData?.status === "identical") {
          addMatch(headShortSha, c.id);
          return;
        }
      }

      const commitRes = await fetch(
        `https://api.github.com/repos/${repo}/commits/${encodeURIComponent(sha)}`,
        { headers }
      ).catch(() => null);
      if (commitRes?.ok) {
        const commitData: any = await commitRes.json().catch(() => ({}));
        const subject = String(commitData?.commit?.message || "").split(/\r?\n/)[0].trim();
        const createdMs = Date.parse(c.createdAt || "");
        if (subject) {
          const subjectHit = mainCommits.find(
            (mc) => mc.subject === subject && (Boolean(c.uploadedAt) || Number.isNaN(createdMs) || mc.dateMs >= createdMs - 120000)
          );
          if (subjectHit) {
            addMatch(subjectHit.shortSha, c.id);
          }
        }
      }
    })
  );

  if (matchesBySha.size === 0) return items;

  const newlyUploadedIds = new Set<string>();
  for (const [prodSha, ids] of matchesBySha.entries()) {
    ids.forEach((id) => newlyUploadedIds.add(id));
    await markChangesUploadedD1(projectId, ids, prodSha || undefined, "github-sync", undefined, env);
  }
  const updated = await getAprgitChanges(projectId, env);
  const uploadedItems = updated.filter((c) => newlyUploadedIds.has(c.id) && c.status === "uploaded");
  if (uploadedItems.length > 0) {
    await runAprgitBackground(
      context,
      notifyAprgitChanges({ projectId, changes: uploadedItems, eventType: "uploaded" }, env)
    );
  }
  return updated;
}
