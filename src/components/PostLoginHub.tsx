import React from "react";
import { Database, GitBranch, LogOut, ArrowRight, HardDrive, MessageSquareText } from "lucide-react";

interface PostLoginHubProps {
  userName: string | null;
  onSelectVisualDb: () => void;
  onSelectAprgit: () => void;
  onSelectCpd: () => void;
  onLogout: () => void;
}

export const PostLoginHub: React.FC<PostLoginHubProps> = ({
  userName,
  onSelectVisualDb,
  onSelectAprgit,
  onSelectCpd,
  onLogout
}) => (
  <div className="min-h-screen bg-[#121212] text-neutral-100 flex flex-col">
    <header className="border-b border-[#242424] bg-[#171717]">
      <div className="max-w-4xl mx-auto px-5 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#222222] border border-[#2e2e2e] flex items-center justify-center">
            <HardDrive className="w-4 h-4 text-[#3ecf8e]" />
          </div>
          <span className="font-bold text-sm text-white">GeoSoft</span>
          <span className="text-[11px] text-neutral-400 font-mono">Panel Central</span>
        </div>
        <div className="flex items-center gap-3">
          {userName && <span className="text-xs text-neutral-400 hidden sm:inline">{userName}</span>}
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-neutral-400 hover:text-rose-400 hover:bg-rose-950/20 border border-[#2a2a2a] transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Salir</span>
          </button>
        </div>
      </div>
    </header>

    <main className="flex-1 flex items-center justify-center p-5">
      <div className="w-full max-w-4xl space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">¿A dónde deseas ingresar?</h1>
          <p className="text-xs sm:text-sm text-neutral-400">
            Elige el espacio de trabajo. Todos comparten tus proyectos y sesiones configuradas.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={onSelectVisualDb}
            className="group text-left p-6 rounded-2xl bg-[#181818] hover:bg-[#1e1e1e] border border-[#2a2a2a] hover:border-[#3ecf8e]/60 transition-all shadow-lg flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#3ecf8e]/15 border border-[#3ecf8e]/40 flex items-center justify-center text-[#3ecf8e]">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white group-hover:text-[#3ecf8e] transition">BD-Visual</h2>
                <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                  Administra bases de datos D1, tablas SQL, almacenamiento R2, KV y proyectos de Cloudflare.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3ecf8e]">
              <span>Entrar a BD-Visual</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            onClick={onSelectAprgit}
            className="group text-left p-6 rounded-2xl bg-[#181818] hover:bg-[#1e1e1e] border border-[#2a2a2a] hover:border-sky-400/60 transition-all shadow-lg flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400">
                <GitBranch className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white group-hover:text-sky-400 transition">Aprgit</h2>
                <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                  Revisa cambios en pruebas (`pw`), aprueba en lote o 1 a 1, rechaza con comentarios y controla subidas Git (`v2, r2`).
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
              <span>Entrar a Aprgit</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          <button
            type="button"
            onClick={onSelectCpd}
            className="group text-left p-6 rounded-2xl bg-[#181818] hover:bg-[#1e1e1e] border border-[#2a2a2a] hover:border-amber-400/60 transition-all shadow-lg flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
                <MessageSquareText className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white group-hover:text-amber-300 transition">Consultas : cpd</h2>
                <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                  Hilos nombrados para dudas de desarrollo, explicaciones técnicas y aprobación (Visto, Revisado, Aprobado).
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <span>Abrir : cpd</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>
      </div>
    </main>
  </div>
);
