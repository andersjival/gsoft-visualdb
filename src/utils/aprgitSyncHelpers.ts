import { AprgitChangeItem, AprgitProjectSummary } from "../types/aprgit";
import { AprgitWorkflowRunInfo } from "../services/aprgitApi";

const ACTIVE_RUN_STATUSES = new Set(["queued", "in_progress", "waiting", "pending"]);

export function isAprgitRunActive(run: AprgitWorkflowRunInfo | null | undefined): boolean {
  return Boolean(run && !run.staleQueue && ACTIVE_RUN_STATUSES.has(run.status));
}

export function computeAprgitCounts(changes: AprgitChangeItem[]): AprgitProjectSummary["counts"] {
  const counts: AprgitProjectSummary["counts"] = {
    pending: 0,
    reviewed: 0,
    approved: 0,
    rejected: 0,
    uploaded: 0,
    total: changes.length
  };
  for (const c of changes) {
    if (c.status in counts) counts[c.status] += 1;
  }
  return counts;
}

export function hasNewlyUploadedChanges(prev: AprgitChangeItem[], next: AprgitChangeItem[]): boolean {
  if (!prev.length) return false;
  const prevMap = new Map(prev.map((c) => [c.id, c.status]));
  return next.some((c) => c.status === "uploaded" && prevMap.get(c.id) === "approved");
}

export function isRunStalledWithApproved(
  run: AprgitWorkflowRunInfo | null | undefined,
  changes: AprgitChangeItem[]
): boolean {
  if (!run || run.optimistic || run.status !== "completed" || run.conclusion !== "success") return false;
  const approved = changes.filter((c) => c.status === "approved");
  if (approved.length === 0) return false;
  const runTs = run.updatedAt ? Date.parse(run.updatedAt) : NaN;
  if (Number.isNaN(runTs)) return false;
  return approved.some((c) => {
    const appTs = Date.parse(c.approvedAt || c.updatedAt);
    return !Number.isNaN(appTs) && appTs <= runTs;
  });
}

export function shouldKeepOptimisticRun(
  prevRun: AprgitWorkflowRunInfo | null,
  fetchedRun: AprgitWorkflowRunInfo | null
): boolean {
  if (!prevRun?.optimistic || !prevRun.createdAt) return false;
  const optMs = Date.parse(prevRun.createdAt);
  if (Number.isNaN(optMs) || Date.now() - optMs > 12000) return false;
  if (!fetchedRun) return true;
  if (isAprgitRunActive(fetchedRun)) return false;
  const runMs = Date.parse(fetchedRun.createdAt || fetchedRun.updatedAt || "");
  return !Number.isNaN(runMs) && runMs < optMs - 3000;
}
