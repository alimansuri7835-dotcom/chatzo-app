// Chatzo Progressive Web App Service Worker
// Versioned cache lifecycle with immediate activation, old-cache cleanup,
// strict network-first HTML navigation, and zero interference with
// Firebase Auth, Firestore real-time listeners, Razorpay checkout, or WebRTC voice.

// Automatically stamped with a unique build ID during `npm run build`
// so every published Chatzo update produces a byte-different sw.js and busts old caches.
const SW_BUILD_ID = '__CHATZO_SW_BUILD_VERSION__';
const CACHE_PREFIX = 'chatzo-pwa-';
const CACHE_VERSION = SW_BUILD_ID.startsWith('__')
  ? `${CACHE_PREFIX}v2`
  : `${CACHE_PREFIX}${SW_BUILD_ID}`;

// Only precache static app-shell icons/manifest — never pin index.html here
// so new UI and feature deployments always load fresh from network first.
const PRECACHE_STATIC_URLS = [
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
];

const BYPASS_HOST_PATTERNS = [
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebasestorage.googleapis.com',
  'firebaseio.com',
  'googleapis.com',
  'accounts.google.com',
  'razorpay.com',
  'checkout.razorpay.com',
  'api.razorpay.com',
  'lumberjack.razorpay.com',
  'metered.ca',
  'twilio.com',
];

const BYPASS_PATH_PREFIXES = [
  '/api/',
  '/__/auth/',
  '/__/firebase/',
  '/sw.js',
  '/@vite/',
  '/@react-refresh',
  '/@fs/',
  '/node_modules/',
  '/src/',
];

const LARGE_MEDIA_EXTENSIONS = /\.(mp4|webm|mov|mp3|wav|m4a|ogg|aac|flac|zip)$/i;
const CODE_BUNDLE_EXTENSIONS = /\.(js|mjs|css|json)$/i;
const STATIC_ASSET_EXTENSIONS = /\.(png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf)$/i;

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>Chatzo — Offline</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F8FAFC;color:#0F172A;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    .card{max-width:340px;background:#fff;border:1px solid #E2E8F0;border-radius:24px;padding:28px 22px;box-shadow:0 12px 32px rgba(15,23,42,.08)}
    h1{margin:0 0 8px;font-size:18px;font-weight:800}
    p{margin:0 0 18px;font-size:13px;line-height:1.5;color:#64748B}
    button{background:linear-gradient(90deg,#6366F1,#8B5CF6);color:#fff;border:0;border-radius:14px;padding:11px 20px;font-size:13px;font-weight:700;cursor:pointer;width:100%}
  </style>
</head>
<body>
  <div class="card">
    <h1>You're offline</h1>
    <p>Chatzo needs an internet connection for live voice chatrooms and messaging. Reconnect and tap retry.</p>
    <button onclick="window.location.reload()">Retry Connection</button>
  </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.all(
          PRECACHE_STATIC_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
          clients.forEach((client) => {
            try {
              client.postMessage({
                type: 'SW_UPDATED',
                version: CACHE_VERSION,
                buildId: SW_BUILD_ID,
              });
            } catch {
              // Ignore disconnected window clients
            }
          });
        })
      )
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'PURGE_CACHES') {
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => {});
  } else if (event.data.type === 'GET_SW_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ version: CACHE_VERSION, buildId: SW_BUILD_ID });
  }
});

function shouldBypassRequest(request, url) {
  // Only handle standard GET requests over http/https
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  // Never intercept Range requests (streaming audio/video)
  if (request.headers.has('range')) return true;

  // Never intercept cross-origin requests (Firebase, Google Auth, Razorpay, WebRTC TURN, CDNs)
  if (url.origin !== self.location.origin) return true;

  // Explicit hostname safety guard
  if (BYPASS_HOST_PATTERNS.some((host) => url.hostname.endsWith(host))) {
    return true;
  }

  // Never intercept backend APIs, Firebase reserved routes, SW itself, or Vite dev endpoints
  if (BYPASS_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return true;
  }

  // Never cache heavy video/audio/archive payloads in Cache Storage
  if (LARGE_MEDIA_EXTENSIONS.test(url.pathname)) {
    return true;
  }

  return false;
}

function isHtmlNavigationRequest(request, url) {
  if (request.mode === 'navigate' || request.destination === 'document') {
    return true;
  }
  if (url.pathname === '/' || url.pathname.endsWith('.html')) {
    return true;
  }
  const accept = request.headers.get('accept') || '';
  return accept.includes('text/html');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypassRequest(request, url)) {
    return;
  }

  // 1. Navigation / HTML entry pages: Strict Network-First (`no-store`) — NEVER cache HTML
  // so every new Chatzo publish loads the latest index.html and hashed JS/CSS immediately.
  if (isHtmlNavigationRequest(request, url)) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(
        () =>
          new Response(OFFLINE_FALLBACK_HTML, {
            status: 503,
            statusText: 'Service Unavailable',
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          })
      )
    );
    return;
  }

  // 2. Same-origin JS / CSS / JSON bundles: Network-First, never caching HTML 404 fallbacks
  if (CODE_BUNDLE_EXTENSIONS.test(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkResponse) => {
          const ct = (networkResponse.headers.get('content-type') || '').toLowerCase();
          if (
            networkResponse &&
            networkResponse.ok &&
            networkResponse.type === 'basic' &&
            !ct.includes('text/html')
          ) {
            const copy = networkResponse.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return networkResponse;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 3. Same-origin lightweight static images/icons/fonts: Stale-While-Revalidate
  if (STATIC_ASSET_EXTENSIONS.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          const networkFetch = fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
                cache.put(request, networkResponse.clone()).catch(() => {});
              }
              return networkResponse;
            })
            .catch(() => cachedResponse);

          return cachedResponse || networkFetch;
        })
      )
    );
  }
});
