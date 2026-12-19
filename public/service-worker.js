self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  event.waitUntil(self.registration.showNotification(payload.title || "ShelfCare reminder", {
    body: payload.body || "A reminder from your ShelfCare app is due.",
    icon: new URL("./favicon.svg", self.registration.scope).href,
    badge: new URL("./favicon.svg", self.registration.scope).href,
    tag: payload.tag || "shelfcare-reminder",
    data: { path: payload.path || "./" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.path || "./", self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => new URL(client.url).origin === self.location.origin);
    return existing ? existing.navigate(target).then(() => existing.focus()) : self.clients.openWindow(target);
  }));
});
