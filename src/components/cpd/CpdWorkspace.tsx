import React, { useState } from "react";
import {
  ArrowLeft, Eye, CheckCheck, Check, Copy, Database, GitBranch, LogOut,
  MessageSquareText, Plus, RefreshCw, Trash2, AlertCircle, CheckCircle2, Mail
} from "lucide-react";
import { useAprgitCpd } from "../../hooks/useAprgitCpd";
import { CpdThreadStatus } from "../../types/aprgitCpd";
import { CpdThreadList } from "./CpdThreadList";
import { CpdMessageList } from "./CpdMessageList";
import { CpdNewThreadModal } from "./CpdNewThreadModal";
import { CpdAuthorFilterBar } from "./CpdAuthorFilterBar";
import { CpdGroupedFeed } from "./CpdGroupedFeed";

interface CpdWorkspaceProps {
  onBackToAprgit: () => void;
  onSwitchToVisualDb: () => void;
  onLogout: () => void;
}

export const CpdWorkspace: React.FC<CpdWorkspaceProps> = ({
  onBackToAprgit,
  onSwitchToVisualDb,
  onLogout,
}) => {
  const c = useAprgitCpd();
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [editingId, setEditingId] = useState(false);
  const [draftEmail, setDraftEmail] = useState("");
  const [draftName, setDraftName] = useState("");

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftEmail.trim().includes("@")) return;
    c.saveIdentity(draftEmail, draftName);
    setEditingId(false);
  };

  const handleCopyPrompt = (num: number, title: string) => {
    const cmd = `creame lo que dice en consultas para desarrollo : cpd #${num} (${title})`;
    navigator.clipboard?.writeText(cmd).catch(() => {});
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2200);
  };

  const statusBtnCls = (active: boolean, activeStyle: string) =>
    `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
      active ? activeStyle : "bg-[#202020] hover:bg-[#2a2a2a] text-neutral-300 border-[#323232]"
    }`;

  const renderStatusMeta = (t: NonNullable<typeof c.activeThread>) => {
    const items = [
      t.seenAt && `Visto: ${t.seenBy || "Admin"}`,
      t.reviewedAt && `Revisado: ${t.reviewedBy || "Admin"}`,
      t.approvedAt && `Aprobado: ${t.approvedBy || "Admin"}`,
    ].filter(Boolean);
    return items.length > 0 ? items.join(" · ") : "Pendiente de lectura";
  };

  return (
    <div className="min-h-screen bg-[#121212] text-neutral-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#171717] border-b border-[#262626]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button type="button" onClick={onBackToAprgit} className="p-1.5 rounded-lg bg-[#202020] hover:bg-[#282828] text-neutral-300 border border-[#2f2f2f] cursor-pointer" title="Volver a Aprgit">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <MessageSquareText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-white">Consultas para Desarrollo</span>
              <span className="ml-2 text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#222] text-sky-300 border border-[#303030]">: cpd</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {editingId ? (
              <form onSubmit={handleSaveIdentity} className="flex items-center gap-1 flex-wrap">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Nombre (George / Pampo)"
                  className="px-2 py-1 rounded-lg text-xs bg-[#121212] border border-emerald-400/60 text-white w-28 focus:outline-none"
                />
                <input
                  type="email"
                  autoFocus
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="px-2.5 py-1 rounded-lg text-xs bg-[#121212] border border-sky-400/60 text-white w-44 focus:outline-none"
                />
                <button type="submit" className="px-2 py-1 rounded-lg text-xs font-bold bg-sky-400 text-black cursor-pointer">OK</button>
                <button type="button" onClick={() => setEditingId(false)} className="px-2 py-1 rounded-lg text-xs bg-[#222] text-neutral-300 cursor-pointer">X</button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => { setDraftEmail(c.activeEmail); setDraftName(c.activeName); setEditingId(true); }}
                title="Cambiar cuenta/correo activo para publicar"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-[#202020] hover:bg-[#282828] text-amber-300 border border-[#2f2f2f] cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[180px] truncate">{c.activeName ? `${c.activeName} · ${c.activeEmail}` : c.activeEmail}</span>
              </button>
            )}
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black cursor-pointer">
              <Plus className="w-3.5 h-3.5" /><span className="hidden sm:inline">Nuevo hilo</span>
            </button>
            <button type="button" onClick={c.loadThreads} disabled={c.loading} className="p-2 rounded-lg bg-[#202020] hover:bg-[#282828] text-neutral-300 border border-[#2f2f2f] cursor-pointer" title="Actualizar">
              <RefreshCw className={`w-3.5 h-3.5 ${c.loading ? "animate-spin text-sky-400" : ""}`} />
            </button>
            <button type="button" onClick={onBackToAprgit} className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#202020] hover:bg-[#282828] text-sky-300 border border-[#2f2f2f] cursor-pointer">
              <GitBranch className="w-3.5 h-3.5" /><span>Aprgit</span>
            </button>
            <button type="button" onClick={onSwitchToVisualDb} className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#202020] hover:bg-[#282828] text-[#3ecf8e] border border-[#2f2f2f] cursor-pointer">
              <Database className="w-3.5 h-3.5" /><span>BD-Visual</span>
            </button>
            <button type="button" onClick={onLogout} className="p-2 rounded-lg text-neutral-400 hover:text-rose-400 cursor-pointer" title="Salir">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {(c.notice || c.error) && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-3">
          {c.error && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/50 text-xs text-rose-200 flex justify-between items-center">
              <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 text-rose-400" />{c.error}</span>
              <button type="button" onClick={() => c.setError(null)} className="text-rose-300 hover:text-white cursor-pointer">Cerrar</button>
            </div>
          )}
          {c.notice && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-600/50 text-xs text-emerald-200 flex justify-between items-center">
              <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" />{c.notice}</span>
              <button type="button" onClick={() => c.setNotice(null)} className="text-emerald-300 hover:text-white cursor-pointer">Cerrar</button>
            </div>
          )}
        </div>
      )}

      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
        <CpdAuthorFilterBar
          totalThreads={c.threads.length}
          authorFilter={c.authorFilter}
          authorOptions={c.authorOptions}
          viewMode={c.viewMode}
          onSelectAuthor={c.selectAuthorFilter}
          onChangeViewMode={c.setViewMode}
        />
      </div>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-4 flex flex-col lg:flex-row gap-4">
        <CpdThreadList
          threads={c.filteredThreads}
          activeId={c.activeThread?.id || null}
          statusFilter={c.statusFilter}
          search={c.search}
          onStatusFilterChange={c.setStatusFilter}
          onSearchChange={c.setSearch}
          onSelect={(id) => { c.selectThread(id); c.setViewMode("threads"); }}
        />

        <section className="flex-1 min-w-0 bg-[#171717] border border-[#282828] rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-5">
          {c.viewMode === "grouped" ? (
            <CpdGroupedFeed
              threads={c.filteredThreads}
              authorFilter={c.authorFilter}
              onOpenThread={(id) => { c.selectThread(id); c.setViewMode("threads"); }}
            />
          ) : !c.activeThread ? (
            <div className="py-16 text-center text-xs text-neutral-400 space-y-3">
              <MessageSquareText className="w-8 h-8 mx-auto text-neutral-500" />
              <p>Selecciona un hilo o crea una nueva consulta de desarrollo.</p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#262626] pb-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40">
                        cpd #{c.activeThread.threadNumber}
                      </span>
                      <span className="text-[11px] font-medium text-neutral-400">{c.activeThread.projectName || "General"}</span>
                      {c.activeThread.authorEmail && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-500/15 text-amber-200 border border-amber-500/35">
                          <Mail className="w-3 h-3" />
                          <span>{c.activeThread.authorEmail}</span>
                        </span>
                      )}
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-white">{c.activeThread.title}</h1>
                    <p className="text-[11px] text-neutral-400 font-mono">{renderStatusMeta(c.activeThread)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(c.activeThread!.threadNumber, c.activeThread!.title)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#202020] hover:bg-[#2a2a2a] text-neutral-200 border border-[#303030] cursor-pointer"
                      title="Copiar comando para usar en el chat de desarrollo"
                    >
                      <Copy className="w-3.5 h-3.5 text-sky-400" />
                      <span>{copiedRef ? "¡Copiado!" : `Copiar: cpd #${c.activeThread.threadNumber}`}</span>
                    </button>
                    <button
                      type="button"
                      disabled={c.busy}
                      onClick={() => { if (window.confirm(`¿Eliminar hilo cpd #${c.activeThread!.threadNumber}?`)) void c.handleDeleteThread(c.activeThread!.id); }}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-950/30 cursor-pointer"
                      title="Eliminar hilo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <CpdMessageList
                  messages={c.activeThread.messages}
                  threadAuthorEmail={c.activeThread.authorEmail}
                  activeEmail={c.activeEmail}
                  busy={c.busy}
                  onSendFollowUp={(txt) => c.handleAddMessage(c.activeThread!.id, txt)}
                />
              </div>

              <div className="pt-4 border-t border-[#262626] flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-neutral-400">
                  Estado de esta consulta:
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {(
                    [
                      { status: "seen" as CpdThreadStatus, label: "Visto", Icon: Eye, cls: "bg-amber-500/20 text-amber-300 border-amber-500/60" },
                      { status: "reviewed" as CpdThreadStatus, label: "Revisado", Icon: CheckCheck, cls: "bg-sky-500/20 text-sky-300 border-sky-500/60" },
                      { status: "approved" as CpdThreadStatus, label: "Aprobado", Icon: Check, cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/60" },
                    ]
                  ).map(({ status, label, Icon, cls }) => (
                    <button
                      key={status}
                      type="button"
                      disabled={c.busy}
                      onClick={() => c.handleSetStatus(c.activeThread!.id, status)}
                      className={statusBtnCls(c.activeThread!.status === status, cls)}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      <CpdNewThreadModal
        isOpen={modalOpen}
        busy={c.busy}
        defaultEmail={c.activeEmail}
        defaultName={c.activeName}
        onClose={() => setModalOpen(false)}
        onCreate={c.handleCreateThread}
      />
    </div>
  );
};
