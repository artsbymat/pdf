import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { home, tools } from '../src/tools.ts'

const dist = new URL('../dist/', import.meta.url)
const template = await readFile(new URL('index.html', dist), 'utf8')
const configured = process.env.SITE_ORIGIN
const origin = configured ? new URL(configured) : undefined
if (
  origin &&
  (origin.protocol !== 'https:' || origin.href !== origin.origin + '/')
)
  throw new Error('SITE_ORIGIN harus berupa origin HTTPS tanpa path.')
const base = '/pdf/'

const escape = (value) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  )

const pages = [{ ...home, slug: '' }, ...tools]
for (const page of pages) {
  const title = page.slug ? page.name + ' | pdf' : 'pdf | Alat PDF di browser'
  const url = origin
    ? new URL(base + (page.slug ? page.slug + '/' : ''), origin).href
    : ''
  const metadata = [
    '<title>' + escape(title) + '</title>',
    '<meta name="description" content="' + escape(page.description) + '">',
    '<meta property="og:title" content="' + escape(title) + '">',
    '<meta property="og:description" content="' +
      escape(page.description) +
      '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="pdf">',
    '<meta property="og:locale" content="id_ID">',
    '<meta name="twitter:card" content="summary">',
    ...(url
      ? [
          '<link rel="canonical" href="' + escape(url) + '">',
          '<meta property="og:url" content="' + escape(url) + '">',
        ]
      : []),
  ]
  const links = tools
    .map(
      (tool) =>
        '<li><a href="' +
        escape(base + tool.slug + '/') +
        '">' +
        escape(tool.name) +
        '</a></li>',
    )
    .join('')
  const content =
    '<main><h1>' +
    escape(page.name) +
    '</h1><p>' +
    escape(page.description) +
    '</p><ul>' +
    links +
    '</ul></main>'
  const directory = new URL(page.slug ? page.slug + '/' : './', dist)
  await mkdir(directory, { recursive: true })
  await writeFile(
    new URL('index.html', directory),
    template
      .replace(/<title>.*?<\/title>/, metadata.join('\n    '))
      .replace('<div id="root"></div>', '<div id="root">' + content + '</div>'),
  )
}
if (origin) {
  const urls = pages.map(
    (page) =>
      '<url><loc>' +
      escape(new URL(base + (page.slug ? page.slug + '/' : ''), origin).href) +
      '</loc></url>',
  )
  await writeFile(
    new URL('sitemap.xml', dist),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.join('\n') +
      '\n</urlset>\n',
  )
}
