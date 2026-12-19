const VOICE_REV = '0x8t4z4tlpr';
const CACHE_NAME = `apps-familia-busca-princesa-v6-${VOICE_REV}`;
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './engine.js',
  './sprites.js',
  './audio.js',
  './voice.characters.js',
  './voice-manifest.json',
  './manifest.webmanifest',
  './data/worlds.json',
  './assets/hero/nalua-jardin-badge.png',
  './assets/hero/nalua-jardin-sprite.png',
  './assets/hero/nalua-baile-badge.png',
  './assets/hero/nalua-baile-sprite.png',
  './assets/hero/nalua-festival-badge.png',
  './assets/hero/nalua-festival-sprite.png',
  './assets/hero/nalua-hielo-badge.png',
  './assets/hero/nalua-hielo-sprite.png',
  './assets/hero/nalua-puerto-badge.png',
  './assets/hero/nalua-puerto-sprite.png',
  './assets/hero/nalua-magia-badge.png',
  './assets/hero/nalua-magia-sprite.png',
  './assets/items/pelota-roja-badge.png',
  './assets/items/pelota-roja-sprite.png',
  './assets/items/corona-real-badge.png',
  './assets/items/corona-real-sprite.png',
  './assets/items/amiga-vaiana-badge.png',
  './assets/items/amiga-vaiana-sprite.png',
  './assets/items/amiga-frozen-badge.png',
  './assets/items/amiga-frozen-sprite.png',
  './assets/worlds/mundo-1-jardin.jpg',
  './assets/worlds/mundo-2-baile.jpg',
  './assets/worlds/mundo-3-nubes.jpg',
  './assets/worlds/mundo-4-hielo.jpg',
  './assets/worlds/mundo-5-puerto.jpg',
  './assets/worlds/mundo-6-magia.jpg',
  './assets/worlds/mundo-7-megareino.jpg',
  '../../packages/ui-kit/tokens.css',
  '../../packages/ui-kit/base.css',
  '../../packages/ui-kit/a11y-controls.js',
  '../../packages/ui-kit/storage.js',
  '../../packages/voice-kit/emotion.js',
  '../../packages/voice-kit/voice.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      try {
        const res = await fetch('./voice-manifest.json', { cache: 'no-store' });
        if (res.ok) {
          const manifest = await res.json();
          const voiceUrls = [
            ...new Set(
              Object.values(manifest?.clips || {})
                .map((clip) => (clip?.file ? `./${clip.file}` : null))
                .filter(Boolean),
            ),
          ];
          if (voiceUrls.length > 0) {
            await Promise.allSettled(voiceUrls.map((url) => cache.add(url)));
          }
        }
      } catch {
        // Si algún clip opcional falla al precargar, la app sigue funcionando
      }
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      });
    }),
  );
});
