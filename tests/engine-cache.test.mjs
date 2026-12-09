import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

test('engine and production worker load from cache after the initial download', async () => {
  const scope = 'https://sela.test/pdf/'
  const handlers = {}
  const entries = new Map()
  const requests = []
  const cache = {
    match: (request) => entries.get(request.url)?.clone(),
    put: (request, response) => entries.set(request.url, response),
  }
  const self = {
    registration: { scope },
    addEventListener: (key, fn) => (handlers[key] = fn),
  }
  vm.runInNewContext(
    await readFile(
      new URL('../public/engine-cache.js', import.meta.url),
      'utf8',
    ),
    {
      self,
      URL,
      Response,
      caches: { open: () => cache },
      fetch: async (target) => {
        requests.push(typeof target === 'string' ? target : target.url)
        return new Response('asset')
      },
    },
  )
  async function get(path) {
    let pending
    handlers.fetch({
      request: new Request(scope + path),
      respondWith: (response) => (pending = response),
    })
    return pending && (await pending).text()
  }
  for (const path of [
    'engine/1.26.4/mupdf-wasm.wasm',
    'assets/pdf.worker-test.js',
  ]) {
    assert.equal(await get(path), 'asset')
    assert.equal(await get(path), 'asset')
  }
  assert.equal(await get('private-document.pdf'), undefined)
  assert.equal(requests.length, 2)
})
