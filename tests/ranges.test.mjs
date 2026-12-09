import assert from 'node:assert/strict'
import test from 'node:test'
import { parseRanges } from '../src/ranges.ts'

test('Split mempertahankan urutan halaman dan batas tiap file ZIP', () => {
  assert.deepEqual(parseRanges('5, 1-3', 8), [[4], [0, 1, 2]])
  for (const input of ['2-9', '0', '4-2', '1,,2', 'a']) {
    assert.throws(() => parseRanges(input, 8))
  }
})
