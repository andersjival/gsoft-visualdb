import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchAprgitNotifications,
  sendTestAprgitPushApi,
  subscribeAprgitPush,
  unsubscribeAprgitPush
} from "../services/aprgitNotificationsApi";
import { AprgitBrowserPermission, AprgitNotificationItem } from "../types/aprgitNotifications";
import {
  displayBrowserNotification,
  getActiveSwRegistration,
  getBrowserPermission,
  isWebPushSupported,
  readShownNotificationTags,
  subscribeSwPush
} from "../utils/aprgitBrowserNotify";

const LAST_SEEN_KEY = "aprgit_notif_last_seen_v1";

export function useAprgitNotifications(params: {
  activeEmail: string;
  activeName: string;
  onSelectProject: (projectId: string) => void;
}) {
  const { activeEmail, activeName, onSelectProject } = params;
  const [permission, setPermission] = useState<AprgitBrowserPermission>(() => getBrowserPermission());
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [notifications, setNotifications] = useState<AprgitNotificationItem[]>([]);
  const [lastSeenIso, setLastSeenIso] = useState<string>(() => {
    try { return localStorage.getItem(LAST_SEEN_KEY) || ""; } catch { return ""; }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionStartRef = useRef<string>(new Date().toISOString());
  const shownTagsRef = useRef<Set<string>>(readShownNotificationTags());
  const vapidKeyRef = useRef<string>("");
  const endpointRef = useRef<string>("");

  const syncNotifications = useCallback(async () => {
    setPermission(getBrowserPermission());
    try {
      let currentEndpoint = endpointRef.current;
      if (!currentEndpoint) {
        const reg = await getActiveSwRegistration();
        const sub = await reg?.pushManager?.getSubscription().catch(() => null);
        if (sub?.endpoint) {
          currentEndpoint = sub.endpoint;
          endpointRef.current = sub.endpoint;
        }
      }
      const snap = await fetchAprgitNotifications(currentEndpoint || undefined);
      vapidKeyRef.current = snap.vapidPublicKey;
      setPushSubscribed(Boolean(currentEndpoint && snap.subscribed));
      setNotifications(snap.notifications);
      for (const item of snap.notifications) {
        if (item.createdAt >= sessionStartRef.current) {
          void displayBrowserNotification(item, shownTagsRef.current, onSelectProject);
        }
      }
    } catch {}
  }, [onSelectProject]);

  useEffect(() => {
    void syncNotifications();
    const timer = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) void syncNotifications();
    }, 8000);
    const onWake = () => { if (typeof document === "undefined" || !document.hidden) void syncNotifications(); };
    window.addEventListener("focus", onWake);
    document.addEventListener("visibilitychange", onWake);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onWake);
      document.removeEventListener("visibilitychange", onWake);
    };
  }, [syncNotifications]);

  const enableNotifications = useCallback(async () => {
    if (getBrowserPermission() === "unsupported") { setError("Este navegador no soporta notificaciones web."); return; }
    setBusy(true);
    setError(null);
    try {
      const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") { setError("Permiso denegado. Habilita las notificaciones en el navegador."); return; }
      if (isWebPushSupported()) {
        const vapidKey = vapidKeyRef.current || (await fetchAprgitNotifications()).vapidPublicKey;
        vapidKeyRef.current = vapidKey;
        if (vapidKey) {
          const sub = await subscribeSwPush(vapidKey);
          endpointRef.current = sub.endpoint;
          await subscribeAprgitPush(sub.toJSON(), { email: activeEmail, name: activeName });
          setPushSubscribed(true);
        }
      }
      await displayBrowserNotification(
        { id: `enabled:${Date.now()}`, title: "Notificaciones Aprgit activadas", body: "Recibirás alertas en tu navegador con el # de petición y confirmado subido.", url: "/aprgit" },
        shownTagsRef.current,
        onSelectProject
      );
    } catch (err: any) {
      setError(err?.message || "No se pudieron activar las notificaciones web.");
    } finally {
      setBusy(false);
    }
  }, [activeEmail, activeName, onSelectProject]);

  const disableNotifications = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const reg = await getActiveSwRegistration();
      const sub = await reg?.pushManager?.getSubscription().catch(() => null);
      if (sub) {
        await unsubscribeAprgitPush(sub.endpoint).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      endpointRef.current = "";
      setPushSubscribed(false);
    } catch (err: any) {
      setError(err?.message || "No se pudo desactivar la suscripción push.");
    } finally {
      setBusy(false);
    }
  }, []);

  const sendTestNotification = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await sendTestAprgitPushApi();
      if (res.sent === 0) {
        if (getBrowserPermission() !== "granted") { setError("Activa primero el permiso de notificaciones en el navegador."); return; }
        await displayBrowserNotification(
          { id: `local-test:${Date.now()}`, title: "✅ #0 Confirmado subido · Prueba Aprgit", body: "Las notificaciones web funcionan en este navegador.", url: "/aprgit" },
          shownTagsRef.current,
          onSelectProject
        );
      }
    } catch (err: any) {
      setError(err?.message || "Error enviando notificación de prueba");
    } finally {
      setBusy(false);
    }
  }, [onSelectProject]);

  const markAllRead = useCallback(() => {
    const newest = notifications[0]?.createdAt || new Date().toISOString();
    setLastSeenIso(newest);
    try { localStorage.setItem(LAST_SEEN_KEY, newest); } catch {}
  }, [notifications]);

  const unreadCount = notifications.filter((n) => !lastSeenIso || n.createdAt > lastSeenIso).length;

  return {
    permission, pushSubscribed, notifications, unreadCount, busy, error, setError,
    syncNotifications, enableNotifications, disableNotifications, sendTestNotification, markAllRead
  };
}
