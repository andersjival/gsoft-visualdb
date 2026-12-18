import React, { useState } from "react";
import { MessageSquarePlus, X } from "lucide-react";

interface CpdNewThreadModalProps {
  isOpen: boolean;
  busy: boolean;
  defaultEmail: string;
  defaultName: string;
  onClose: () => void;
  onCreate: (input: { title: string; projectName?: string; question: string; authorEmail?: string; authorName?: string }) => Promise<void>;
}

export const CpdNewThreadModal: React.FC<CpdNewThreadModalProps> = ({
  isOpen, busy, defaultEmail, defaultName, onClose, onCreate,
}) => {
  const [title, setTitle] = useState("");
  const [projectName, setProjectName] = useState("Byfiocr.com");
  const [authorEmail, setAuthorEmail] = useState(defaultEmail);
  const [authorName, setAuthorName] = useState(defaultName);
  const [question, setQuestion] = useState("");

  React.useEffect(() => {
    if (isOpen) {
      setAuthorEmail(defaultEmail);
      setAuthorName(defaultName);
    }
  }, [isOpen, defaultEmail, defaultName]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !question.trim() || busy) return;
    await onCreate({
      title: title.trim(),
      projectName: projectName.trim() || "General",
      question: question.trim(),
      authorEmail: authorEmail.trim().toLowerCase(),
      authorName: authorName.trim(),
    });
    setTitle("");
    setQuestion("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <MessageSquarePlus className="w-4 h-4 text-sky-400" />
            <span>Nuevo Hilo en Consultas : cpd</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-neutral-300 font-semibold block">Tu correo (cuenta)</label>
              <input
                type="email"
                required
                value={authorEmail}
                onChange={(e) => setAuthorEmail(e.target.value)}
                placeholder="georgeandersmail@gmail.com"
                className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-amber-500/40 text-amber-200 font-mono focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="space-y-1">
              <label className="text-neutral-300 font-semibold block">Nombre</label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="George / Pampo"
                className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-[#2e2e2e] text-white focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-neutral-300 font-semibold block">Nombre del hilo</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Mejora de stock atómico y Onvo SINPE"
              className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-[#2e2e2e] text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-neutral-300 font-semibold block">Proyecto relacionado</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Byfiocr.com"
              className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-[#2e2e2e] text-white focus:outline-none focus:border-sky-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-neutral-300 font-semibold block">Pregunta o requerimiento inicial</label>
            <textarea
              rows={4}
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Escribe aquí tu duda o lo que deseas consultar..."
              className="w-full px-3 py-2 rounded-xl bg-[#121212] border border-[#2e2e2e] text-white focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#262626] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-xl text-xs bg-[#242424] text-neutral-300 cursor-pointer">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy || !title.trim() || !question.trim()}
            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-sky-400 hover:bg-sky-300 text-black disabled:opacity-40 cursor-pointer"
          >
            Crear hilo
          </button>
        </div>
      </form>
    </div>
  );
};
