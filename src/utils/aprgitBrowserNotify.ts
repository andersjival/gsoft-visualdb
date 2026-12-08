import { AprgitBrowserPermission } from "../types/aprgitNotifications";

const SHOWN_TAGS_KEY = "aprgit_notif_shown_tags_v1";

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const output = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  return output;
}

export function getBrowserPermission(): AprgitBrowserPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export function isWebPushSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
}

export function readShownNotificationTags(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(SHOWN_TAGS_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

export function persistShownNotificationTags(tags: Set<string>): void {
  try {
    localStorage.setItem(SHOWN_TAGS_KEY, JSON.stringify(Array.from(tags).slice(-80)));
  } catch {}
}

export async function getActiveSwRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return undefined;
  return (await navigator.serviceWorker.getRegistration("/sw.js")) || (await navigator.serviceWorker.getRegistration());
}

export async function subscribeSwPush(vapidKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidKey)
  }));
}

export async function displayBrowserNotification(
  item: { id: string; title: string; body: string; url: string; projectId?: string },
  shownTags: Set<string>,
  onSelectProject: (projectId: string) => void
): Promise<void> {
  if (getBrowserPermission() !== "granted") return;
  const tag = `aprgit:${item.id}`;
  if (shownTags.has(tag)) return;
  shownTags.add(tag);
  persistShownNotificationTags(shownTags);

  try {
    const reg = await getActiveSwRegistration();
    if (reg) {
      const existing = await reg.getNotifications({ tag }).catch(() => []);
      if (existing.length > 0) return;
      await reg.showNotification(item.title, {
        body: item.body,
        tag,
        icon: "/aprgit-icon.svg",
        badge: "/aprgit-icon.svg",
        data: { url: item.url, projectId: item.projectId || "" }
      });
      return;
    }
    const n = new Notification(item.title, { body: item.body, tag, icon: "/aprgit-icon.svg" });
    n.onclick = () => {
      window.focus();
      if (item.projectId) onSelectProject(item.projectId);
      n.close();
    };
  } catch {}
}
