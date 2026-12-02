import React, { useState } from "react";
import { X, Users, Plus, Trash2, Mail, ShieldCheck, AlertCircle, Database } from "lucide-react";
import { CloudflareAccountInfo, D1Database } from "../../types";

interface AccountModalProps {
  accounts: CloudflareAccountInfo[];
  allDatabases: D1Database[];
  onAddAccount: (payload: { name: string; email: string; accountId: string; token: string }) => Promise<any>;
  onDeleteAccount: (key: string) => Promise<void>;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  accounts, allDatabases, onAddAccount, onDeleteAccount, onClose
}) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [accountId, setAccountId] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const countDbs = (key: string) => allDatabases.filter((d) => d.accountKey === key).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await onAddAccount({ name, email, accountId, token });
      setName(""); setEmail(""); setAccountId(""); setToken("");
      setSuccessMsg(`Cuenta conectada (${res.databasesCount ?? 0} bases de datos detectadas)`);
    } catch (err: any) {
      setError(err.message || "Error al conectar cuenta Cloudflare");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#171717] border border-[#2d2d2d] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-[#262626] bg-[#1b1b1b] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#3ecf8e]" />
            <h3 className="text-sm font-bold text-white">Cuentas de Cloudflare Conectadas ({accounts.length})</h3>
          </div>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="space-y-2">
            {accounts.map((acc) => (
              <div key={acc.key} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#121212] border border-[#262626]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{acc.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${acc.isBuiltIn ? "bg-emerald-950/60 text-emerald-300 border border-emerald-800/40" : "bg-sky-950/60 text-sky-300 border border-sky-800/40"}`}>
                      {acc.isBuiltIn ? "Integrada" : "Personalizada"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-400 font-mono mt-0.5">
                    <span className="flex items-center gap-1"><Mail className="w-3 h-3 text-[#3ecf8e]" />{acc.email}</span>
                    <span className="text-neutral-500">ID: {acc.accountId.slice(0, 10)}...</span>
                    <span className="flex items-center gap-1 text-neutral-300"><Database className="w-3 h-3 text-neutral-500" />{countDbs(acc.key)} BD</span>
                  </div>
                </div>
                {!acc.isBuiltIn && (
                  <button
                    onClick={() => window.confirm(`¿Desconectar cuenta ${acc.email}?`) && onDeleteAccount(acc.key)}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 border border-transparent hover:border-rose-900/40 transition"
                    title="Eliminar cuenta"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAdd} className="p-4 rounded-xl bg-[#121212] border border-[#282828] space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Plus className="w-4 h-4 text-[#3ecf8e]" />
              <span>Agregar nueva cuenta Cloudflare</span>
            </div>
            {error && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-rose-950/40 border border-rose-800/40 text-rose-300 text-xs">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /><span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-950/40 border border-emerald-800/40 text-emerald-300 text-xs">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" /><span>{successMsg}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre / Etiqueta (Ej: Cliente X)" className="px-3 py-2 bg-[#1a1a1a] border border-[#2c2c2c] rounded-lg text-xs text-white focus:outline-none focus:border-[#3ecf8e]" />
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo de Cloudflare *" className="px-3 py-2 bg-[#1a1a1a] border border-[#2c2c2c] rounded-lg text-xs text-white focus:outline-none focus:border-[#3ecf8e]" />
              <input required value={accountId} onChange={(e) => setAccountId(e.target.value)} placeholder="Account ID (32 caracteres) *" className="px-3 py-2 bg-[#1a1a1a] border border-[#2c2c2c] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#3ecf8e]" />
              <input required type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="API Token Cloudflare (D1 Read/Write) *" className="px-3 py-2 bg-[#1a1a1a] border border-[#2c2c2c] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#3ecf8e]" />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#3ecf8e] hover:bg-[#34b27b] text-black transition disabled:opacity-50">
                {saving ? "Validando conexión..." : "Conectar y guardar cuenta"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
