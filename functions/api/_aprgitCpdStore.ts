import { runD1Sql } from "./_cf";
import { APRGIT_D1_DATABASE_ID } from "./_aprgitStore";

export type CpdThreadStatus = "pending" | "seen" | "reviewed" | "approved";

export interface CpdMessage {
  id: string;
  threadId: string;
  role: "user" | "assistant" | "system";
  authorName?: string;
  authorEmail?: string;
  content: string;
  clientTimestamp?: string;
  createdAt: string;
}

export interface CpdThread {
  id: string;
  threadNumber: number;
  projectId?: string;
  projectName?: string;
  title: string;
  status: CpdThreadStatus;
  authorEmail?: string;
  authorName?: string;
  clientTimestamp?: string;
  seenAt?: string;
  seenBy?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
  messages: CpdMessage[];
}

let cpdSchemaReady = false;
let cpdSchemaPromise: Promise<void> | null = null;

async function ensureCpdSchema(env?: Record<string, any>): Promise<void> {
  if (cpdSchemaReady) return;
  if (cpdSchemaPromise) return cpdSchemaPromise;
  cpdSchemaPromise = (async () => {
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE TABLE IF NOT EXISTS aprgit_cpd_threads (
        id TEXT PRIMARY KEY,
        thread_number INTEGER NOT NULL,
        project_id TEXT,
        project_name TEXT,
        title TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        author_email TEXT,
        author_name TEXT,
        client_timestamp TEXT,
        seen_at TEXT,
        seen_by TEXT,
        reviewed_at TEXT,
        reviewed_by TEXT,
        approved_at TEXT,
        approved_by TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      [],
      env,
      "george"
    );
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE TABLE IF NOT EXISTS aprgit_cpd_messages (
        id TEXT PRIMARY KEY,
        thread_id TEXT NOT NULL,
        role TEXT NOT NULL,
        author_name TEXT,
        author_email TEXT,
        content TEXT NOT NULL,
        client_timestamp TEXT,
        created_at TEXT NOT NULL
      )`,
      [],
      env,
      "george"
    );
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `CREATE INDEX IF NOT EXISTS idx_cpd_messages_thread ON aprgit_cpd_messages(thread_id, created_at ASC)`,
      [],
      env,
      "george"
    );
    cpdSchemaReady = true;
  })().finally(() => {
    cpdSchemaPromise = null;
  });
  return cpdSchemaPromise;
}

const mapMessage = (r: any): CpdMessage => ({
  id: r.id,
  threadId: r.thread_id,
  role: (r.role || "user") as CpdMessage["role"],
  ...(r.author_name ? { authorName: r.author_name } : {}),
  ...(r.author_email ? { authorEmail: r.author_email } : {}),
  content: String(r.content || ""),
  ...(r.client_timestamp ? { clientTimestamp: r.client_timestamp } : {}),
  createdAt: r.created_at,
});

const mapThread = (r: any, messages: CpdMessage[]): CpdThread => ({
  id: r.id,
  threadNumber: Number(r.thread_number) || 1,
  ...(r.project_id ? { projectId: r.project_id } : {}),
  ...(r.project_name ? { projectName: r.project_name } : {}),
  title: String(r.title || ""),
  status: (r.status || "pending") as CpdThreadStatus,
  ...(r.author_email ? { authorEmail: r.author_email } : {}),
  ...(r.author_name ? { authorName: r.author_name } : {}),
  ...(r.client_timestamp ? { clientTimestamp: r.client_timestamp } : {}),
  ...(r.seen_at ? { seenAt: r.seen_at } : {}),
  ...(r.seen_by ? { seenBy: r.seen_by } : {}),
  ...(r.reviewed_at ? { reviewedAt: r.reviewed_at } : {}),
  ...(r.reviewed_by ? { reviewedBy: r.reviewed_by } : {}),
  ...(r.approved_at ? { approvedAt: r.approved_at } : {}),
  ...(r.approved_by ? { approvedBy: r.approved_by } : {}),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  messages,
});

export async function listCpdThreadsD1(env?: Record<string, any>): Promise<CpdThread[]> {
  await ensureCpdSchema(env);
  const [tRes, mRes] = await Promise.all([
    runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT * FROM aprgit_cpd_threads ORDER BY thread_number DESC`, [], env, "george"),
    runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT * FROM aprgit_cpd_messages ORDER BY created_at ASC, rowid ASC`, [], env, "george"),
  ]);
  const msgMap = new Map<string, CpdMessage[]>();
  for (const row of mRes.results || []) {
    const m = mapMessage(row);
    const list = msgMap.get(m.threadId) || [];
    list.push(m);
    msgMap.set(m.threadId, list);
  }
  return (tRes.results || []).map((r: any) => mapThread(r, msgMap.get(r.id) || []));
}

export async function createCpdThreadD1(
  input: {
    title: string;
    projectId?: string;
    projectName?: string;
    authorEmail?: string;
    authorName?: string;
    clientTimestamp?: string;
    initialMessages: Array<{ role: "user" | "assistant" | "system"; authorName?: string; authorEmail?: string; content: string }>;
  },
  env?: Record<string, any>
): Promise<CpdThread> {
  await ensureCpdSchema(env);
  const maxRes = await runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT COALESCE(MAX(thread_number), 0) AS maxNum FROM aprgit_cpd_threads`, [], env, "george");
  const threadNumber = Number(maxRes.results?.[0]?.maxNum || 0) + 1;
  const now = new Date().toISOString();
  const id = `cpd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `INSERT INTO aprgit_cpd_threads (id, thread_number, project_id, project_name, title, status, author_email, author_name, client_timestamp, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
    [id, threadNumber, input.projectId || null, input.projectName || null, input.title, input.authorEmail || null, input.authorName || null, input.clientTimestamp || null, now, now],
    env,
    "george"
  );

  const insertedMsgs: CpdMessage[] = [];
  for (let i = 0; i < input.initialMessages.length; i++) {
    const m = input.initialMessages[i];
    if (!m.content.trim()) continue;
    const msgId = `cpdmsg_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    const msgTs = new Date(Date.now() + i * 5).toISOString();
    await runD1Sql(
      APRGIT_D1_DATABASE_ID,
      `INSERT INTO aprgit_cpd_messages (id, thread_id, role, author_name, author_email, content, client_timestamp, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [msgId, id, m.role, m.authorName || input.authorName || null, m.authorEmail || input.authorEmail || null, m.content.trim(), input.clientTimestamp || null, msgTs],
      env,
      "george"
    );
    insertedMsgs.push({ id: msgId, threadId: id, role: m.role, authorName: m.authorName, authorEmail: m.authorEmail, content: m.content.trim(), clientTimestamp: input.clientTimestamp, createdAt: msgTs });
  }

  return {
    id,
    threadNumber,
    projectId: input.projectId,
    projectName: input.projectName,
    title: input.title,
    status: "pending",
    authorEmail: input.authorEmail,
    authorName: input.authorName,
    clientTimestamp: input.clientTimestamp,
    createdAt: now,
    updatedAt: now,
    messages: insertedMsgs,
  };
}

export async function addCpdMessageD1(
  input: { threadId: string; role: "user" | "assistant" | "system"; authorName?: string; authorEmail?: string; content: string; clientTimestamp?: string },
  env?: Record<string, any>
): Promise<CpdMessage | null> {
  await ensureCpdSchema(env);
  const exists = await runD1Sql(APRGIT_D1_DATABASE_ID, `SELECT id FROM aprgit_cpd_threads WHERE id = ? LIMIT 1`, [input.threadId], env, "george");
  if (!exists.results?.[0]?.id) return null;
  const msgId = `cpdmsg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `INSERT INTO aprgit_cpd_messages (id, thread_id, role, author_name, author_email, content, client_timestamp, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [msgId, input.threadId, input.role, input.authorName || null, input.authorEmail || null, input.content.trim(), input.clientTimestamp || null, now],
    env,
    "george"
  );
  await runD1Sql(APRGIT_D1_DATABASE_ID, `UPDATE aprgit_cpd_threads SET updated_at = ? WHERE id = ?`, [now, input.threadId], env, "george");
  return { id: msgId, threadId: input.threadId, role: input.role, authorName: input.authorName, authorEmail: input.authorEmail, content: input.content.trim(), clientTimestamp: input.clientTimestamp, createdAt: now };
}

export async function updateCpdThreadStatusD1(
  id: string,
  status: CpdThreadStatus,
  actorLabel?: string,
  env?: Record<string, any>
): Promise<boolean> {
  await ensureCpdSchema(env);
  const now = new Date().toISOString();
  const res = await runD1Sql(
    APRGIT_D1_DATABASE_ID,
    `UPDATE aprgit_cpd_threads SET
      status = ?,
      seen_at = CASE WHEN ? = 'seen' THEN COALESCE(seen_at, ?) ELSE seen_at END,
      seen_by = CASE WHEN ? = 'seen' THEN COALESCE(?, seen_by) ELSE seen_by END,
      reviewed_at = CASE WHEN ? = 'reviewed' THEN ? ELSE reviewed_at END,
      reviewed_by = CASE WHEN ? = 'reviewed' THEN COALESCE(?, reviewed_by) ELSE reviewed_by END,
      approved_at = CASE WHEN ? = 'approved' THEN ? ELSE approved_at END,
      approved_by = CASE WHEN ? = 'approved' THEN COALESCE(?, approved_by) ELSE approved_by END,
      updated_at = ?
     WHERE id = ?`,
    [status, status, now, status, actorLabel || null, status, now, status, actorLabel || null, status, now, status, actorLabel || null, now, id],
    env,
    "george"
  );
  return Number(res.meta?.changes || 0) > 0;
}

export async function deleteCpdThreadD1(id: string, env?: Record<string, any>): Promise<void> {
  await ensureCpdSchema(env);
  await runD1Sql(APRGIT_D1_DATABASE_ID, `DELETE FROM aprgit_cpd_messages WHERE thread_id = ?`, [id], env, "george");
  await runD1Sql(APRGIT_D1_DATABASE_ID, `DELETE FROM aprgit_cpd_threads WHERE id = ?`, [id], env, "george");
}
