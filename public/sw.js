self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  // Close the notification
  event.notification.close();

  // Focus the window if it's already open, otherwise open a new one
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // If there is a window open, focus it
      if (windowClients.length > 0) {
        return windowClients[0].focus();
      }
      // Otherwise open the app
      return self.clients.openWindow('/');
    })
  );
});
