import { cfFetch, cfFetchWithCreds } from "./_cf";
import { AprgitProjectConfig, AprgitRollbackMeta, VisualProjectRecord } from "./_aprgitStore";

function inferPagesProjects(config: AprgitProjectConfig, projName: string) {
  const out: Array<{ project: string; target: string }> = [];
  for (const t of config.prodTargets || []) {
    const host = String(t.url || "").replace(/^https?:\/\//, "").split("/")[0].toLowerCase();
    if (host === "byfiocr.com" || host === "www.byfiocr.com") out.push({ project: "byfiocr", target: t.label || "v2" });
    else if (host === "byfio.byfiocr.com") out.push({ project: "byfiocr-respaldo", target: t.label || "r2" });
    else if (host.endsWith(".pages.dev")) out.push({ project: host.replace(/\.pages\.dev$/, ""), target: t.label || "v2" });
  }
  if (!out.length && projName.toLowerCase().includes("byfio")) {
    return [{ project: "byfiocr", target: "v2" }, { project: "byfiocr-respaldo", target: "r2" }];
  }
  return out;
}

async function resolveFallbackDeployment(accountId: string, token: string, project: string, uploadedAt?: string) {
  const res = await cfFetchWithCreds(`/pages/projects/${encodeURIComponent(project)}/deployments?per_page=10`, "GET", undefined, accountId, token);
  const list: any[] = Array.isArray(res?.result) ? res.result : [];
  const prod = list.filter((d) => (d?.environment === "production" || d?.deployment_trigger?.metadata?.branch === "main") && d?.latest_stage?.status === "success" && d?.id);
  const upMs = uploadedAt ? Date.parse(uploadedAt) : NaN;
  const hit = !Number.isNaN(upMs) ? prod.find((d) => Date.parse(String(d.created_on || "")) < upMs - 15_000) || prod[1] : prod[1];
  return hit ? { project, deploymentId: String(hit.id), url: hit.url ? String(hit.url) : undefined } : null;
}

export async function rollbackPagesTargets(
  config: AprgitProjectConfig,
  proj: VisualProjectRecord,
  meta: AprgitRollbackMeta | undefined,
  uploadedAt: string | undefined,
  accountId: string,
  token: string
) {
  let targets = meta?.pagesDeployments || [];
  if (!targets.length) {
    const inferred = inferPagesProjects(config, proj.name);
    const resolved = await Promise.all(inferred.map((i) => resolveFallbackDeployment(accountId, token, i.project, uploadedAt).catch(() => null)));
    targets = resolved.filter(Boolean) as NonNullable<AprgitRollbackMeta["pagesDeployments"]>;
  }
  const pagesRestored = await Promise.all(
    targets.map(async (p) => {
      const r = await cfFetchWithCreds(
        `/pages/projects/${encodeURIComponent(p.project)}/deployments/${encodeURIComponent(p.deploymentId)}/rollback`,
        "POST",
        {},
        accountId,
        token
      );
      return { project: p.project, deploymentId: p.deploymentId, ok: Boolean(r?.success), error: r?.errors?.[0]?.message };
    })
  );
  const instantPagesReverted = pagesRestored.some((p) => p.ok);
  if (instantPagesReverted) {
    let zoneId = meta?.zoneId || "";
    if (!zoneId && config.prodTargets?.[0]?.url) {
      const host = config.prodTargets[0].url.replace(/^https?:\/\//, "").split("/")[0].toLowerCase();
      const root = host.split(".").slice(-2).join(".");
      const zRes = await fetch(`https://api.cloudflare.com/client/v4/zones?name=${encodeURIComponent(root)}`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then((r) => r.json()).catch(() => null) as any;
      zoneId = zRes?.result?.[0]?.id || "";
    }
    if (zoneId) {
      await fetch(`https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/purge_cache`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ purge_everything: true })
      }).catch(() => {});
    }
  }
  return { instantPagesReverted, pagesRestored };
}

export async function restoreD1Targets(
  proj: VisualProjectRecord,
  meta: AprgitRollbackMeta | undefined,
  fallbackTimestamp: string,
  acctHint: string,
  env?: Record<string, any>
) {
  const dbs = meta?.d1Bookmarks?.length
    ? meta.d1Bookmarks.map((b) => ({ databaseId: b.databaseId, databaseName: b.databaseName, bookmark: b.bookmark, accountKey: acctHint }))
    : (proj.databases || []).map((d) => ({ databaseId: d.dbUuid, databaseName: d.dbName, timestamp: fallbackTimestamp, accountKey: d.accountKey }));

  const d1Restored: Array<{ databaseId: string; databaseName?: string; ok: boolean; safetyBookmark?: string; error?: string }> = [];
  const preRollbackBookmarks: NonNullable<AprgitRollbackMeta["preRollbackBookmarks"]> = [];
  for (const db of dbs) {
    const bmRes = await cfFetch(`/d1/database/${encodeURIComponent(db.databaseId)}/time_travel/bookmark`, "GET", undefined, env, db.accountKey).catch(() => null);
    const safetyBookmark = bmRes?.result?.bookmark ? String(bmRes.result.bookmark) : undefined;
    if (safetyBookmark) preRollbackBookmarks.push({ databaseId: db.databaseId, bookmark: safetyBookmark, capturedAt: new Date().toISOString() });
    const payload = "bookmark" in db && db.bookmark ? { bookmark: db.bookmark } : { timestamp: (db as any).timestamp };
    const r = await cfFetch(`/d1/database/${encodeURIComponent(db.databaseId)}/time_travel/restore`, "POST", payload, env, db.accountKey);
    d1Restored.push({ databaseId: db.databaseId, databaseName: db.databaseName, ok: Boolean(r?.success), safetyBookmark, error: r?.errors?.[0]?.message });
  }
  return { d1Restored, preRollbackBookmarks };
}
