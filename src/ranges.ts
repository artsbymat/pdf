export function parseRanges(value: string, count: number): number[][] {
  return value.split(',').map((part) => {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part.trim())
    if (!match)
      throw Error('Gunakan nomor halaman atau rentang seperti 5, 1-3.')
    const first = Number(match[1]),
      last = Number(match[2] ?? first)
    if (first < 1 || last < first || last > count)
      throw Error('Pilih rentang berurutan antara halaman 1 dan ' + count + '.')
    return Array.from({ length: last - first + 1 }, (_, i) => first + i - 1)
  })
}
