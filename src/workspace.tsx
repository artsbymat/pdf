import { useEffect, useRef, useState } from 'react'
import { job } from './engine'
import { PdfLightbox, type PreviewPage } from './pdf-lightbox'
import { parseRanges } from './ranges'
import { Button } from '@/components/ui/button'

type Item = { file: File; count: number; thumbs: Blob[]; sensitive: boolean }
type Page = { index: number; rotation: number }
type Output = { blob: Blob; name: string; original: boolean }
export type Tool = 'merge' | 'split' | 'compress' | 'organize'
const actions = {
  merge: 'Gabungkan PDF',
  split: 'Pisahkan PDF',
  compress: 'Kompres PDF',
  organize: 'Simpan PDF',
}
const sizes = (n: number) =>
  n < 1024
    ? n + ' B'
    : n < 1048576
      ? (n / 1024).toFixed(1) + ' KB'
      : (n / 1048576).toFixed(2) + ' MB'
function useUrl(blob?: Blob) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) {
      setUrl('')
      return
    }
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}
function Preview({
  blob,
  rotation = 0,
  onClick,
  label,
}: {
  blob: Blob
  rotation?: number
  onClick: () => void
  label: string
}) {
  const url = useUrl(blob)
  return (
    <button
      type="button"
      className="preview preview-trigger"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={label}
    >
      {url && (
        <img
          src={url}
          alt=""
          style={{ transform: 'rotate(' + rotation + 'deg)' }}
        />
      )}
    </button>
  )
}
function move<T>(list: T[], from: number, to: number) {
  const next = [...list]
  if (from < 0 || to < 0 || from >= next.length || to >= next.length)
    return list
  next.splice(to, 0, next.splice(from, 1)[0])
  return next
}
export function Workspace({
  tool,
  ready,
  requireEngine,
}: {
  tool: Tool
  ready: boolean
  requireEngine: () => void
}) {
  const [items, setItems] = useState<Item[]>([]),
    [pages, setPages] = useState<Page[]>([])
  const [undo, setUndo] = useState<Page[] | null>(null),
    [range, setRange] = useState(''),
    [zip, setZip] = useState(false)
  const [busy, setBusy] = useState(''),
    [error, setError] = useState(''),
    [result, setResult] = useState<Output>()
  const [over, setOver] = useState(false),
    [selected, setSelected] = useState<number[]>([])
  const [lightbox, setLightbox] = useState<{
    pages: PreviewPage[]
    start: number
  }>()
  const task = useRef<AbortController | null>(null),
    input = useRef<HTMLInputElement>(null),
    drag = useRef(-1)
  const merge = tool === 'merge',
    organize = tool === 'organize',
    first = items[0],
    url = useUrl(result?.blob)
  useEffect(() => () => task.current?.abort(), [])
  function showPreview(item: Item, start = 0) {
    const order = organize
      ? pages
      : Array.from(
          { length: tool === 'compress' ? 1 : item.count },
          (_, index) => ({ index, rotation: 0 }),
        )
    setLightbox({
      start,
      pages: order.map((page) => ({ ...page, file: item.file })),
    })
  }
  function reset() {
    setError('')
    setResult(undefined)
  }
  async function run(
    label: string,
    work: (signal: AbortSignal) => Promise<void>,
  ) {
    if (task.current) return
    const controller = new AbortController()
    task.current = controller
    setBusy(label)
    reset()
    try {
      await work(controller.signal)
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Proses gagal.')
    } finally {
      task.current = null
      setBusy('')
    }
  }
  function add(files: File[]) {
    if (!ready) {
      requireEngine()
      return
    }
    if (!files.length) return
    if (!merge && files.length > 1) {
      setError('Pilih satu PDF untuk alat ini.')
      return
    }
    void run('Memeriksa PDF…', async (signal) => {
      for (const file of files) {
        const info = await job(
          { op: 'inspect', files: [file], all: organize || tool === 'split' },
          signal,
        )
        signal.throwIfAborted()
        const item = {
          file,
          count: info.count,
          thumbs: info.thumbs,
          sensitive: info.sensitive,
        }
        setItems((prev) => (merge ? [...prev, item] : [item]))
        if (!merge) {
          setPages(
            Array.from({ length: info.count }, (_, index) => ({
              index,
              rotation: 0,
            })),
          )
          setRange('')
          setSelected([])
          setUndo(null)
        }
      }
    })
  }
  let groups: number[][] = [],
    rangeError = ''
  if (tool === 'split' && first && range.trim()) {
    try {
      groups = parseRanges(range, first.count)
    } catch (e) {
      rangeError = (e as Error).message
    }
  }
  function process() {
    if (
      items.some((item) => item.sensitive) &&
      !window.confirm(
        'PDF berisi formulir atau tanda tangan. Ekspor dapat mengubah isian atau membatalkan tanda tangan. Lanjutkan?',
      )
    )
      return
    void run('Memproses dokumen…', async (signal) => {
      const sequence = merge
        ? items.flatMap((item, file) =>
            Array.from({ length: item.count }, (_, index) => ({ file, index })),
          )
        : organize
          ? pages.map((p) => ({ ...p, file: 0 }))
          : groups.flat().map((index) => ({ file: 0, index }))
      const zipped = tool === 'split' && zip
      const { blob } = await job(
        {
          op: tool,
          files: items.map((i) => i.file),
          pages: sequence,
          zip: zipped,
          groups,
        },
        signal,
      )
      signal.throwIfAborted()
      const original = tool === 'compress' && blob.size >= first.file.size
      const suffix = {
        compress: 'kompres',
        split: 'split',
        organize: 'diatur',
        merge: '',
      }[tool]
      setResult({
        blob: original ? first.file : blob,
        original,
        name: original
          ? first.file.name
          : merge
            ? 'gabungan.pdf'
            : first.file.name.replace(/\.pdf$/i, '') +
              '-' +
              suffix +
              (zipped ? '.zip' : '.pdf'),
      })
    })
  }
  function reorder(from: number, to: number) {
    reset()
    if (merge) setItems(move(items, from, to))
    else {
      setPages(move(pages, from, to))
      setUndo(null)
    }
  }
  function removePages(indices: number[]) {
    reset()
    setUndo(pages)
    setPages(pages.filter((p) => !indices.includes(p.index)))
    setSelected([])
  }
  function rotate(index: number, angle: number) {
    reset()
    setPages(
      pages.map((p) =>
        p.index === index
          ? { ...p, rotation: (p.rotation + angle + 360) % 360 }
          : p,
      ),
    )
  }
  const valid =
    first &&
    (!merge || items.length >= 2) &&
    (!organize || pages.length > 0) &&
    (tool !== 'split' || groups.length > 0)
  function pick() {
    if (ready) input.current?.click()
    else requireEngine()
  }
  function grip(i: number) {
    return (
      <span
        draggable={!busy}
        onDragStart={(e) => {
          drag.current = i
          e.dataTransfer.setData('text/plain', String(i))
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => (drag.current = -1)}
        className="grip"
        title="Seret untuk memindahkan"
      >
        <svg width="16" height="22" viewBox="0 0 16 22" aria-hidden="true">
          {[4, 11, 18].map((y) => (
            <g key={y}>
              <circle cx="4" cy={y} r="2" />
              <circle cx="11" cy={y} r="2" />
            </g>
          ))}
        </svg>
      </span>
    )
  }
  function drop(i: number) {
    return {
      onDragOver: (e: React.DragEvent) => e.preventDefault(),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault()
        if (!busy && drag.current >= 0) reorder(drag.current, i)
        drag.current = -1
      },
    }
  }
  function arrows(i: number, total: number) {
    return (
      <>
        <button
          aria-label="Pindah sebelumnya"
          disabled={i === 0}
          onClick={() => reorder(i, i - 1)}
        >
          ←
        </button>
        <button
          aria-label="Pindah berikutnya"
          disabled={i === total - 1}
          onClick={() => reorder(i, i + 1)}
        >
          →
        </button>
      </>
    )
  }
  return (
    <section className="workspace">
      {lightbox && (
        <PdfLightbox {...lightbox} onClose={() => setLightbox(undefined)} />
      )}
      <input
        hidden
        type="file"
        ref={input}
        accept=".pdf,application/pdf"
        multiple={merge}
        onChange={(e) => {
          add(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <fieldset disabled={!!busy} className="work">
        <div
          className={'panel picker ' + (over ? 'over' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            if (!busy) setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            if (!busy) add(Array.from(e.dataTransfer.files))
          }}
        >
          {first && (tool === 'compress' || (organize && pages.length > 0)) && (
            <Preview
              blob={first.thumbs[organize ? pages[0].index : 0]}
              rotation={organize ? pages[0].rotation : 0}
              onClick={() => showPreview(first)}
              label="Perbesar pratinjau dokumen"
            />
          )}
          <div className="grow">
            <h2>
              {first
                ? merge
                  ? 'Urutan dokumen'
                  : first.file.name
                : 'Pilih file PDF'}
            </h2>
            <p>
              {first
                ? merge
                  ? items.length +
                    ' file · ' +
                    items.reduce((n, i) => n + i.count, 0) +
                    ' halaman'
                  : first.count + ' halaman · ' + sizes(first.file.size)
                : merge
                  ? 'Seret dua PDF atau lebih ke sini.'
                  : 'Seret satu PDF ke sini.'}
            </p>
          </div>
          <Button onClick={pick}>
            {first ? (merge ? 'Tambah PDF' : 'Ganti PDF') : 'Pilih PDF'}
          </Button>
        </div>
        {merge && (
          <div className="file-grid">
            {items.map((item, i) => (
              <article key={i} className="panel file-card" {...drop(i)}>
                {grip(i)}
                <Preview
                  blob={item.thumbs[0]}
                  onClick={() => showPreview(item)}
                  label={'Perbesar pratinjau ' + item.file.name}
                />
                <h3 title={item.file.name}>{item.file.name}</h3>
                <small>{item.count} halaman</small>
                <div className="controls">
                  {arrows(i, items.length)}
                  <button
                    aria-label={'Hapus ' + item.file.name}
                    onClick={() => {
                      reset()
                      setItems(items.filter((_, j) => j !== i))
                    }}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
                    </svg>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        {tool === 'split' && first && (
          <div className="page-grid">
            {first.thumbs.map((thumb, index) => (
              <figure className="panel page-card split-page-card" key={index}>
                <Preview
                  blob={thumb}
                  onClick={() => showPreview(first, index)}
                  label={'Perbesar halaman ' + (index + 1)}
                />
                <figcaption>Halaman {index + 1}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {organize && first && (
          <>
            <div className="toolbar organize-toolbar">
              <span>{selected.length} halaman terpilih</span>
              <button
                disabled={!selected.length}
                onClick={() => removePages(selected)}
              >
                Hapus
              </button>
              {undo && (
                <button
                  onClick={() => {
                    reset()
                    setPages(undo)
                    setUndo(null)
                  }}
                >
                  Urungkan
                </button>
              )}
            </div>
            <div className="page-grid">
              {pages.map((p, i) => (
                <article
                  className="panel page-card organize-page-card"
                  key={p.index}
                  {...drop(i)}
                >
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.includes(p.index)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, p.index]
                            : selected.filter((v) => v !== p.index),
                        )
                      }
                    />{' '}
                    Asal {p.index + 1}
                  </label>
                  {grip(i)}
                  <Preview
                    blob={first.thumbs[p.index]}
                    rotation={p.rotation}
                    onClick={() => showPreview(first, i)}
                    label={'Perbesar halaman asal ' + (p.index + 1)}
                  />
                  <small>Posisi {i + 1}</small>
                  <div className="controls">
                    <button
                      aria-label="Putar kiri 90°"
                      onClick={() => rotate(p.index, -90)}
                    >
                      ↶
                    </button>
                    <button
                      aria-label="Putar kanan 90°"
                      onClick={() => rotate(p.index, 90)}
                    >
                      ↷
                    </button>
                    {arrows(i, pages.length)}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </fieldset>
      <aside>
        {error && (
          <div className="panel error" role="alert">
            {error}
          </div>
        )}
        {busy ? (
          <div className="panel">
            <p role="status">{busy}</p>
            <progress aria-label={busy} />
            <Button onClick={() => task.current?.abort()}>Batalkan</Button>
          </div>
        ) : (
          first && (
            <div className="panel actions">
              {tool === 'split' && (
                <>
                  <label>
                    Halaman atau rentang
                    <input
                      className="range"
                      value={range}
                      placeholder="5, 1-3"
                      aria-invalid={!!rangeError}
                      aria-describedby="range-info"
                      onChange={(e) => {
                        reset()
                        setRange(e.target.value)
                      }}
                    />
                  </label>
                  <small id="range-info">
                    {rangeError || 'Nomor halaman dimulai dari 1.'}
                  </small>
                  <fieldset>
                    <legend>Format unduhan</legend>
                    {['Satu PDF', 'Satu PDF per rentang (ZIP)'].map((v, i) => (
                      <label key={v}>
                        <input
                          type="radio"
                          checked={zip === !!i}
                          onChange={() => {
                            reset()
                            setZip(!!i)
                          }}
                        />{' '}
                        {v}
                      </label>
                    ))}
                  </fieldset>
                  {zip && !!groups.length && (
                    <p>{groups.length} PDF dalam ZIP</p>
                  )}
                </>
              )}
              {merge && (
                <p>
                  {items.length} file · {items.reduce((n, i) => n + i.count, 0)}{' '}
                  halaman
                </p>
              )}
              {merge && items.length < 2 && (
                <small>Tambahkan minimal dua PDF.</small>
              )}
              {organize && !pages.length && (
                <small>Simpan minimal satu halaman.</small>
              )}
              {!result && (
                <Button disabled={!valid} onClick={process}>
                  {actions[tool]}
                </Button>
              )}
              {result && (
                <div role="status">
                  <h2>
                    {tool === 'compress' ? 'Hasil kompresi' : 'Hasil PDF'}
                  </h2>
                  {tool === 'compress' && (
                    <dl>
                      <dt>Ukuran awal</dt>
                      <dd>{sizes(first.file.size)}</dd>
                      <dt>Ukuran hasil</dt>
                      <dd>{sizes(result.blob.size)}</dd>
                      <dt>Penghematan</dt>
                      <dd>
                        {Math.round(
                          100 * (1 - result.blob.size / first.file.size),
                        )}
                        %
                      </dd>
                    </dl>
                  )}
                  {result.original && <p>Ukuran file tidak berkurang.</p>}
                  <p>
                    {result.name} · {sizes(result.blob.size)}
                  </p>
                  {url && (
                    <a className="download" href={url} download={result.name}>
                      ↓{' '}
                      {result.original
                        ? 'Unduh file asli'
                        : result.name.endsWith('.zip')
                          ? 'Unduh ZIP'
                          : 'Unduh PDF'}
                    </a>
                  )}
                </div>
              )}
            </div>
          )
        )}
      </aside>
    </section>
  )
}
