import { compressPdf } from './compress.js'
import { zipSync } from 'fflate'

let pdf
function save(doc, options) {
  const buffer = doc.saveToBuffer(options)
  try {
    return buffer.asUint8Array().slice()
  } finally {
    buffer.destroy()
  }
}
function extract(docs, pages) {
  const out = new pdf.PDFDocument()
  try {
    for (const { file, index } of pages) {
      out.graftPage(-1, docs[file], index)
    }
    return save(out, 'garbage=compact,compress')
  } finally {
    out.destroy()
  }
}
function organize(doc, pages) {
  for (const { index, rotation } of pages) {
    if (!rotation) continue
    const page = doc.loadPage(index)
    try {
      const object = page.getObject()
      const previous = object.getInheritable('Rotate').asNumber()
      object.put('Rotate', (((previous + rotation) % 360) + 360) % 360)
    } finally {
      page.destroy()
    }
  }
  // Reuse the original page resources instead of copying them into a new PDF.
  doc.rearrangePages(pages.map(({ index }) => index))
  return save(doc, 'garbage=4,compress,objstms')
}
function renderPage(doc, index, maxSize, rotation = 0) {
  const page = doc.loadPage(index)
  try {
    const [x, y, x1, y1] = page.getBounds()
    const scale = Math.min(
      maxSize <= 240 ? 1 : 4,
      maxSize / Math.max(x1 - x, y1 - y),
    )
    const matrix = pdf.Matrix.concat(
      pdf.Matrix.scale(scale, scale),
      pdf.Matrix.rotate(rotation),
    )
    const pixels = page.toPixmap(matrix, pdf.ColorSpace.DeviceRGB, false)
    try {
      return new Blob([pixels.asPNG()], { type: 'image/png' })
    } finally {
      pixels.destroy()
    }
  } finally {
    page.destroy()
  }
}
self.onmessage = async ({ data }) => {
  const docs = []
  try {
    pdf = (await import(/* @vite-ignore */ data.engine)).default
    if (data.op === 'init') {
      const probe = new pdf.PDFDocument()
      try {
        probe.countPages()
      } finally {
        probe.destroy()
      }
      self.postMessage({ ok: true })
      return
    }
    for (const file of data.files) {
      const doc = pdf.Document.openDocument(
        await file.arrayBuffer(),
        'application/pdf',
      )
      docs.push(doc)
      if (doc.needsPassword())
        throw Error(
          'PDF memerlukan kata sandi. Pilih dokumen yang sudah dibuka kuncinya.',
        )
      if (!doc.isPDF() || !doc.countPages())
        throw Error('PDF tidak dapat dibaca.')
    }
    if (data.op === 'preview') {
      self.postMessage({
        blob: renderPage(docs[0], data.index, 1600, data.rotation),
      })
      return
    }
    if (data.op === 'inspect') {
      const doc = docs[0],
        count = doc.countPages(),
        thumbs = []
      for (let i = 0; i < (data.all ? count : 1); i++) {
        thumbs.push(renderPage(doc, i, 240))
      }
      const form = doc.getTrailer().get('Root', 'AcroForm')
      self.postMessage({ count, thumbs, sensitive: !!form && !form.isNull() })
      return
    }
    let bytes
    if (data.op === 'compress') bytes = compressPdf(docs[0], save)
    else if (data.op === 'organize') bytes = organize(docs[0], data.pages)
    else if (data.zip) {
      const entries = {}
      data.groups.forEach((group, i) => {
        const label =
          group.length === 1
            ? group[0] + 1
            : group[0] + 1 + '-' + (group.at(-1) + 1)
        entries[String(i + 1).padStart(2, '0') + '-halaman-' + label + '.pdf'] =
          extract(
            docs,
            group.map((index) => ({ file: 0, index })),
          )
      })
      bytes = zipSync(entries, { level: 0 })
    } else bytes = extract(docs, data.pages)
    self.postMessage({
      blob: new Blob([bytes], {
        type: data.zip ? 'application/zip' : 'application/pdf',
      }),
    })
  } catch (e) {
    const message = String(e?.message || e)
    self.postMessage({
      error: /memory|alloc/i.test(message)
        ? 'Memori perangkat tidak cukup.'
        : message.startsWith('PDF ')
          ? message
          : data.op === 'init'
            ? 'Mesin PDF gagal dimuat. Periksa koneksi lalu coba lagi.'
            : 'PDF tidak dapat diproses. Periksa file atau coba PDF lain.',
    })
  } finally {
    for (const doc of docs) doc.destroy()
  }
}
