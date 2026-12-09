import { useEffect, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { job } from './engine'

export type PreviewPage = { file: File; index: number; rotation: number }

export function PdfLightbox({
  pages,
  start,
  onClose,
}: {
  pages: PreviewPage[]
  start: number
  onClose: () => void
}) {
  const title = useId()
  const [position, setPosition] = useState(start)
  const [zoom, setZoom] = useState(100)
  const [image, setImage] = useState<{ page: PreviewPage; url: string }>()
  const [error, setError] = useState('')
  const page = pages[position]

  useEffect(() => {
    const controller = new AbortController()
    let url = ''
    setError('')
    void job(
      {
        op: 'preview',
        files: [page.file],
        index: page.index,
        rotation: page.rotation,
      },
      controller.signal,
    )
      .then(({ blob }) => {
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob)
        setImage({ page, url })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message)
      })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [page])

  function step(delta: number) {
    setPosition((value) =>
      Math.max(0, Math.min(pages.length - 1, value + delta)),
    )
    setZoom(100)
  }

  return (
    <Dialog
      className="panel pdf-lightbox"
      aria-labelledby={title}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        step(event.key === 'ArrowLeft' ? -1 : 1)
      }}
    >
      <div className="lightbox-header">
        <div>
          <h2 id={title}>Pratinjau PDF</h2>
          <p>
            {page.file.name} · Halaman {page.index + 1}
          </p>
        </div>
        <form method="dialog">
          <Button type="submit" autoFocus>
            Tutup
          </Button>
        </form>
      </div>
      <div className="lightbox-view">
        {image?.page === page ? (
          <img
            src={image.url}
            alt={'Halaman ' + (page.index + 1)}
            style={{ width: zoom + '%' }}
          />
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <p role="status">Memuat halaman…</p>
        )}
      </div>
      <div className="lightbox-controls">
        {pages.length > 1 && (
          <div role="group" aria-label="Navigasi halaman">
            <Button
              aria-label="Halaman sebelumnya"
              disabled={position === 0}
              onClick={() => step(-1)}
            >
              ←
            </Button>
            <span aria-live="polite">
              {position + 1} / {pages.length}
            </span>
            <Button
              aria-label="Halaman berikutnya"
              disabled={position === pages.length - 1}
              onClick={() => step(1)}
            >
              →
            </Button>
          </div>
        )}
        <div role="group" aria-label="Zoom">
          <Button
            aria-label="Perkecil"
            disabled={zoom === 50}
            onClick={() => setZoom(zoom - 25)}
          >
            −
          </Button>
          <span aria-live="polite">{zoom}%</span>
          <Button
            aria-label="Perbesar"
            disabled={zoom === 250}
            onClick={() => setZoom(zoom + 25)}
          >
            +
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
