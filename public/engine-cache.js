// Keep the versioned MuPDF distribution on-device between worker sessions.
const prefix = new URL('engine/1.26.4/', self.registration.scope).href
// The production build fills this list with the static application assets.
const appAssets = []
const appCache = 'sela-pdf-app-dev'
const scope = new URL(self.registration.scope)
self.addEventListener('install', (event) => {
  if (appAssets.length) {
    event.waitUntil(
      caches
        .open(appCache)
        .then((cache) =>
          cache.addAll(appAssets.map((path) => new URL(path, scope).href)),
        ),
    )
  }
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (appAssets.length) {
        const names = await caches.keys()
        await Promise.all(
          names
            .filter(
              (name) => name.startsWith('sela-pdf-app-') && name !== appCache,
            )
            .map((name) => caches.delete(name)),
        )
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin === scope.origin && url.pathname.startsWith(scope.pathname)) {
    const path = url.pathname.slice(scope.pathname.length)
    const asset =
      event.request.mode === 'navigate' && !path.endsWith('.html')
        ? (path ? path.replace(/\/?$/, '/') : '') + 'index.html'
        : path
    if (appAssets.includes(asset)) {
      event.respondWith(
        caches
          .open(appCache)
          .then(
            async (cache) =>
              (await cache.match(new URL(asset, scope).href)) ??
              fetch(event.request),
          ),
      )
      return
    }
  }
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
