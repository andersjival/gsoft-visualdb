import { runD1Sql } from "./_cf";
import { APRGIT_D1_DATABASE_ID, AprgitChangeItem, getVisualProjects } from "./_aprgitStore";
import { sendWebPushMessage } from "./_aprgitPushCrypto";
import {
  AprgitNotificationEventType,
  deletePushSubscription,
  ensureNotifySchema,
  getOrCreateVapidKeys,
  listPushSubscriptions
} from "./_aprgitNotifyStore";

export {
  deletePushSubscription,
  getOrCreateVapidKeys,
  hasPushSubscription,
  listRecentNotifications,
  upsertPushSubscription
} from "./_aprgitNotifyStore";

async function broadcastWebPush(payload: Record<string, unknown>, env?: Record<string, any>) {
  const [subs, vapid] = await Promise.all([listPushSubscriptions(env), getOrCreateVapidKeys(env)]);
  if (!subs.length) return { sent: 0, failed: 0, cleaned: 0 };

  let sent = 0;
  let failed = 0;
  let cleaned = 0;
  await Promise.all(
    subs.map(async (sub) => {
      const res = await sendWebPushMessage(sub, payload, vapid);
      if (res.ok) {
        sent += 1;
      } else {
        failed += 1;
        if (res.gone) {
          cleaned += 1;
          await deletePushSubscription(sub.endpoint, env).catch(() => {});
        }
      }
    })
  );
  return { sent, failed, cleaned };
}

export async function notifyAprgitChanges(
  params: { projectId: string; changes: AprgitChangeItem[]; eventType: AprgitNotificationEventType; shaOverride?: string },
  env?: Record<string, any>
): Promise<void> {
  if (!params.changes.length) return;
  await ensureNotifySchema(env);

  const [visualProjects, orderRes] = await Promise.all([
    getVisualProjects(env).catch(() => []),
    runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT id FROM aprgit_changes WHERE project_id = ? ORDER BY created_at ASC`, [params.projectId], env, "george")
  ]);

  const projectName = visualProjects.find((p) => p.id === params.projectId)?.name || params.projectId;
  const numMap = new Map<string, number>();
  (orderRes.results || []).forEach((r: any, idx: number) => numMap.set(String(r.id), idx + 1));

  const url = `/aprgit?project=${encodeURIComponent(params.projectId)}`;
  for (const ch of params.changes) {
    const requestNumber = numMap.get(ch.id) || 1;
    const notifId = `${ch.id}:${params.eventType}`;
    const sha = params.shaOverride || ch.uploadedCommitSha || ch.commitSha;
    const title = params.eventType === "uploaded"
      ? `✅ #${requestNumber} Confirmado subido · ${projectName}`
      : `Petición #${requestNumber} · ${projectName}`;
    const body = params.eventType === "uploaded"
      ? `${ch.title}${sha ? ` · prod ${sha.slice(0, 8)}` : ""}`
      : `${ch.title}${ch.branch ? ` (${ch.branch})` : ""}`;
    const now = new Date().toISOString();

    const ins = await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `INSERT OR IGNORE INTO aprgit_notifications
       (id, project_id, project_name, change_id, request_number, event_type, title, body, commit_sha, url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING id`,
      [notifId, params.projectId, projectName, ch.id, requestNumber, params.eventType, title, body, sha || null, url, now],
      env,
      "george"
    );
    if (!ins.results?.length) continue;

    await broadcastWebPush(
      { id: notifId, projectId: params.projectId, projectName, changeId: ch.id, requestNumber, eventType: params.eventType, title, body, tag: `aprgit:${notifId}`, url, createdAt: now },
      env
    );
  }

  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `DELETE FROM aprgit_notifications WHERE id NOT IN (SELECT id FROM aprgit_notifications ORDER BY created_at DESC LIMIT 80)`,
    [],
    env,
    "george"
  ).catch(() => {});
}

export async function sendTestAprgitPush(env?: Record<string, any>) {
  await ensureNotifySchema(env);
  const now = new Date().toISOString();
  return broadcastWebPush(
    {
      id: `test:${Date.now()}`,
      projectId: "",
      projectName: "Aprgit",
      changeId: "test",
      requestNumber: 0,
      eventType: "uploaded",
      title: "✅ #0 Confirmado subido · Prueba Aprgit",
      body: "Las notificaciones web están activas en este navegador.",
      tag: `aprgit:test:${Date.now()}`,
      url: "/aprgit",
      createdAt: now
    },
    env
  );
}

export function runAprgitBackground(context: any, task: Promise<unknown>) {
  const safe = task.catch(() => {});
  if (typeof context?.waitUntil === "function") {
    context.waitUntil(safe);
    return undefined;
  }
  return safe;
}
