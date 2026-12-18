import { useCallback, useEffect, useMemo, useState } from "react";
import { CpdThread, CpdThreadStatus } from "../types/aprgitCpd";
import {
  addCpdMessage,
  createCpdThread,
  deleteCpdThread,
  fetchCpdThreads,
  updateCpdThreadStatus,
} from "../services/aprgitCpdApi";

const readThreadParam = () => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("hilo") : null);

export function useAprgitCpd() {
  const [threads, setThreads] = useState<CpdThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(() => readThreadParam());
  const [statusFilter, setStatusFilter] = useState<"all" | CpdThreadStatus>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        `#${t.threadNumber}`.includes(q) ||
        (t.projectName || "").toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    });
  }, [threads, statusFilter, search]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) || filteredThreads[0] || null,
    [threads, activeId, filteredThreads]
  );

  const handleCreateThread = async (input: { title: string; projectName?: string; question: string }) => {
    setBusy(true);
    setError(null);
    try {
      const res = await createCpdThread(input);
      setThreads(res.threads);
      selectThread(res.thread.id);
      setNotice(`Hilo #${res.thread.threadNumber} creado.`);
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
      const next = await addCpdMessage(threadId, content, "user");
      setThreads(next);
      setNotice("Consulta agregada al hilo.");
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
      const next = await updateCpdThreadStatus(threadId, status);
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
    threads,
    filteredThreads,
    activeThread,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    loading,
    busy,
    error,
    setError,
    notice,
    setNotice,
    selectThread,
    loadThreads,
    handleCreateThread,
    handleAddMessage,
    handleSetStatus,
    handleDeleteThread,
  };
}
