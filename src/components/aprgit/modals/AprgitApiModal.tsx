import React, { useState, useEffect } from "react";
import { KeyRound, Copy, Check, RefreshCw, X } from "lucide-react";
import { fetchAprgitApiKey } from "../../../services/aprgitApi";

interface AprgitApiModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AprgitApiModal: React.FC<AprgitApiModalProps> = ({ isOpen, onClose }) => {
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    fetchAprgitApiKey(false).then((r) => setApiKey(r.key)).finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://gsoft-visualdb.pages.dev";
  const promptSnippet = `Conéctate a Aprgit (${baseUrl}/api/aprgit) usando header X-Aprgit-Key: ${apiKey}`;

  const copyText = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-amber-400" /><h3 className="text-sm font-bold text-white">API Aprgit para otros chats y proyectos</h3></div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <p className="text-neutral-400">Usa esta llave con header <code className="text-amber-300">X-Aprgit-Key</code> en cualquier chat:</p>
          <div className="flex items-center gap-2">
            <input readOnly value={loading ? "Cargando..." : apiKey} className="flex-1 px-3 py-2 bg-[#121212] border border-[#2e2e2e] rounded-xl font-mono text-amber-300 text-[11px]" />
            <button type="button" onClick={() => copyText(promptSnippet)} className="flex items-center gap-1 px-3 py-2 rounded-xl bg-sky-400 text-black font-bold cursor-pointer">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}<span>{copied ? "Copiado" : "Copiar"}</span>
            </button>
            <button type="button" onClick={() => { setLoading(true); fetchAprgitApiKey(true).then((r) => setApiKey(r.key)).finally(() => setLoading(false)); }} title="Rotar llave" className="p-2 rounded-xl bg-[#222] text-neutral-300 hover:text-white cursor-pointer">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="p-3 rounded-xl bg-[#121212] border border-[#262626] font-mono text-[11px] text-neutral-300 space-y-1">
            <div>POST {baseUrl}/api/aprgit/projects</div>
            <div>GET  {baseUrl}/api/aprgit/changes?projectId=...&amp;status=approved|rejected</div>
            <div>POST {baseUrl}/api/aprgit/changes (crear / approve-reviewed / mark-uploaded)</div>
            <div>PATCH {baseUrl}/api/aprgit/changes (status + rejectionComment)</div>
          </div>
        </div>
      </div>
    </div>
  );
};
