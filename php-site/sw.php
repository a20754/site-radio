<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

header('Content-Type: application/javascript; charset=utf-8');
header('Service-Worker-Allowed: /');

$version = preg_replace('/[^a-zA-Z0-9._-]/', '', get_setting('pwa_sw_version', 'v1')) ?: 'v1';
$strategy = get_setting('pwa_sw_strategy', 'network-first');
$cacheName = 'rps-radio-' . $version;
?>
const CACHE_NAME = <?= json_encode($cacheName) ?>;
const STRATEGY = <?= json_encode($strategy) ?>;
const OFFLINE_ASSETS = ['/', '/icon.svg', '/manifest.php'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api.php') || event.request.url.includes('/admin.php')) return;

  if (STRATEGY === 'cache-first') {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request).then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        return res;
      }))
    );
    return;
  }

  event.respondWith(
    fetch(event.request).then((res) => {
      const clone = res.clone();
      caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
      return res;
    }).catch(() => caches.match(event.request))
  );
});
