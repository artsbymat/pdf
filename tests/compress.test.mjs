import test from 'node:test'
import assert from 'node:assert/strict'
import { compressPdf } from '../src/compress.js'

test('Compress replaces an eligible image only when JPEG is smaller', () => {
  const writes = []
  const imageObject = (size, masked = false) => ({
    isStream: () => true,
    get(key) {
      const value = {
        Subtype: 'Image',
        ColorSpace: 'DeviceRGB',
        Filter: 'DCTDecode',
        BitsPerComponent: 8,
        SMask: masked ? 1 : null,
      }[key]
      return {
        asName: () => value,
        asNumber: () => value,
        isNull: () => value == null,
      }
    },
    readRawStream: () => ({
      asUint8Array: () => new Uint8Array(size),
      destroy() {},
    }),
    writeRawStream: (bytes) => writes.push(bytes.byteLength),
    put() {},
    delete() {},
    destroy() {},
  })
  const images = [
    imageObject(40000),
    imageObject(20000),
    imageObject(40000, true),
  ]
  const doc = {
    countObjects: () => 4,
    newIndirect: (index) => images[index - 1],
    newName: (value) => value,
    loadImage: () => ({
      toPixmap: () => ({ asJPEG: () => new Uint8Array(24000), destroy() {} }),
      destroy() {},
    }),
  }
  let saves = 0
  const output = compressPdf(
    doc,
    () => new Uint8Array(++saves === 1 ? 100000 : 84000),
  )
  assert.deepEqual(writes, [24000])
  assert.equal(output.byteLength, 84000)
})
