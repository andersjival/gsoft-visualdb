import { useState } from "react";
import { AprgitChangeItem, AprgitDbImpactSummary } from "../types/aprgit";
import { executeAprgitRollbackApi, preflightAprgitRollbackApi } from "../services/aprgitRollbackApi";
import { AprgitNoticeState } from "./useAprgit";

interface UseAprgitRollbackParams {
  projectId: string | null;
  setBusyId: (id: string | null) => void;
  setError: (err: string | null) => void;
  setNotice: (notice: AprgitNoticeState | null) => void;
  onReverted: () => Promise<void>;
}

export function useAprgitRollback({
  projectId,
  setBusyId,
  setError,
  setNotice,
  onReverted
}: UseAprgitRollbackParams) {
  const [modalState, setModalState] = useState<{
    item: AprgitChangeItem;
    impact: AprgitDbImpactSummary;
    canRestoreD1: boolean;
  } | null>(null);

  const runRollback = async (item: AprgitChangeItem, opts: { restoreDb?: boolean; confirmDbNotice?: boolean }) => {
    if (!projectId) return;
    setBusyId(item.id);
    setError(null);
    try {
      const res = await executeAprgitRollbackApi({ projectId, id: item.id, ...opts });
      if (res.requiresConfirmation) {
        setModalState({ item, impact: res.impact, canRestoreD1: Boolean(res.canRestoreD1) });
        return;
      }
      await onReverted();
      const pagesMsg = res.instantPagesReverted ? "Producción restaurada al instante" : "Revert en curso en GitHub";
      const d1Msg = res.d1Restored?.some((d) => d.ok) ? " + BD D1 restaurada" : "";
      setNotice({
        message: `${pagesMsg}${d1Msg}. ${res.gitRevertTriggered ? "Sincronizando main en Git." : ""}`.trim(),
        url: res.actionsUrl,
        sticky: Boolean(res.actionsUrl)
      });
    } catch (err: any) {
      setError(err.message || "Error al deshacer subida");
    } finally {
      setBusyId(null);
    }
  };

  const requestRollback = async (item: AprgitChangeItem) => {
    if (!projectId) return;
    setBusyId(item.id);
    setError(null);
    try {
      const pre = await preflightAprgitRollbackApi(projectId, item.id);
      if (pre.impact.level !== "none") {
        setModalState({ item: pre.change || item, impact: pre.impact, canRestoreD1: pre.canRestoreD1 });
        return;
      }
      await runRollback(item, { restoreDb: false, confirmDbNotice: true });
    } catch (err: any) {
      setError(err.message || "No se pudo verificar el rollback");
    } finally {
      setBusyId(null);
    }
  };

  return {
    rollbackModalState: modalState,
    closeRollbackModal: () => setModalState(null),
    requestRollback,
    confirmRollbackFromModal: async ({ restoreDb }: { restoreDb: boolean }) => {
      if (!modalState) return;
      await runRollback(modalState.item, { restoreDb, confirmDbNotice: true });
    }
  };
}
