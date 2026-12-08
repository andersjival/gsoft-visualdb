self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Aprgit", body: event.data ? event.data.text() : "Actualización de cambio" };
  }

  const title = data.title || "Aprgit · Control de cambios";
  const options = {
    body: data.body || "",
    tag: data.tag || `aprgit-${Date.now()}`,
    renotify: true,
    icon: "/aprgit-icon.svg",
    badge: "/aprgit-icon.svg",
    data: {
      url: data.url || "/aprgit",
      projectId: data.projectId || ""
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification && event.notification.data && event.notification.data.url) || "/aprgit";

  event.waitUntil(
    (async () => {
      const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clientsList) {
        if ("focus" in client && client.url.startsWith(self.location.origin)) {
          await client.focus();
          if ("navigate" in client && targetUrl) {
            await client.navigate(targetUrl).catch(() => {});
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
