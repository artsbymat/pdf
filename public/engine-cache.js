// Keep the versioned MuPDF distribution on-device between worker sessions.
const prefix = new URL('engine/1.26.4/', self.registration.scope).href
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const workers = new URL('assets/', self.registration.scope).href
  if (
    event.request.url.startsWith(workers) &&
    /^pdf\.worker-[\w-]+\.js$/.test(event.request.url.slice(workers.length))
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open('sela-pdf-workers')
        const saved = await cache.match(event.request)
        if (saved) return saved
        const response = await fetch(event.request)
        if (response.ok) await cache.put(event.request, response.clone())
        return response
      })(),
    )
    return
  }
  if (!event.request.url.startsWith(prefix)) return
  const file = event.request.url.slice(prefix.length)
  if (!['mupdf.js', 'mupdf-wasm.js', 'mupdf-wasm.wasm'].includes(file)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open('sela-mupdf-1.26.4')
      const saved = await cache.match(event.request)
      if (saved) return saved
      const remote = await fetch(
        'https://cdn.jsdelivr.net/npm/mupdf@1.26.4/dist/' + file,
        { credentials: 'omit', referrerPolicy: 'no-referrer' },
      )
      if (!remote.ok) return Response.error()
      const local = new Response(remote.body, {
        headers: {
          'Content-Type': file.endsWith('.wasm')
            ? 'application/wasm'
            : 'text/javascript',
        },
      })
      await cache.put(event.request, local.clone())
      return local
    })(),
  )
})
