import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@/components/ui/button'
import { prepare, registerEngineCache } from './engine'
import { Workspace } from './workspace'
import { home, tools } from './tools'
import './styles.css'

const base = import.meta.env.BASE_URL
const logo = (slug = 'warna') => base + 'logos/pdf-' + slug + '.svg'
let loading: Promise<void> | undefined
function loadEngine() {
  return (loading ??= prepare().catch((error) => {
    loading = undefined
    throw error
  }))
}
function App() {
  const [path, setPath] = useState(location.pathname)
  const tool = tools.find((t) => path.replace(/\/$/, '') === base + t.slug)
  const name = tool?.name ?? home.name
  useEffect(() => {
    document.title = tool ? name + ' | pdf' : 'pdf | Alat PDF di browser'
  }, [name, tool])
  function visit(target: string) {
    history.pushState(null, '', target)
    setPath(location.pathname)
    if (menu.current) menu.current.open = false
    window.scrollTo(0, 0)
  }
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const menu = useRef<HTMLDetailsElement>(null),
    modal = useRef<HTMLDialogElement>(null),
    next = useRef('')
  function open(target = '') {
    next.current = target
    modal.current?.showModal()
  }
  async function download() {
    setBusy(true)
    setError('')
    try {
      await loadEngine()
      setReady(true)
      try {
        localStorage.setItem('sela-engine', '1.26.4')
      } catch {
        /* Storage is optional. */
      }
      modal.current?.close()
      if (next.current) visit(next.current)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unduhan gagal. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    try {
      if (localStorage.getItem('sela-engine') === '1.26.4') void download()
    } catch {
      /* First visit. */
    }
    function dismiss(e: PointerEvent) {
      if (menu.current && !menu.current.contains(e.target as Node))
        menu.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    const back = () => setPath(location.pathname)
    window.addEventListener('popstate', back)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('popstate', back)
    }
  }, [])
  function navigate(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (menu.current) menu.current.open = false
    if (ready || e.currentTarget.pathname === base) visit(e.currentTarget.href)
    else open(e.currentTarget.href)
  }
  return (
    <>
      <header>
        <div className="nav">
          <details
            ref={menu}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                menu.current!.open = false
                menu.current?.querySelector('summary')?.focus()
              }
            }}
          >
            <summary>
              <img src={logo(tool?.slug)} alt="" />
              <span>
                <strong>{name} ⌄</strong>
                <small>
                  {tool?.description ?? 'Olah PDF di perangkat Anda.'}
                </small>
              </span>
            </summary>
            <nav className="panel">
              <a href={base} onClick={navigate}>
                <img src={logo()} alt="" />
                Semua alat PDF
              </a>
              {tools.map((t) => (
                <a key={t.slug} href={base + t.slug + '/'} onClick={navigate}>
                  <img src={logo(t.slug)} alt="" />
                  <span>
                    {t.name}
                    <small>{t.description}</small>
                  </span>
                </a>
              ))}
            </nav>
          </details>
          <Button disabled={ready || busy} onClick={() => open()}>
            {busy ? 'Memuat…' : ready ? 'WASM siap' : '↓ Unduh WASM'}
          </Button>
        </div>
      </header>
      <main>
        <h1>
          <img src={logo(tool?.slug)} alt="" />
          {name}
        </h1>
        <p>{tool?.description ?? 'File diproses di perangkat Anda.'}</p>
        {tool ? (
          <Workspace
            key={tool.slug}
            ready={ready}
            requireEngine={() => open()}
            tool={tool.slug}
          />
        ) : (
          <div className="tools">
            {tools.map((t) => (
              <a
                className="panel tool"
                key={t.slug}
                href={base + t.slug + '/'}
                onClick={navigate}
              >
                <h2>
                  <img src={logo(t.slug)} alt="" />
                  {t.name}
                  <span aria-hidden="true">↗</span>
                </h2>
                <p>{t.description}</p>
              </a>
            ))}
          </div>
        )}
      </main>
      <dialog
        ref={modal}
        className="panel"
        aria-labelledby="wasm-title"
        onClose={() => {
          next.current = ''
        }}
      >
        <h2 id="wasm-title">WASM belum diunduh</h2>
        <p>
          Unduh mesin PDF untuk menggunakan alat PDF. File Anda diproses di
          perangkat ini.
        </p>
        {error && <p role="alert">{error}</p>}
        {busy && <progress aria-label="Mengunduh mesin PDF" />}
        <div className="toolbar">
          <Button disabled={busy} onClick={download}>
            {busy ? 'Mengunduh…' : error ? 'Coba lagi' : '↓ Unduh WASM'}
          </Button>
          <button onClick={() => modal.current?.close()}>Tutup</button>
        </div>
      </dialog>
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void registerEngineCache().catch(() => {
    // Engine preparation reports registration errors when the user retries.
  })
}
