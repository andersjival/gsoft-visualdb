import { getHeaders } from "./api";
import { getDefaultVisualAccountEmail, getStoredUserEmail } from "./auth";
import { AprgitNotificationItem } from "../types/aprgitNotifications";

function getAprgitHeaders(): HeadersInit {
  const email = getStoredUserEmail() || getDefaultVisualAccountEmail();
  return {
    ...getHeaders(),
    ...(email ? { "X-Aprgit-User": email } : {})
  };
}

export interface AprgitNotificationsSnapshot {
  vapidPublicKey: string;
  subscribed: boolean;
  notifications: AprgitNotificationItem[];
}

export async function fetchAprgitNotifications(endpoint?: string): Promise<AprgitNotificationsSnapshot> {
  const qs = endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : "";
  const res = await fetch(`/api/aprgit/notifications${qs}`, {
    cache: "no-store",
    headers: getAprgitHeaders()
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "Error al consultar notificaciones");
  return {
    vapidPublicKey: String(data.vapidPublicKey || ""),
    subscribed: Boolean(data.subscribed),
    notifications: Array.isArray(data.notifications) ? data.notifications : []
  };
}

export async function subscribeAprgitPush(
  subscription: PushSubscriptionJSON,
  actor: { email?: string; name?: string }
): Promise<void> {
  const res = await fetch("/api/aprgit/notifications", {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify({
      action: "subscribe",
      subscription,
      authorEmail: actor.email,
      authorName: actor.name
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo guardar la suscripción push");
}

export async function unsubscribeAprgitPush(endpoint: string): Promise<void> {
  const res = await fetch("/api/aprgit/notifications", {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify({ action: "unsubscribe", endpoint })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo desactivar push");
}

export async function sendTestAprgitPushApi(): Promise<{ sent: number; failed: number }> {
  const res = await fetch("/api/aprgit/notifications", {
    method: "POST",
    headers: getAprgitHeaders(),
    body: JSON.stringify({ action: "test" })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "No se pudo enviar notificación de prueba");
  return { sent: Number(data.sent || 0), failed: Number(data.failed || 0) };
}
