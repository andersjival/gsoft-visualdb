import { AprgitDbImpactLevel, AprgitDbImpactSummary } from "./_aprgitStore";
import { ghHeaders, resolveGithubToken } from "./_aprgitGithub";

const VALID_LEVELS: AprgitDbImpactLevel[] = ["none", "additive", "destructive"];
const SCANNED_FILE_RE = /(^(functions|migrations)\/.*\.(ts|tsx|js|jsx|cjs|mjs|sql)$|\.sql$)/i;
const IGNORED_FILE_RE = /(\/__tests__\/|\.(test|spec)\.|db-migration-guard\.cjs$)/i;

export function parseDbImpactInput(
  rawLevel?: unknown,
  rawSummary?: unknown
): { dbImpact?: AprgitDbImpactLevel; dbImpactSummary?: AprgitDbImpactSummary } {
  const levelStr = String(rawLevel || "").trim().toLowerCase() as AprgitDbImpactLevel;
  let parsedSummary: AprgitDbImpactSummary | undefined;
  if (rawSummary && typeof rawSummary === "object") {
    parsedSummary = rawSummary as AprgitDbImpactSummary;
  } else if (typeof rawSummary === "string" && rawSummary.trim().startsWith("{")) {
    try { parsedSummary = JSON.parse(rawSummary) as AprgitDbImpactSummary; } catch {}
  }
  const dbImpact = VALID_LEVELS.includes(levelStr)
    ? levelStr
    : parsedSummary?.level && VALID_LEVELS.includes(parsedSummary.level)
      ? parsedSummary.level
      : undefined;
  return {
    ...(dbImpact && dbImpact !== "none" ? { dbImpact } : {}),
    ...(parsedSummary && parsedSummary.items?.length ? { dbImpactSummary: parsedSummary } : {})
  };
}

function scanPatchLines(file: string, patch: string) {
  const added = patch
    .split(/\r?\n/)
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
    .map((l) => l.slice(1))
    .join("\n");
  if (!added) return [];

  const items: AprgitDbImpactSummary["items"] = [];
  const rules: Array<{ kind: "additive" | "destructive"; op: string; re: RegExp; label: (m: RegExpExecArray) => string; table?: (m: RegExpExecArray) => string }> = [
    { kind: "destructive", op: "DROP_TABLE", re: /\bDROP\s+TABLE(?:\s+IF\s+EXISTS)?\s+["'`\[]?([a-zA-Z0-9_]+)/gi, label: (m) => `DROP TABLE ${m[1]}`, table: (m) => m[1] },
    { kind: "destructive", op: "DROP_COLUMN", re: /\bALTER\s+TABLE\s+["'`\[]?([a-zA-Z0-9_]+)["'`\]]?\s+DROP\s+(?:COLUMN\s+)?["'`\[]?([a-zA-Z0-9_]+)/gi, label: (m) => `DROP COLUMN ${m[1]}.${m[2]}`, table: (m) => m[1] },
    { kind: "destructive", op: "RENAME", re: /\bALTER\s+TABLE\s+["'`\[]?([a-zA-Z0-9_]+)["'`\]]?\s+RENAME\s+(?:COLUMN\s+([a-zA-Z0-9_]+)\s+TO\s+([a-zA-Z0-9_]+)|TO\s+([a-zA-Z0-9_]+))/gi, label: (m) => `RENAME ${m[1]}`, table: (m) => m[1] },
    { kind: "destructive", op: "TRUNCATE", re: /\bTRUNCATE\s+(?:TABLE\s+)?["'`\[]?([a-zA-Z0-9_]+)/gi, label: (m) => `TRUNCATE ${m[1]}`, table: (m) => m[1] },
    { kind: "additive", op: "CREATE_TABLE", re: /\bCREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+["'`\[]?([a-zA-Z0-9_]+)/gi, label: (m) => `CREATE TABLE ${m[1]}`, table: (m) => m[1] },
    { kind: "additive", op: "ADD_COLUMN", re: /\bALTER\s+TABLE\s+["'`\[]?([a-zA-Z0-9_]+)["'`\]]?\s+ADD\s+(?:COLUMN\s+)?["'`\[]?([a-zA-Z0-9_]+)/gi, label: (m) => `ADD COLUMN ${m[1]}.${m[2]}`, table: (m) => m[1] },
    { kind: "additive", op: "CREATE_INDEX", re: /\bCREATE\s+(?:UNIQUE\s+)?INDEX(?:\s+IF\s+NOT\s+EXISTS)?\s+["'`\[]?([a-zA-Z0-9_]+)/gi, label: (m) => `CREATE INDEX ${m[1]}` }
  ];

  const seen = new Set<string>();
  for (const r of rules) {
    r.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = r.re.exec(added)) !== null) {
      const statement = r.label(m);
      const key = `${file}:${r.op}:${statement}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ file, kind: r.kind, op: r.op, table: r.table ? r.table(m) : undefined, statement });
    }
  }
  return items;
}

export async function analyzeCommitDbImpactOnDemand(
  repo: string,
  sha: string,
  env?: Record<string, any>
): Promise<AprgitDbImpactSummary> {
  const empty: AprgitDbImpactSummary = { level: "none", summary: "", items: [], tables: [], files: [] };
  if (!repo || !sha) return empty;
  const ghCtx = await resolveGithubToken(repo, env, "contents");
  if (!ghCtx) return empty;

  const res = await fetch(`https://api.github.com/repos/${repo}/commits/${encodeURIComponent(sha)}`, {
    headers: ghHeaders(ghCtx.token)
  }).catch(() => null);
  if (!res?.ok) return empty;

  const data: any = await res.json().catch(() => null);
  const files = Array.isArray(data?.files) ? data.files : [];
  const items: AprgitDbImpactSummary["items"] = [];
  for (const f of files) {
    const filename = String(f?.filename || "");
    if (!SCANNED_FILE_RE.test(filename) || IGNORED_FILE_RE.test(filename) || !f?.patch) continue;
    items.push(...scanPatchLines(filename, String(f.patch)));
  }
  if (!items.length) return empty;

  const level: AprgitDbImpactLevel = items.some((i) => i.kind === "destructive") ? "destructive" : "additive";
  const prefix = level === "destructive" ? "Cambios destructivos en BD" : "Cambios aditivos en BD";
  return {
    level,
    summary: `${prefix}: ${items.slice(0, 6).map((i) => i.statement).join(", ")}`,
    items: items.slice(0, 15),
    tables: Array.from(new Set(items.map((i) => i.table).filter(Boolean) as string[])),
    files: Array.from(new Set(items.map((i) => i.file)))
  };
}
