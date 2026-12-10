const base = import.meta.env.BASE_URL
export function registerEngineCache() {
  if (!('serviceWorker' in navigator))
    throw Error('Gunakan HTTPS atau localhost untuk mengunduh mesin PDF.')
  return navigator.serviceWorker.register(base + 'engine-cache.js', {
    scope: base,
  })
}
export async function prepare() {
  await registerEngineCache()
  await navigator.serviceWorker.ready
  if (!navigator.serviceWorker.controller)
    await new Promise<void>((resolve) => {
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => resolve(),
        { once: true },
      )
    })
  await job({ op: 'init' }, new AbortController().signal)
}
type Reply = {
  count: number
  thumbs: Blob[]
  sensitive: boolean
  blob: Blob
  error?: string
}
export function job(
  message: Record<string, unknown>,
  signal: AbortSignal,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const worker = new Worker(new URL('./pdf.worker.js', import.meta.url), {
      type: 'module',
    })
    const stop = () => {
      worker.terminate()
      signal.removeEventListener('abort', abort)
    }
    const abort = () => {
      stop()
      reject(new DOMException('Dibatalkan', 'AbortError'))
    }
    signal.addEventListener('abort', abort, { once: true })
    worker.onmessage = ({ data }) => {
      stop()
      if (data.error) reject(Error(data.error))
      else resolve(data)
    }
    worker.onerror = () => {
      stop()
      reject(Error('Mesin PDF gagal dimuat. Periksa koneksi lalu coba lagi.'))
    }
    worker.postMessage({
      ...message,
      engine: new URL(base + 'engine/1.26.4/mupdf.js', location.origin).href,
    })
  })
}
