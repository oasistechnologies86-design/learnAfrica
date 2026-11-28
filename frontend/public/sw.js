self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows.some(client => client.visibilityState === 'visible' && client.focused)) return;
    await self.registration.showNotification(payload.title || 'LearnAfrica', {
      body: payload.body || 'You have a new notification.',
      icon: '/favicon.png', badge: '/favicon.png',
      tag: payload.tag || 'learnafrica-notification',
      data: { url: payload.url || '/' }, renotify: false,
    });
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) { await client.navigate(target); return client.focus(); }
    }
    return self.clients.openWindow(target);
  })());
});
