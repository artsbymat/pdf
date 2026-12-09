import assert from 'node:assert/strict'
import test from 'node:test'

test('Organize saves the source document with pages reordered and resources shared', async () => {
  const calls = []
  const doc = {
    countPages: () => 100,
    needsPassword: () => false,
    isPDF: () => true,
    loadPage(index) {
      calls.push(['load', index])
      return {
        getObject: () => ({
          getInheritable: () => ({ asNumber: () => 270 }),
          put: (key, value) => calls.push([key, value]),
        }),
        destroy() {},
      }
    },
    rearrangePages: (indices) => calls.push(['rearrange', indices]),
    saveToBuffer: () => ({
      asUint8Array: () => new Uint8Array([1, 2]),
      destroy() {},
    }),
    destroy() {},
  }
  let reply
  globalThis.self = {
    postMessage: (value) => {
      reply = value
    },
  }
  globalThis.mockOrganizeDoc = doc
  try {
    await import('../src/pdf.worker.js')
    const order = [99, ...Array.from({ length: 98 }, (_, i) => i)]
    await self.onmessage({
      data: {
        op: 'organize',
        engine:
          'data:text/javascript,export default {Document:{openDocument:()=>globalThis.mockOrganizeDoc}}',
        files: [new Blob()],
        pages: order.map((index) => ({
          file: 0,
          index,
          rotation: index === 99 ? 90 : 0,
        })),
      },
    })
    assert.deepEqual(calls, [
      ['load', 99],
      ['Rotate', 0],
      ['rearrange', order],
    ])
    assert.deepEqual(await reply.blob.bytes(), new Uint8Array([1, 2]))
  } finally {
    delete globalThis.self
    delete globalThis.mockOrganizeDoc
  }
})
