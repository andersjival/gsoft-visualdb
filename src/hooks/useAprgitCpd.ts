import { useCallback, useEffect, useMemo, useState } from "react";
import { CpdThread, CpdThreadStatus } from "../types/aprgitCpd";
import {
  getDefaultVisualAccountEmail,
  getStoredUserEmail,
  resolveConnectedUserEmail,
  resolveUserDisplayName,
  setStoredUserEmail,
  setStoredUserName,
} from "../services/auth";
import {
  addCpdMessage,
  createCpdThread,
  deleteCpdThread,
  fetchCpdThreads,
  updateCpdThreadStatus,
} from "../services/aprgitCpdApi";

const readThreadParam = () => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("hilo") : null);

export interface CpdAuthorOption {
  email: string;
  label: string;
  threadCount: number;
  messageCount: number;
}

export function useAprgitCpd() {
  const [threads, setThreads] = useState<CpdThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(() => readThreadParam());
  const [statusFilter, setStatusFilter] = useState<"all" | CpdThreadStatus>("all");
  const [authorFilter, setAuthorFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"threads" | "grouped">("threads");
  const [search, setSearch] = useState("");
  const [activeEmail, setActiveEmail] = useState<string>(() => getStoredUserEmail() || getDefaultVisualAccountEmail());
  const [activeName, setActiveName] = useState<string>(() => resolveUserDisplayName(getStoredUserEmail() || getDefaultVisualAccountEmail()));
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    resolveConnectedUserEmail().then((resolved) => {
      if (resolved && !getStoredUserEmail()) {
        setActiveEmail(resolved);
        setActiveName(resolveUserDisplayName(resolved));
        setStoredUserEmail(resolved);
      }
    }).catch(() => {});
  }, []);

  const saveIdentity = useCallback((email: string, name?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) return;
    setStoredUserEmail(cleanEmail);
    const resolvedName = (name || "").trim() || resolveUserDisplayName(cleanEmail);
    setStoredUserName(resolvedName);
    setActiveEmail(cleanEmail);
    setActiveName(resolvedName);
  }, []);

  const selectThread = useCallback((id: string | null) => {
    setActiveId(id);
    if (typeof window !== "undefined") {
      const base = window.location.pathname;
      const next = id ? `${base}?hilo=${encodeURIComponent(id)}` : base;
      window.history.replaceState(null, "", next);
    }
  }, []);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCpdThreads();
      setThreads(list);
      setActiveId((prev) => (prev && list.some((t) => t.id === prev) ? prev : list[0]?.id || null));
    } catch (e: any) {
      setError(e.message || "Error al cargar consultas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const authorOptions = useMemo<CpdAuthorOption[]>(() => {
    const map = new Map<string, { label: string; threads: Set<string>; msgs: number }>();
    const touch = (emailRaw?: string, nameRaw?: string, threadId?: string, countMsg = false) => {
      const email = String(emailRaw || "").trim().toLowerCase();
      if (!email || !email.includes("@")) return;
      const entry = map.get(email) || {
        label: resolveUserDisplayName(email) || nameRaw?.trim() || email.split("@")[0],
        threads: new Set<string>(),
        msgs: 0,
      };
      if (threadId) entry.threads.add(threadId);
      if (countMsg) entry.msgs += 1;
      map.set(email, entry);
    };
    for (const t of threads) {
      touch(t.authorEmail, t.authorName, t.id, false);
      for (const m of t.messages) {
        if (m.role === "user") touch(m.authorEmail || t.authorEmail, m.authorName || t.authorName, t.id, true);
      }
    }
    return Array.from(map.entries())
      .map(([email, v]) => ({ email, label: v.label, threadCount: v.threads.size, messageCount: v.msgs }))
      .sort((a, b) => b.messageCount - a.messageCount || a.label.localeCompare(b.label));
  }, [threads]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const af = authorFilter.trim().toLowerCase();
    return threads.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (af !== "all") {
        const matchesAuthor =
          String(t.authorEmail || "").trim().toLowerCase() === af ||
          t.messages.some((m) => m.role === "user" && String(m.authorEmail || t.authorEmail || "").trim().toLowerCase() === af);
        if (!matchesAuthor) return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        `#${t.threadNumber}`.includes(q) ||
        (t.projectName || "").toLowerCase().includes(q) ||
        (t.authorEmail || "").toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q) || (m.authorEmail || "").toLowerCase().includes(q))
      );
    });
  }, [threads, statusFilter, authorFilter, search]);

  const activeThread = useMemo(
    () => filteredThreads.find((t) => t.id === activeId) || filteredThreads[0] || null,
    [filteredThreads, activeId]
  );

  const selectAuthorFilter = useCallback((nextEmail: string) => {
    setAuthorFilter(nextEmail);
    setViewMode(nextEmail !== "all" ? "grouped" : "threads");
  }, []);

  const handleCreateThread = async (input: { title: string; projectName?: string; question: string; authorEmail?: string; authorName?: string }) => {
    setBusy(true);
    setError(null);
    try {
      const targetEmail = (input.authorEmail || activeEmail || "").trim().toLowerCase();
      const targetName = (input.authorName || activeName || "").trim();
      if (targetEmail && targetEmail.includes("@")) saveIdentity(targetEmail, targetName);
      const res = await createCpdThread({ ...input, authorEmail: targetEmail, authorName: targetName });
      setThreads(res.threads);
      selectThread(res.thread.id);
      setNotice(`Hilo #${res.thread.threadNumber} creado por ${targetEmail}.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddMessage = async (threadId: string, content: string) => {
    if (!content.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const next = await addCpdMessage(threadId, content, "user", { authorEmail: activeEmail, authorName: activeName });
      setThreads(next);
      setNotice(`Consulta agregada al hilo (${activeEmail}).`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSetStatus = async (threadId: string, status: CpdThreadStatus) => {
    setBusy(true);
    setError(null);
    try {
      const next = await updateCpdThreadStatus(threadId, status, { authorEmail: activeEmail, authorName: activeName });
      setThreads(next);
      const label = status === "seen" ? "Visto" : status === "reviewed" ? "Revisado" : status === "approved" ? "Aprobado" : "Pendiente";
      setNotice(`Hilo marcado como ${label}.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    setBusy(true);
    setError(null);
    try {
      const next = await deleteCpdThread(threadId);
      setThreads(next);
      selectThread(next[0]?.id || null);
      setNotice("Hilo eliminado.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return {
    threads, filteredThreads, activeThread,
    statusFilter, setStatusFilter,
    authorFilter, selectAuthorFilter, authorOptions,
    viewMode, setViewMode,
    activeEmail, activeName, saveIdentity,
    search, setSearch,
    loading, busy, error, setError, notice, setNotice,
    selectThread, loadThreads, handleCreateThread, handleAddMessage, handleSetStatus, handleDeleteThread,
  };
}
