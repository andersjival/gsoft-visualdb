const TOKEN_STORAGE_KEY = "geosoft_visualdb_token";
const USER_EMAIL_STORAGE_KEY = "geosoft_visualdb_user_email";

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

export async function loginWithAccessCode(accessCode: string, email?: string): Promise<LoginResult> {
  try {
    const cleanEmail = (email || "").trim().toLowerCase();
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessCode, email: cleanEmail || undefined })
    });

    const data = await res.json();
    if (res.ok && data.success && data.token) {
      setStoredToken(data.token);
      if (data.email || cleanEmail) setStoredUserEmail(data.email || cleanEmail);
      return { success: true, token: data.token, user: data.user, email: data.email || cleanEmail };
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
