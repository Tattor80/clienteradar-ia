const CACHE = 'clienteradar-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()))

// Network-first: CRM data must always be fresh.
// Only fall back to cache for navigation (so the shell loads offline).
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(
    fetch(e.request).catch(() =>
      caches.open(CACHE).then((c) => c.match('/dashboard') ?? Response.error())
    )
  )
})
