// Postbuild step: give every route its own HTML file, and write 404.html.
//
// GitHub Pages only returns 200 for files that exist. A clean-URL SPA has
// one file, index.html, so a direct hit on /seed-library used to be served
// from 404.html: the page rendered, but with a 404 status and the home
// page's title and share image. Link previews (LinkedIn, Slack, iMessage)
// don't run JavaScript, so they showed the wrong card or none at all.
//
// This script fixes both:
//
//   1. For every route, write dist/<route>.html: a copy of index.html with
//      that route's title, description, share image, and robots tag baked
//      into <head>. GitHub Pages serves /seed-library from
//      seed-library.html with a 200. The values come from
//      src/data/routeMeta.js, the same module App.jsx uses at runtime.
//   2. Write dist/404.html as a copy of index.html, so an unknown path
//      still renders the SPA (which falls back to the home page).
//
// Routes with children (/docs, /docs/components, /blog) also get
// <route>/index.html, in case the directory wins over the .html file when
// both exist.

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createServer } from 'vite'

const SITE_URL = 'https://anthonyships.com'

const dist = resolve(process.cwd(), 'dist')
const indexPath = resolve(dist, 'index.html')
const manifestPath = resolve(dist, '.vite/manifest.json')

if (!existsSync(indexPath)) {
  console.error('spa-fallback: dist/index.html not found. Did vite build succeed?')
  process.exit(1)
}

const indexHtml = readFileSync(indexPath, 'utf8')

copyFileSync(indexPath, resolve(dist, '404.html'))
console.log('spa-fallback: wrote dist/404.html')

// The data modules import images and use import.meta.glob, which only
// Vite understands, so load them through a Vite server that never listens.
const vite = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
  // Its own cache folder, so running a build doesn't invalidate the
  // dependency cache of a dev server that's open at the same time.
  cacheDir: 'node_modules/.vite-postbuild',
})
let routeMeta
try {
  routeMeta = await vite.ssrLoadModule('/src/data/routeMeta.js')
} finally {
  await vite.close()
}
const { allRouteKeys, metaForRoute, DEFAULT_SHARE_IMAGE } = routeMeta

// Loaded this way, an imported image is its source path
// ("/src/assets/x.jpg"). The build manifest maps that to the hashed file
// in dist ("assets/x-abc123.jpg"). Paths under public/ are already final.
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}
function builtImageUrl(image) {
  if (!image) return `${SITE_URL}${DEFAULT_SHARE_IMAGE}`
  if (/^https?:\/\//.test(image)) return image
  if (image.startsWith('/src/')) {
    const entry = manifest[image.slice(1)]
    if (!entry) {
      console.warn(`spa-fallback: no built file for ${image}, using the default share image`)
      return `${SITE_URL}${DEFAULT_SHARE_IMAGE}`
    }
    return `${SITE_URL}/${entry.file}`
  }
  return `${SITE_URL}${image.startsWith('/') ? '' : '/'}${image}`
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// Replace the content of one meta tag that index.html already has. Throws
// if the tag is missing, so a change to index.html can't silently stop
// the per-route values from landing.
function setMeta(html, attr, key, value) {
  const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`)
  if (!re.test(html)) throw new Error(`spa-fallback: index.html has no <meta ${attr}="${key}">`)
  return html.replace(re, (_, open, close) => `${open}${escapeAttr(value)}${close}`)
}

function htmlForRoute(routeKey) {
  const { title, description, image, noindex } = metaForRoute(routeKey)
  const imageUrl = builtImageUrl(image)
  let html = indexHtml.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  html = setMeta(html, 'name', 'description', description)
  html = setMeta(html, 'property', 'og:title', title)
  html = setMeta(html, 'property', 'og:description', description)
  html = setMeta(html, 'property', 'og:url', `${SITE_URL}/${routeKey}`)
  html = setMeta(html, 'property', 'og:image', imageUrl)
  html = setMeta(html, 'name', 'twitter:title', title)
  html = setMeta(html, 'name', 'twitter:description', description)
  html = setMeta(html, 'name', 'twitter:image', imageUrl)
  // index.html's size and alt text describe the default share image only.
  if (image !== DEFAULT_SHARE_IMAGE) {
    html = html.replace(/\s*<meta property="og:image:(width|height|alt)" content="[^"]*" \/>/g, '')
  }
  const robots = `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow'}" />`
  return html.replace('</title>', `</title>\n    ${robots}`)
}

const routeKeys = allRouteKeys().filter((key) => key !== '')
// Every route that has routes beneath it: 'docs', 'docs/components', 'blog'.
const parents = new Set()
for (const key of routeKeys) {
  const parts = key.split('/')
  for (let i = 1; i < parts.length; i++) parents.add(parts.slice(0, i).join('/'))
}

let written = 0
for (const key of routeKeys) {
  const html = htmlForRoute(key)
  const targets = [resolve(dist, `${key}.html`)]
  if (parents.has(key)) targets.push(resolve(dist, key, 'index.html'))
  for (const target of targets) {
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, html)
    written += 1
  }
}
console.log(`spa-fallback: wrote ${written} route files for ${routeKeys.length} routes`)

// The manifest was only needed here; don't publish it.
rmSync(resolve(dist, '.vite'), { recursive: true, force: true })
