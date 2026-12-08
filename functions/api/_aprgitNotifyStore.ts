import { runD1Sql } from "./_cf";
import { APRGIT_D1_DATABASE_ID, getSetting, setSetting } from "./_aprgitStore";
import { generateVapidKeys, VapidKeyPair } from "./_aprgitPushCrypto";

export type AprgitNotificationEventType = "created" | "uploaded";

export interface AprgitNotificationRecord {
  id: string;
  projectId: string;
  projectName: string;
  changeId: string;
  requestNumber: number;
  eventType: AprgitNotificationEventType;
  title: string;
  body: string;
  commitSha?: string;
  url: string;
  createdAt: string;
}

export interface PushSubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

let notifySchemaReady = false;
let notifySchemaPromise: Promise<void> | null = null;

export async function ensureNotifySchema(env?: Record<string, any>): Promise<void> {
  if (notifySchemaReady) return;
  if (notifySchemaPromise) return notifySchemaPromise;
  notifySchemaPromise = (async () => {
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE TABLE IF NOT EXISTS aprgit_push_subscriptions (
        endpoint TEXT PRIMARY KEY,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_email TEXT,
        user_name TEXT,
        user_agent TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      [],
      env,
      "george"
    );
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE TABLE IF NOT EXISTS aprgit_notifications (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        project_name TEXT NOT NULL,
        change_id TEXT NOT NULL,
        request_number INTEGER NOT NULL,
        event_type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        commit_sha TEXT,
        url TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      [],
      env,
      "george"
    );
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE INDEX IF NOT EXISTS idx_aprgit_notifications_created ON aprgit_notifications(created_at DESC)`,
      [],
      env,
      "george"
    );
    notifySchemaReady = true;
  })().finally(() => {
    notifySchemaPromise = null;
  });
  return notifySchemaPromise;
}

export async function getOrCreateVapidKeys(env?: Record<string, any>): Promise<VapidKeyPair> {
  const raw = await getSetting("vapid-keys", env);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as VapidKeyPair;
      if (parsed?.publicKeyB64Url && parsed?.privateJwk?.d) return parsed;
    } catch {}
  }
  const created = await generateVapidKeys();
  await setSetting("vapid-keys", JSON.stringify(created), env);
  return created;
}

export async function upsertPushSubscription(
  sub: { endpoint: string; p256dh: string; auth: string; userEmail?: string; userName?: string; userAgent?: string },
  env?: Record<string, any>
): Promise<void> {
  await ensureNotifySchema(env);
  const now = new Date().toISOString();
  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `INSERT INTO aprgit_push_subscriptions (endpoint, p256dh, auth, user_email, user_name, user_agent, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       user_email = COALESCE(excluded.user_email, aprgit_push_subscriptions.user_email),
       user_name = COALESCE(excluded.user_name, aprgit_push_subscriptions.user_name),
       user_agent = COALESCE(excluded.user_agent, aprgit_push_subscriptions.user_agent),
       updated_at = excluded.updated_at`,
    [sub.endpoint, sub.p256dh, sub.auth, sub.userEmail || null, sub.userName || null, sub.userAgent || null, now, now],
    env,
    "george"
  );
}

export async function deletePushSubscription(endpoint: string, env?: Record<string, any>): Promise<void> {
  await ensureNotifySchema(env);
  await runD1Sql(APRGIT_D1_DATABASE_ID, `DELETE FROM aprgit_push_subscriptions WHERE endpoint = ?`, [endpoint], env, "george");
}

export async function hasPushSubscription(endpoint: string, env?: Record<string, any>): Promise<boolean> {
  if (!endpoint) return false;
  await ensureNotifySchema(env);
  const res = await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `SELECT endpoint FROM aprgit_push_subscriptions WHERE endpoint = ? LIMIT 1`,
    [endpoint],
    env,
    "george"
  );
  return Boolean(res.results?.length);
}

export async function listPushSubscriptions(env?: Record<string, any>): Promise<PushSubscriptionRow[]> {
  await ensureNotifySchema(env);
  const res = await runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT endpoint, p256dh, auth FROM aprgit_push_subscriptions`, [], env, "george");
  return (res.results || []) as PushSubscriptionRow[];
}

export async function listRecentNotifications(env?: Record<string, any>, limit = 35): Promise<AprgitNotificationRecord[]> {
  await ensureNotifySchema(env);
  const res = await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `SELECT * FROM aprgit_notifications ORDER BY created_at DESC LIMIT ?`,
    [limit],
    env,
    "george"
  );
  return (res.results || []).map((r: any) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    projectName: String(r.project_name),
    changeId: String(r.change_id),
    requestNumber: Number(r.request_number || 1),
    eventType: (r.event_type === "uploaded" ? "uploaded" : "created") as AprgitNotificationEventType,
    title: String(r.title),
    body: String(r.body),
    ...(r.commit_sha ? { commitSha: String(r.commit_sha) } : {}),
    url: String(r.url || "/aprgit"),
    createdAt: String(r.created_at)
  }));
}
