const saveOptions = 'garbage=4,compress,compress-images,compress-fonts,objstms'

export function compressPdf(doc, save) {
  const optimized = save(doc, saveOptions)
  let changed = false
  for (let index = 1; index < doc.countObjects(); index++) {
    const object = doc.newIndirect(index)
    try {
      if (!object.isStream() || object.get('Subtype').asName() !== 'Image')
        continue
      const color = object.get('ColorSpace').asName()
      if (color !== 'DeviceRGB') continue
      const filter = object.get('Filter')
      if (
        !filter.isNull() &&
        !['DCTDecode', 'FlateDecode'].includes(filter.asName())
      )
        continue
      if (
        object.get('BitsPerComponent').asNumber() !== 8 ||
        [
          'ImageMask',
          'Mask',
          'SMask',
          'SMaskInData',
          'Decode',
          'Alternates',
        ].some((key) => !object.get(key).isNull())
      )
        continue

      const raw = object.readRawStream()
      let size
      try {
        size = raw.asUint8Array().byteLength
      } finally {
        raw.destroy()
      }
      if (size < 16384) continue

      const image = doc.loadImage(object)
      let jpeg
      try {
        const pixels = image.toPixmap()
        try {
          jpeg = pixels.asJPEG(68)
        } finally {
          pixels.destroy()
        }
      } finally {
        image.destroy()
      }
      if (jpeg.byteLength >= size) continue

      // Replace only the image stream so page graphics and searchable text stay intact.
      object.put('Filter', doc.newName('DCTDecode'))
      object.delete('DecodeParms')
      object.writeRawStream(jpeg)
      changed = true
    } finally {
      object.destroy()
    }
  }
  if (!changed) return optimized
  const recompressed = save(doc, saveOptions)
  return recompressed.byteLength < optimized.byteLength
    ? recompressed
    : optimized
}
