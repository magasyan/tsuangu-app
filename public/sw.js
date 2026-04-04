// 古いService Workerを無効化し、キャッシュを全削除する
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.map((name) => caches.delete(name)))
    ).then(() => self.clients.claim())
  );
});

// 全リクエストをそのままネットワークへ通す（キャッシュしない）
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
