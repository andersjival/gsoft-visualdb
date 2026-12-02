import { useState, useEffect, useCallback } from "react";
import {
  D1Database,
  TableSummary,
  TableColumn,
  AiApiMetrics,
  DbPlanMetrics,
  AccountKey,
  DailyNeuronItem,
  NeuronLogItem
} from "../types";
import {
  fetchTables,
  fetchTableData,
  mutateRow,
  fetchAiStatus,
  fetchDbMetrics,
  getActiveAccount,
  setActiveAccount
} from "../services/api";

export function useVisualDB() {
  const [account, setAccount] = useState<AccountKey>(getActiveAccount());
  const [selectedDb, setSelectedDbState] = useState<D1Database | null>(null);
  const [tables, setTables] = useState<TableSummary[]>([]);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);

  const [columns, setColumns] = useState<TableColumn[]>([]);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const [loading, setLoading] = useState(false);
  const [loadingTables, setLoadingTables] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [aiOnline, setAiOnline] = useState(false);
  const [aiMetrics, setAiMetrics] = useState<Partial<AiApiMetrics> | null>(null);
  const [aiDaily, setAiDaily] = useState<DailyNeuronItem[]>([]);
  const [aiNeuronLogs, setAiNeuronLogs] = useState<NeuronLogItem[]>([]);

  const [metrics, setMetrics] = useState<DbPlanMetrics | null>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(false);

  const setSelectedDb = useCallback((db: D1Database | null) => {
    setSelectedDbState(db);
    setPage(1);
    setSearch("");
    setSortCol("");
    if (db?.accountKey) {
      setActiveAccount(db.accountKey);
      setAccount(db.accountKey);
    }
    if (!db) {
      setTables([]);
      setSelectedTable(null);
      setRows([]);
      setColumns([]);
      setMetrics(null);
    }
  }, []);

  const switchAccount = useCallback((newAccount: AccountKey) => {
    setActiveAccount(newAccount);
    setAccount(newAccount);
  }, []);

  const loadMetrics = useCallback(async (dbId?: string, accountKey?: string) => {
    const id = dbId || selectedDb?.uuid;
    const acc = accountKey || selectedDb?.accountKey;
    if (!id) return;
    try {
      setLoadingMetrics(true);
      const data = await fetchDbMetrics(id, acc);
      setMetrics(data);
    } catch (err: any) {
      console.error("Error al cargar métricas:", err);
    } finally {
      setLoadingMetrics(false);
    }
  }, [selectedDb]);

  const loadTables = useCallback(async (db: D1Database) => {
    try {
      setLoadingTables(true);
      setError(null);
      const tbls = await fetchTables(db.uuid, db.accountKey);
      setTables(tbls);
      setSelectedTable(tbls.length > 0 ? tbls[0].name : null);
      if (tbls.length === 0) { setRows([]); setColumns([]); }
    } catch (err: any) {
      setError(err.message);
      setTables([]);
      setSelectedTable(null);
      setRows([]);
      setColumns([]);
    } finally {
      setLoadingTables(false);
    }
  }, []);

  const loadTableData = useCallback(async () => {
    if (!selectedDb || !selectedTable) return;
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTableData({
        dbId: selectedDb.uuid,
        table: selectedTable,
        page, limit, search, sort: sortCol, order: sortOrder,
        accountKey: selectedDb.accountKey
      });
      setColumns(data.columns);
      setRows(data.rows);
      setTotalRows(data.total);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedDb, selectedTable, page, limit, search, sortCol, sortOrder]);

  const checkAiApi = useCallback(async () => {
    const res = await fetchAiStatus();
    setAiOnline(res.online);
    setAiMetrics(res.summary);
    setAiDaily(res.daily || []);
    setAiNeuronLogs(res.neuronLogs || []);
  }, []);

  useEffect(() => {
    if (selectedDb) {
      loadTables(selectedDb);
      loadMetrics(selectedDb.uuid, selectedDb.accountKey);
      if (selectedDb.name.includes("agent")) checkAiApi();
    }
  }, [selectedDb, loadTables, loadMetrics, checkAiApi]);

  useEffect(() => {
    if (selectedDb && selectedTable) loadTableData();
  }, [selectedDb, selectedTable, page, limit, search, sortCol, sortOrder, loadTableData]);

  useEffect(() => {
    let lastRevalidation = 0;
    const handleRevalidate = () => {
      const now = Date.now();
      if (now - lastRevalidation < 1500) return;
      if (document.visibilityState === "visible" && selectedDb && selectedTable) {
        lastRevalidation = now;
        loadTableData();
      }
    };
    window.addEventListener("focus", handleRevalidate);
    document.addEventListener("visibilitychange", handleRevalidate);
    return () => {
      window.removeEventListener("focus", handleRevalidate);
      document.removeEventListener("visibilitychange", handleRevalidate);
    };
  }, [selectedDb, selectedTable, loadTableData]);

  const deleteRow = async (pkCol: string, pkVal: any) => {
    if (!selectedDb || !selectedTable) return;
    try {
      setLoading(true);
      setError(null);
      await mutateRow({
        dbId: selectedDb.uuid,
        table: selectedTable,
        action: "delete",
        pkColumn: pkCol,
        pkValue: pkVal,
        account: selectedDb.accountKey
      });
      await loadTableData();
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    account, switchAccount,
    selectedDb, setSelectedDb,
    tables, selectedTable, setSelectedTable,
    columns, rows, totalRows, page, setPage, limit, setLimit,
    search, setSearch, sortCol, setSortCol, sortOrder, setSortOrder,
    loading, loadingTables, error, setError,
    loadTableData, deleteRow,
    aiOnline, aiMetrics, aiDaily, aiNeuronLogs, checkAiApi,
    metrics, loadingMetrics, loadMetrics
  };
}
