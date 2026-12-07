import { useState, useEffect, useCallback } from "react";
import { AprgitDeployLogSnapshot } from "../types/aprgit";
import { fetchAprgitDeployLogs } from "../services/aprgitApi";

const ACTIVE_STATUSES = new Set(["queued", "in_progress", "waiting", "pending"]);

export function formatStepDuration(startedAt?: string, completedAt?: string): string {
  if (!startedAt) return "";
  const start = Date.parse(startedAt);
  const end = completedAt ? Date.parse(completedAt) : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return "";
  const sec = Math.round((end - start) / 1000);
  return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

export function useAprgitDeployLog(projectId: string | null, open: boolean, itemStatus?: string) {
  const [snapshot, setSnapshot] = useState<AprgitDeployLogSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!projectId || !open) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const data = await fetchAprgitDeployLogs(projectId);
      setSnapshot(data);
    } catch (err: any) {
      setError(err.message || "Error al consultar logs");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [projectId, open]);

  useEffect(() => {
    if (!open || !projectId) {
      setSnapshot(null);
      setError(null);
      return;
    }
    void load(false);
  }, [open, projectId, load]);

  const runStatus = snapshot?.run?.status || "";
  const isLive = ACTIVE_STATUSES.has(runStatus) || (itemStatus === "approved" && !snapshot?.reason);

  useEffect(() => {
    if (!open || !projectId || !isLive) return;
    const poll = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) void load(true);
    }, 2000);
    const onWake = () => {
      if (typeof document === "undefined" || !document.hidden) void load(true);
    };
    window.addEventListener("focus", onWake);
    document.addEventListener("visibilitychange", onWake);
    return () => {
      clearInterval(poll);
      window.removeEventListener("focus", onWake);
      document.removeEventListener("visibilitychange", onWake);
    };
  }, [open, projectId, isLive, load]);

  return { snapshot, loading, error, isLive, refresh: () => load(false) };
}
