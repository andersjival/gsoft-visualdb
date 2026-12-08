import React, { useEffect, useRef, useState } from "react";
import { Bell, BellOff, BellRing, CheckCheck, Send, UploadCloud, PlusCircle, X } from "lucide-react";
import { AprgitBrowserPermission, AprgitNotificationItem } from "../../types/aprgitNotifications";

interface AprgitNotificationBellProps {
  permission: AprgitBrowserPermission;
  pushSubscribed: boolean;
  notifications: AprgitNotificationItem[];
  unreadCount: number;
  busy: boolean;
  error: string | null;
  onClearError: () => void;
  onEnable: () => void;
  onDisable: () => void;
  onSendTest: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (item: AprgitNotificationItem) => void;
}

const formatAgo = (iso: string) => {
  const sec = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (Number.isNaN(sec)) return "";
  if (sec < 60) return "ahora";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m`;
  const hrs = Math.round(min / 60);
  return hrs < 24 ? `${hrs}h` : new Date(iso).toLocaleDateString();
};

export const AprgitNotificationBell: React.FC<AprgitNotificationBellProps> = ({
  permission, pushSubscribed, notifications, unreadCount, busy, error,
  onClearError, onEnable, onDisable, onSendTest, onMarkAllRead, onSelectNotification
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  const isActive = permission === "granted";
  const BellIcon = permission === "denied" ? BellOff : isActive ? BellRing : Bell;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={pushSubscribed ? "Notificaciones web Push activas" : isActive ? "Notificaciones del navegador activas" : "Activar notificaciones web"}
        className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
          pushSubscribed || isActive ? "bg-emerald-950/40 hover:bg-emerald-950/60 text-emerald-300 border-emerald-700/50" : "bg-[#202020] hover:bg-[#282828] text-amber-300 border-amber-500/40"
        }`}
      >
        <BellIcon className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden md:inline">{pushSubscribed ? "Push ON" : isActive ? "Alertas" : "Notificar"}</span>
        {unreadCount > 0 && (
          <span className="min-w-[16px] h-4 px-1 rounded-full bg-sky-400 text-black text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-11 w-[calc(100vw-24px)] sm:w-96 rounded-2xl bg-[#181818] border border-[#2d2d2d] shadow-2xl z-50 overflow-hidden">
          <div className="p-3 border-b border-[#252525] flex items-center justify-between gap-2 bg-[#1c1c1c]">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-sky-400" />
              <span className="text-xs font-bold text-white">Notificaciones Web</span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${pushSubscribed ? "bg-emerald-500/20 text-emerald-300" : isActive ? "bg-sky-500/20 text-sky-300" : "bg-neutral-800 text-neutral-400"}`}>
                {pushSubscribed ? "Push activo" : isActive ? "Navegador" : permission === "denied" ? "Bloqueadas" : "Inactivas"}
              </span>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="text-neutral-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>

          <div className="p-2.5 border-b border-[#242424] flex flex-wrap items-center gap-1.5 bg-[#151515]">
            {(!isActive || !pushSubscribed) && permission !== "denied" && (
              <button type="button" disabled={busy} onClick={onEnable} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-400 hover:bg-sky-300 text-black cursor-pointer disabled:opacity-50">
                {busy ? "Activando..." : "Activar en navegador"}
              </button>
            )}
            {isActive && (
              <button type="button" disabled={busy} onClick={onSendTest} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#222] hover:bg-[#2a2a2a] text-sky-300 border border-[#333] cursor-pointer disabled:opacity-50">
                <Send className="w-3 h-3" /><span>Probar</span>
              </button>
            )}
            {pushSubscribed && (
              <button type="button" disabled={busy} onClick={onDisable} className="px-2 py-1 rounded-lg text-[11px] text-neutral-400 hover:text-rose-300 cursor-pointer">Desactivar</button>
            )}
            {unreadCount > 0 && (
              <button type="button" onClick={onMarkAllRead} className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-neutral-300 hover:text-white cursor-pointer">
                <CheckCheck className="w-3.5 h-3.5 text-emerald-400" /><span>Leídas</span>
              </button>
            )}
          </div>

          {permission === "denied" && (
            <p className="px-3 py-2 text-[11px] text-amber-200 bg-amber-950/40 border-b border-amber-800/40">
              Permiso bloqueado. Haz clic en el candado junto a la URL y permite Notificaciones.
            </p>
          )}
          {error && (
            <div className="px-3 py-2 text-[11px] text-rose-200 bg-rose-950/50 border-b border-rose-800/40 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button type="button" onClick={onClearError} className="text-rose-300 hover:text-white cursor-pointer">X</button>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto divide-y divide-[#232323]">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">Sin notificaciones recientes.</div>
            ) : (
              notifications.map((n) => (
                <button key={n.id} type="button" onClick={() => { onSelectNotification(n); setOpen(false); }} className="w-full text-left px-3 py-2.5 hover:bg-[#202020] transition flex items-start gap-2.5 cursor-pointer">
                  <div className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${n.eventType === "uploaded" ? "bg-purple-500/20 text-purple-300" : "bg-sky-500/20 text-sky-300"}`}>
                    {n.eventType === "uploaded" ? <UploadCloud className="w-3.5 h-3.5" /> : <PlusCircle className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white truncate">
                        <span className="px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 font-mono">#{n.requestNumber}</span>
                        <span className={n.eventType === "uploaded" ? "text-emerald-300" : "text-sky-200"}>
                          {n.eventType === "uploaded" ? "Confirmado subido" : "Nueva petición"}
                        </span>
                      </span>
                      <span className="text-[10px] text-neutral-500 shrink-0">{formatAgo(n.createdAt)}</span>
                    </div>
                    <p className="text-xs text-neutral-200 truncate">{n.body}</p>
                    <p className="text-[10px] text-neutral-500 truncate">{n.projectName}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
