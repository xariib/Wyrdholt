self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const target = windows.find(client => client.url.startsWith(self.registration.scope));
    if (target) await target.focus();
    else await self.clients.openWindow(self.registration.scope);
  })());
});
