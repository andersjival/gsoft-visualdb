import { getActiveAccount } from "./api";

const TOKEN_STORAGE_KEY = "geosoft_visualdb_token";
const USER_EMAIL_STORAGE_KEY = "geosoft_visualdb_user_email";
const USER_NAME_STORAGE_KEY = "geosoft_visualdb_user_name";
const USER_NAME_EMAIL_KEY = "geosoft_visualdb_user_name_email";

const BUILTIN_ACCOUNT_EMAILS: Record<string, string> = {
  george: "georgeandersmail@gmail.com",
  anders: "andersjival@gmail.com",
  soporte: "soporte@byfiocr.com"
};

const KNOWN_ACCOUNT_NAMES: Record<string, string> = {
  "georgeandersmail@gmail.com": "George Anders",
  "andersjival@gmail.com": "Anders Jival",
  "soporte@byfiocr.com": "Soporte BYFIO"
};

export interface LoginResult {
  success: boolean;
  token?: string;
  user?: string;
  email?: string;
  error?: string;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function getDefaultVisualAccountEmail(): string {
  const acc = getActiveAccount();
  return BUILTIN_ACCOUNT_EMAILS[acc] || "georgeandersmail@gmail.com";
}

export function getStoredUserEmail(): string {
  try {
    return (localStorage.getItem(USER_EMAIL_STORAGE_KEY) || "").trim().toLowerCase();
  } catch {
    return "";
  }
}

export function setStoredUserEmail(email: string): void {
  try {
    const clean = email.trim().toLowerCase();
    if (clean) localStorage.setItem(USER_EMAIL_STORAGE_KEY, clean);
    else localStorage.removeItem(USER_EMAIL_STORAGE_KEY);
  } catch {}
}

export function getStoredUserName(forEmail?: string): string {
  try {
    const name = (localStorage.getItem(USER_NAME_STORAGE_KEY) || "").trim();
    if (!name) return "";
    const boundEmail = (localStorage.getItem(USER_NAME_EMAIL_KEY) || "").trim().toLowerCase();
    const target = (forEmail || getStoredUserEmail()).trim().toLowerCase();
    if (boundEmail && target && boundEmail !== target) return "";
    return name;
  } catch {
    return "";
  }
}

export function setStoredUserName(name: string, forEmail?: string): void {
  try {
    const clean = name.trim();
    const bound = (forEmail || getStoredUserEmail()).trim().toLowerCase();
    if (clean) {
      localStorage.setItem(USER_NAME_STORAGE_KEY, clean);
      if (bound) localStorage.setItem(USER_NAME_EMAIL_KEY, bound);
    } else {
      localStorage.removeItem(USER_NAME_STORAGE_KEY);
      localStorage.removeItem(USER_NAME_EMAIL_KEY);
    }
  } catch {}
}

export function resolveUserDisplayName(email?: string, explicitName?: string): string {
  const custom = (explicitName || "").trim();
  if (custom && !custom.includes("@")) return custom;
  const cleanEmail = (email || "").trim().toLowerCase();
  const stored = getStoredUserName(cleanEmail);
  if (stored) return stored;
  if (cleanEmail && KNOWN_ACCOUNT_NAMES[cleanEmail]) return KNOWN_ACCOUNT_NAMES[cleanEmail];
  const localPart = cleanEmail.split("@")[0] || "";
  if (!localPart) return "";
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function detectCloudflareAccessEmail(): Promise<string> {
  try {
    const res = await fetch("/cdn-cgi/access/get-identity", { cache: "no-store" });
    if (!res.ok) return "";
    const data = await res.json().catch(() => ({}));
    return String(data?.email || "").trim().toLowerCase();
  } catch {
    return "";
  }
}

export async function resolveConnectedUserEmail(verifyEmail?: string): Promise<string> {
  const stored = getStoredUserEmail();
  if (stored && stored.includes("@")) return stored;
  const fromVerify = (verifyEmail || "").trim().toLowerCase();
  if (fromVerify && fromVerify.includes("@")) {
    setStoredUserEmail(fromVerify);
    return fromVerify;
  }
  const cfEmail = await detectCloudflareAccessEmail();
  if (cfEmail && cfEmail.includes("@")) {
    setStoredUserEmail(cfEmail);
    return cfEmail;
  }
  const fallback = getDefaultVisualAccountEmail();
  setStoredUserEmail(fallback);
  return fallback;
}

export async function loginWithAccessCode(accessCode: string, email?: string, displayName?: string): Promise<LoginResult> {
  try {
    const cleanEmail = (email || "").trim().toLowerCase() || getDefaultVisualAccountEmail();
    const cleanName = (displayName || "").trim();
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessCode, email: cleanEmail, ...(cleanName ? { name: cleanName } : {}) })
    });

    const data = await res.json();
    if (res.ok && data.success && data.token) {
      setStoredToken(data.token);
      const finalEmail = data.email || cleanEmail;
      setStoredUserEmail(finalEmail);
      if (cleanName) setStoredUserName(cleanName, finalEmail);
      return { success: true, token: data.token, user: data.user, email: finalEmail };
    }
    return { success: false, error: data.error || "Código de acceso incorrecto" };
  } catch (err: any) {
    return { success: false, error: err.message || "Error al conectar con el servidor" };
  }
}

export async function verifyTokenInfo(token: string): Promise<{ valid: boolean; user?: string; email?: string }> {
  try {
    const res = await fetch("/api/auth/verify", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return { valid: false };
    const data = await res.json().catch(() => ({}));
    if (data.email) setStoredUserEmail(data.email);
    return { valid: true, user: data.user, email: data.email };
  } catch {
    return { valid: false };
  }
}

export async function verifyToken(token: string): Promise<boolean> {
  const info = await verifyTokenInfo(token);
  return info.valid;
}
