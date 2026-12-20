import type { PwaConfig } from '../types/cms';

export function buildManifestJson(pwa: PwaConfig): string {
  const manifest = {
    id: pwa.startUrl || '/',
    name: pwa.appName || 'Rádio Portugal Sarthe',
    short_name: (pwa.shortName || 'RPS Rádio').slice(0, 12),
    description: pwa.description || 'Rádio online em direto.',
    start_url: pwa.startUrl || '/',
    scope: pwa.scope || '/',
    display: pwa.display || 'standalone',
    orientation: pwa.orientation || 'any',
    theme_color: pwa.themeColor || '#0C1421',
    background_color: pwa.backgroundColor || '#F3F6FA',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
  return JSON.stringify(manifest, null, 2);
}

export function buildServiceWorkerCode(pwa: PwaConfig): string {
  const cacheName = `rps-radio-${(pwa.swVersion || 'v1').replace(/[^a-zA-Z0-9._-]/g, '')}`;
  return `// Service Worker gerado por ${pwa.appName}
const CACHE_NAME = '${cacheName}';
const STRATEGY = '${pwa.swStrategy}';
const PRECACHE_URLS = ['${pwa.startUrl || '/'}', '/icon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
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
  if (event.request.url.includes('/api/')) return;

  if (STRATEGY === 'cache-first') {
    event.respondWith(
      caches.match(event.request).then((cached) =>
        cached || fetch(event.request).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          return res;
        })
      )
    );
    return;
  }

  if (STRATEGY === 'stale-while-revalidate') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const network = fetch(event.request).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
`;
}

export async function renderIconPngDataUrl(
  sourceUrl: string,
  size: number,
  bgColor: string,
  maskable: boolean
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = bgColor || '#0C1421';
  ctx.fillRect(0, 0, size, size);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao carregar imagem.'));
      el.src = sourceUrl;
    });

    const pad = maskable ? Math.round(size * 0.14) : 0;
    const drawSize = size - pad * 2;
    const ratio = Math.min(drawSize / img.width, drawSize / img.height);
    const w = img.width * ratio;
    const h = img.height * ratio;
    const x = (size - w) / 2;
    const y = (size - h) / 2;
    ctx.drawImage(img, x, y, w, h);
  } catch {
    ctx.fillStyle = '#C81E1E';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * (maskable ? 0.34 : 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.round(size * 0.24)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RP', size / 2, size / 2);
  }

  return canvas.toDataURL('image/png');
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function triggerDataUrlDownload(filename: string, dataUrl: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
