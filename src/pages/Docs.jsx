// Docs is the in-app documentation site, served at /docs. It owns its own
// sub-router: any URL like /docs/components/lightbox resolves to this same
// component (see App.jsx's two-step route lookup), and then this file's
// internal logic picks the right page content. The file is organized as:
//
//   1. Helper components (Code, PropsTable, Note, Pager, PageWrap, CopyButton)
//   2. Page components, one per docs subpath
//   3. COMPONENT_DOCS data and a generator for the component pages
//   4. A PAGES map that ties subpath strings to page components
//   5. The Sidebar component
//   6. The main Docs component (sub-router + layout)
//
// To add a new docs page: create a page component, add it to PAGES with
// its subpath as the key, and add an entry to data/docsNav.js so it shows
// up in the sidebar.

import { useEffect, useRef, useState } from 'react'
import Navbar from '../components/Navbar'
import { DOCS_NAV, DOCS_FLAT, findDocsPage } from '../data/docsNav'

// Recursively walks a React node tree and returns its text content.
// Used by Code below to expose the example as plain text to the copy
// button, even when the JSX has nested children. The recursion handles:
//   strings and numbers => coerced to string
//   arrays              => map and concatenate
//   React elements      => recurse into .props.children
//   null / boolean      => empty string
function extractText(node) {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (typeof node === 'object' && node.props?.children) {
    return extractText(node.props.children)
  }
  return ''
}

// CopyButton sits in the corner of every code block. Click to copy the
// example to the clipboard; the button briefly shows "Copied" feedback.
// Demonstrates two browser APIs: the modern clipboard API and a fallback
// for older browsers using an off-screen textarea.
function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  // Ref holds the setTimeout id so we can cancel it on unmount or when
  // a new copy fires before the previous one has reset.
  const timerRef = useRef(null)

  // Cleanup-only effect: the outer arrow returns the cleanup function,
  // which runs on unmount and clears any pending reset timer. Stops the
  // timer from firing setCopied on a dead component.
  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const copy = async () => {
    try {
      // Modern clipboard API. The optional chaining ?.writeText safely
      // returns undefined on browsers that don't expose it (some old
      // mobile browsers, non-HTTPS contexts), letting us fall through.
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        // Fallback for older browsers: create an off-screen textarea,
        // select it, and execCommand('copy'). position:fixed + opacity:0
        // hides it visually but keeps it selectable.
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        ta.remove()
      }
      setCopied(true)
      // Clear any pending reset before scheduling a new one so rapid
      // re-clicks don't get cut short by the previous timer firing.
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard write can throw in sandboxed contexts (iframe without
      // permission). Swallow silently; user notices "Copied" never appears.
    }
  }

  return (
    <button
      type="button"
      className={`docs-copy${copied ? ' is-copied' : ''}`}
      onClick={copy}
      aria-label={copied ? 'Copied to clipboard' : 'Copy code'}
    >
      <span className="docs-copy-icon" aria-hidden="true">
        {copied ? (
          <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8l3.5 3.5L13 5" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="9" height="11" rx="1" />
            <path d="M6 3V2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-1" />
          </svg>
        )}
      </span>
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  )
}

/* ============================================================
   Helpers
   ============================================================ */

function Code({ lang = 'jsx', head, children }) {
  const text = extractText(children)
  return (
    <>
      {head && (
        <div className="docs-code-head">
          <span>{head}</span>
          <span>{lang}</span>
        </div>
      )}
      <pre className="docs-code">
        <CopyButton text={text} />
        <code>{children}</code>
      </pre>
    </>
  )
}

function PropsTable({ rows }) {
  return (
    <table className="docs-props">
      <thead>
        <tr>
          <th>Name</th>
          <th>Type</th>
          <th>Default</th>
          <th>Description</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}>
            <td>
              {r.name}
              {r.required && <span className="req">required</span>}
            </td>
            <td>{r.type}</td>
            <td>{r.default || '—'}</td>
            <td>{r.desc}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Note({ kind = 'info', children }) {
  const cls = kind === 'info' ? 'docs-note' : `docs-note docs-note--${kind}`
  const mark = kind === 'warn' ? '!' : kind === 'good' ? '✓' : 'i'
  return (
    <div className={cls}>
      <span className="docs-note-mark">{mark}</span>
      <div>{children}</div>
    </div>
  )
}

// Pager renders the "← Previous / Next →" links at the bottom of every
// docs page. DOCS_FLAT is a pre-flattened ordered list of every docs page
// (see data/docsNav.js), so prev/next are just neighbors in that array.
function Pager({ path }) {
  const idx = DOCS_FLAT.findIndex((p) => p.path === path)
  if (idx < 0) return null
  // Boundary checks: no "previous" link before the first page, no "next"
  // after the last. The render below uses an empty <span /> as a layout
  // placeholder so the grid keeps the remaining link aligned to its side.
  const prev = idx > 0 ? DOCS_FLAT[idx - 1] : null
  const next = idx < DOCS_FLAT.length - 1 ? DOCS_FLAT[idx + 1] : null
  const href = (p) => `/docs${p ? '/' + p : ''}`
  return (
    <div className="docs-pager">
      {prev ? (
        <a className="docs-pager-link docs-pager-link--prev" href={href(prev.path)}>
          <span className="docs-pager-eyebrow">← Previous</span>
          <span className="docs-pager-title">{prev.title}</span>
        </a>
      ) : (
        <span />
      )}
      {next ? (
        <a className="docs-pager-link docs-pager-link--next" href={href(next.path)}>
          <span className="docs-pager-eyebrow">Next →</span>
          <span className="docs-pager-title">{next.title}</span>
        </a>
      ) : (
        <span />
      )}
    </div>
  )
}

function PageWrap({ eyebrow, title, lede, children, path }) {
  return (
    <article>
      {eyebrow && <p className="docs-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {lede && <p className="docs-lede">{lede}</p>}
      {children}
      <Pager path={path} />
    </article>
  )
}

/* ============================================================
   Introduction
   ============================================================ */

function Overview() {
  return (
    <PageWrap
      eyebrow="INTRODUCTION"
      title="Anthony Shephard's Portfolio — Docs"
      lede="A reference for everything inside the portfolio repo: how it's built, how it routes, the design tokens, every reusable component, and the patterns that hold the case studies together."
      path=""
    >
      <p>
        The portfolio is a single-page React app built with Vite. It uses HTML5 history-API
        routing for clean URLs (a build-time SPA fallback lets GitHub Pages serve it on any
        path) and ships as a static bundle. These docs are a sibling route at <code>/docs</code>;
        they are intentionally not linked from the main site and exist primarily so the GitHub
        README can point reviewers at structured documentation.
      </p>

      <h2>What's in here</h2>
      <ul>
        <li>
          <strong>Architecture</strong> — the project layout, the routing scheme, the
          build/deploy pipeline.
        </li>
        <li>
          <strong>Design system</strong> — every CSS custom property, every font, the symmetric
          content-column system.
        </li>
        <li>
          <strong>Patterns</strong> — history-API routing, SEO meta tags, GA analytics wiring,
          and the accessibility patterns that came out of the WCAG 2.1 AA self-audit.
        </li>
        <li>
          <strong>Data</strong> — the shape of <code>CASE_STUDIES</code>, which drives the home
          page, the navbar dropdown, and per-route SEO.
        </li>
        <li>
          <strong>Blog</strong> — the file-based blog: Markdown posts, the shared frontmatter
          parser, the Markdown renderer, and the build-time RSS feed.
        </li>
        <li>
          <strong>Components</strong> — every reusable React component in{' '}
          <code>src/components/</code>, with props, types, and a copy-pasteable example.
        </li>
      </ul>

      <h2>Tech stack</h2>
      <ul>
        <li>React 19 (no router library — history-API routing in ~60 lines)</li>
        <li>Vite (dev server, build, asset pipeline)</li>
        <li>Plain CSS with custom properties (no Tailwind, no CSS-in-JS)</li>
        <li>marked + Prism for the Markdown blog</li>
        <li>Google Analytics 4 via <code>gtag.js</code></li>
        <li>Deployed to GitHub Pages</li>
      </ul>

      <h2>How to read these docs</h2>
      <p>
        Each page stands on its own. The sidebar groups related topics. The pager at the
        bottom of every page walks linearly through the table of contents if you'd rather
        read end-to-end.
      </p>

      <h2>Project repository</h2>
      <p>
        Source: <a href="https://github.com/cosah/portfolio" target="_blank" rel="noopener noreferrer">github.com/cosah/portfolio</a>.
      </p>
    </PageWrap>
  )
}

function GettingStarted() {
  return (
    <PageWrap
      eyebrow="INTRODUCTION"
      title="Getting Started"
      lede="Clone, install, run. Three commands."
      path="getting-started"
    >
      <h2>Prerequisites</h2>
      <ul>
        <li><strong>Node.js 18+</strong> (uses native <code>fetch</code> and ESM)</li>
        <li><strong>npm</strong> (other package managers work too)</li>
      </ul>

      <h2>Local development</h2>
      <Code lang="bash" head="Terminal">
{`git clone https://github.com/cosah/portfolio.git
cd portfolio
npm install
npm run dev`}
      </Code>
      <p>
        Vite serves on <code>http://localhost:5173</code> by default. If the port is
        occupied it'll auto-increment (5174, 5175, …).
      </p>

      <h2>Available scripts</h2>
      <PropsTable rows={[
        { name: 'npm run dev', type: 'dev server', desc: 'Vite hot-reload dev server.' },
        { name: 'npm run build', type: 'production build', desc: 'Produces optimized static bundle in dist/, then writes the SPA fallback and RSS feed.' },
        { name: 'npm run preview', type: 'preview build', desc: 'Serves the production build locally for smoke-testing.' },
        { name: 'npm run lint', type: 'lint', desc: 'Runs ESLint over the project.' },
      ]} />

      <h2>First places to look</h2>
      <ul>
        <li><code>src/App.jsx</code> — route registry and meta-tag/analytics wiring.</li>
        <li><code>src/data/caseStudies.js</code> and <code>src/data/projects.js</code> — content for the home work grid.</li>
        <li><code>src/css/variables.css</code> — every color and font token.</li>
        <li><code>src/pages/Home.jsx</code> — the landing page.</li>
      </ul>

      <Note kind="good">
        <p>
          You can poke around any route by changing the URL hash, e.g.{' '}
          <code>/seed-library</code>, <code>/audit</code>, <code>/docs</code>.
        </p>
      </Note>
    </PageWrap>
  )
}

/* ============================================================
   Architecture
   ============================================================ */

function ProjectStructure() {
  return (
    <PageWrap
      eyebrow="ARCHITECTURE"
      title="Project Structure"
      lede="Where things live and why."
      path="project-structure"
    >
      <Code lang="text" head="Top-level tree">
{`portfolio/
├── public/                  # Static assets served verbatim from the root
│   ├── favicon.*            # Favicons
│   ├── share-home.jpg       # Default OG share image (home page screenshot)
│   ├── *-demo.mp4           # Video demos
│   └── ...
├── public/blog-assets/      # Blog images (uploaded by the dev-only editor)
├── src/
│   ├── assets/              # Images / SVGs imported by JS (hashed by Vite)
│   ├── components/          # Reusable React components (Navbar, Lightbox, …)
│   ├── pages/               # One file per route (Home, SeedLibrary, …)
│   ├── content/blog/        # Blog posts as Markdown (one file per slug)
│   ├── data/                # Static content: caseStudies, projects, docsNav, blog
│   ├── hooks/               # Custom React hooks
│   ├── css/                 # Global CSS modules (variables, layout, …)
│   ├── App.jsx              # Route registry, meta-tag + analytics wiring
│   └── main.jsx             # React mount point
├── vite-plugins/            # Dev-only blog-writer (editor save/upload)
├── scripts/                 # Postbuild: per-route HTML files + 404, blog RSS
├── index.html               # Single HTML entry; static fallback meta tags
├── vite.config.js
└── package.json`}
      </Code>

      <h2>Components vs pages</h2>
      <p>
        <code>src/components/</code> holds reusable building blocks. A component is
        reusable if it appears in more than one place, or if its purpose is generic enough
        that it could.
      </p>
      <p>
        <code>src/pages/</code> holds top-level route components, one per route registered
        in <code>App.jsx</code>. Each case study is a page; each internal tool (Audit, Todo,
        Docs) is a page.
      </p>

      <h2>Assets: public/ vs src/assets/</h2>
      <PropsTable rows={[
        { name: 'public/', type: 'static', desc: 'Served verbatim at /. URL is stable. Use for files referenced by URL string (videos, OG image, favicons).' },
        { name: 'src/assets/', type: 'imported', desc: 'Resolved by Vite at build time. Filenames get hashed for caching. Use for everything imported by JS (images, SVGs).' },
      ]} />

      <Note>
        <p>
          Rule of thumb: if you write the path as a string (e.g.{' '}
          <code>{`<video src="/foo.mp4">`}</code>), it lives in <code>public/</code>. If you
          write <code>import foo from './foo.png'</code>, it lives in{' '}
          <code>src/assets/</code>.
        </p>
      </Note>

      <h2>CSS organization</h2>
      <PropsTable rows={[
        { name: 'variables.css', type: 'tokens', desc: 'Custom properties (colors, fonts, spacing). The single source of truth for the palette.' },
        { name: 'global.css', type: 'reset', desc: 'Document-level styles, resets, link defaults, scrollbar.' },
        { name: 'layout.css', type: 'layout', desc: 'Symmetric content-column system, case-study-page wrapper, rails.' },
        { name: 'components.css', type: 'components', desc: 'Styles for everything in src/components/. The biggest file.' },
        { name: 'index.css', type: 'home', desc: 'Home page only.' },
        { name: 'about.css, resume.css', type: 'page-specific', desc: 'About and Resume pages.' },
        { name: 'blog.css', type: 'blog', desc: 'Blog index, post, and dev-only editor.' },
        { name: 'audit.css', type: 'internal', desc: 'Accessibility Audit + Todo pages (they share table styles).' },
        { name: 'docs.css', type: 'docs', desc: 'This documentation site.' },
      ]} />
    </PageWrap>
  )
}

function Routing() {
  return (
    <PageWrap
      eyebrow="ARCHITECTURE"
      title="Routing"
      lede="HTML5 history-API routing in ~60 lines. No router library."
      path="routing"
    >
      <h2>How it works</h2>
      <p>
        Routes are stored in the URL pathname (<code>/route-id</code>) and managed with{' '}
        <code>window.history.pushState</code> and the <code>popstate</code> event. No hash
        fragments, no router library — clean URLs that are good for SEO, sharing, and AI
        crawlers.
      </p>
      <p>
        Direct hits to a sub-path (e.g. someone pasting{' '}
        <code>https://anthonyships.com/seed-library</code> into a fresh tab) work because
        the build writes one HTML file per route (<code>seed-library.html</code>), each a
        copy of <code>index.html</code> with that route's meta tags. The SPA loads and
        routes from <code>window.location.pathname</code>. Unknown paths fall back to{' '}
        <code>404.html</code>, another copy.
      </p>

      <Code lang="jsx" head="App.jsx (excerpt)">
{`const ROUTES = {
  '': Home,
  'the-diag': TheDiag,
  'mintify': Mintify,
  // …
  'docs': Docs,
}

function getRoute() {
  return window.location.pathname
    .replace(/^\\/+/, '')
    .replace(/\\/+$/, '')
}

function App() {
  const [route, setRoute] = useState(getRoute)

  useEffect(() => {
    const onPop = () => {
      setRoute(getRoute())
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const Page = ROUTES[route] ?? ROUTES[route.split('/')[0]] ?? Home
  return <Page />
}`}
      </Code>

      <h2>SPA click interception</h2>
      <p>
        Plain left-clicks on internal anchors use{' '}
        <code>history.pushState</code> instead of a full page reload. Middle-click,
        Cmd/Ctrl-click, Shift-click, right-click, <code>target="_blank"</code>, and{' '}
        <code>download</code> attributes all bypass the interceptor, so every link still
        supports "open in new tab" natively.
      </p>

      <Code lang="jsx" head="App.jsx (excerpt)">
{`useEffect(() => {
  const onClick = (e) => {
    if (e.button !== 0) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = e.target.closest('a')
    if (!a) return
    if (a.target && a.target !== '_self') return
    if (a.hasAttribute('download')) return
    const href = a.getAttribute('href')
    if (!href || /^([a-z]+:|\\/\\/|#)/i.test(href)) return
    if (a.origin !== window.location.origin) return

    e.preventDefault()
    const target = a.pathname + a.search + a.hash
    window.history.pushState(null, '', target)
    showRoute(getRoute()) // sets the route and places the scroll
  }
  document.addEventListener('click', onClick)
  return () => document.removeEventListener('click', onClick)
}, [])`}
      </Code>

      <h2>Card image to case study image</h2>
      <p>
        A home page card and its case study open with the same image. Going from one to
        the other (a card's link, the site name in the header, or back and forward),{' '}
        <code>showRoute</code> in <code>App.jsx</code> gives both images the same{' '}
        <code>view-transition-name</code> and swaps the page inside{' '}
        <code>document.startViewTransition</code>, so the browser moves and reshapes the
        image while the rest of the page cross-fades. The timing is at the end of{' '}
        <code>src/css/layout.css</code>.
      </p>
      <ul>
        <li>The swap is instant, as before, in browsers without view transitions, when the visitor asks for reduced motion, and between pages that share no image.</li>
        <li>An image that is scrolled out of view doesn't take part: it would fly in from nowhere.</li>
        <li>The home page reopens where it was left when a link takes you back to it from a case study, so the image lands on the card you opened.</li>
        <li>The name is on the images only for the length of the navigation, and on one element at a time.</li>
        <li>What a large card lays over its image (label, title, buttons) gets a second name, <code>card-content</code>, so it stays above the travelling image instead of popping back on top when the image lands.</li>
      </ul>

      <h2>About, Blog and Resume slide down</h2>
      <p>
        These three pages arrive like a sheet pulled down from the top of the screen,
        header included, over the page you were on (0.8s), and slide back up when you
        leave them for the home page or with back. <code>sheetSlide</code> in{' '}
        <code>App.jsx</code> decides the direction and puts <code>sheet-down</code> or{' '}
        <code>sheet-up</code> on <code>&lt;html&gt;</code> for the length of the move; the
        motion is at the end of <code>src/css/layout.css</code>. Moving between Blog and
        one of its posts is a plain swap. A press while a page moves (this slide or a case
        study's image) ends the move and goes to whatever is under the pointer, and
        reduced motion gets the plain swap.
      </p>

      <h2>Scroll position</h2>
      <p>
        A link opens a page at the top. Back and forward return to where that history
        entry was left: <code>App.jsx</code> numbers the entries
        (<code>history.state.idx</code>, which is also how it tells back from forward)
        and keeps each one's scroll position. The home page also reopens where it was
        left when a link takes you to it from a case study or from About, Blog or
        Resume. The browser's own scroll restoring is turned off. Code that calls{' '}
        <code>replaceState</code> must pass <code>history.state</code> along, or the
        entry loses its number.
      </p>

      <h2>Registering a route</h2>
      <ol>
        <li>Create a page component in <code>src/pages/</code>.</li>
        <li>Add an entry to <code>ROUTES</code> in <code>App.jsx</code>.</li>
        <li>Add a title to <code>STATIC_TITLES</code> and a description to <code>PAGE_DESCRIPTIONS</code> in <code>src/data/routeMeta.js</code>.</li>
        <li>If the page should be hidden from search engines, add the route id to <code>INTERNAL_ROUTES</code>.</li>
      </ol>

      <h2>Sub-routes</h2>
      <p>
        Routes can include a slash (e.g. <code>docs/components/lightbox</code>). The lookup
        falls back to the first segment, so <code>docs/anything</code> always lands on the
        Docs component. The component then does its own sub-routing by reading the rest of
        the pathname.
      </p>

      <h2>Legacy hash links</h2>
      <p>
        Older bookmarks or shared links may still use the hash form{' '}
        (<code>/#/seed-library</code>). On initial mount, App.jsx detects any URL whose hash
        starts with <code>#/</code> and rewrites it to the clean path via{' '}
        <code>history.replaceState</code>, so old links resolve to the right page without a
        broken state.
      </p>

      <h2>Navigation</h2>
      <p>
        Anywhere in the app, an anchor with <code>href="/route-id"</code> just works — the
        global click handler converts it to a pushState. Programmatic navigation is{' '}
        <code>window.history.pushState(null, '', '/route-id')</code> followed by{' '}
        <code>showRoute(getRoute())</code>.
      </p>
    </PageWrap>
  )
}

function BuildDeploy() {
  return (
    <PageWrap
      eyebrow="ARCHITECTURE"
      title="Build & Deploy"
      lede="Static bundle. GitHub Pages. No server."
      path="build-deploy"
    >
      <h2>Production build</h2>
      <Code lang="bash" head="Terminal">
{`npm run build`}
      </Code>
      <p>
        Vite produces a static bundle in <code>dist/</code>: a single HTML entry plus
        hashed JS/CSS/asset chunks. Heroes are preloaded and lazy assets are
        code-split per route.
      </p>

      <h2>Preview locally</h2>
      <Code lang="bash" head="Terminal">
{`npm run preview`}
      </Code>
      <p>
        Serves <code>dist/</code> on a local port. Useful for sanity-checking the
        production output before pushing.
      </p>

      <h2>Deploy to GitHub Pages</h2>
      <p>
        The site is deployed via GitHub Actions on every push to <code>main</code>. The
        workflow file lives at <code>.github/workflows/deploy.yml</code>.
      </p>

      <h2>A file for every route</h2>
      <p>
        Routing uses the HTML5 history API, so paths like{' '}
        <code>/seed-library</code> need to resolve to the SPA even on a cold direct hit.
        GitHub Pages only returns <code>200</code> for files that exist, so a postbuild
        step writes one for every route:
      </p>
      <Code lang="json" head="package.json">
{`"scripts": {
  "build": "vite build && node scripts/spa-fallback.mjs && node scripts/blog-rss.mjs"
}`}
      </Code>
      <p>
        <code>scripts/spa-fallback.mjs</code> loads <code>src/data/routeMeta.js</code>{' '}
        (the same module <code>App.jsx</code> uses) and, for each route, writes{' '}
        <code>dist/&lt;route&gt;.html</code>: a copy of <code>index.html</code> with that
        route's title, description, share image, and robots tag in <code>&lt;head&gt;</code>.
        GitHub Pages serves <code>/seed-library</code> from <code>seed-library.html</code>{' '}
        with a <code>200</code>, and link previews that don't run JavaScript (LinkedIn,
        Slack, iMessage) read the right card. Share images come from the build manifest,
        which the script deletes afterwards.
      </p>
      <p>
        The script also writes <code>dist/404.html</code> as a plain copy, so an unknown
        path still renders the SPA (with a <code>404</code> status) and falls back to the
        home page. A new case study, docs page, or published blog post gets its file
        automatically. A new static route needs its title in <code>STATIC_TITLES</code>.
      </p>

      <h2>RSS feed</h2>
      <p>
        A second postbuild step, <code>scripts/blog-rss.mjs</code>, reads the Markdown
        posts through the same shared frontmatter parser the app uses and writes{' '}
        <code>dist/blog/feed.xml</code> (drafts excluded). See{' '}
        <a href="/docs/blog">Blog System</a> for the full pipeline.
      </p>

      <h2>Base path</h2>
      <p>
        <code>vite.config.js</code> sets <code>base: '/'</code>. If you deploy under a
        sub-path (e.g. <code>username.github.io/portfolio/</code>), change it to{' '}
        <code>base: '/portfolio/'</code> and make sure all anchors stay relative.
      </p>
    </PageWrap>
  )
}

/* ============================================================
   Design system
   ============================================================ */

function Swatch({ name, val, desc }) {
  return (
    <div className="docs-swatch" key={name}>
      <span className="docs-swatch-chip" style={{ background: `var(${name})` }} />
      <span className="docs-swatch-meta">
        <span className="docs-swatch-name">{name}</span>
        <span className="docs-swatch-val">{val} — {desc}</span>
      </span>
    </div>
  )
}

function ColorsDoc() {
  return (
    <PageWrap
      eyebrow="DESIGN SYSTEM"
      title="Color & Tokens"
      lede="One palette. Defined as CSS custom properties on :root. Reference by name everywhere."
      path="design/colors"
    >
      <p>
        All colors are declared in <code>src/css/variables.css</code> under{' '}
        <code>:root</code>. Components reference them as <code>var(--token)</code> — no
        hex codes scattered through component styles. Each swatch below is rendered from
        the live token, so what you see is what's deployed.
      </p>
      <p>
        There are two themes. The site starts in the device's light or dark setting, and
        the sun / moon button in the header switches it (<code>src/hooks/useTheme.js</code>; a choice that differs from the
        device is remembered in the browser). The colors fade over 0.8s, and a second
        press part-way turns the fade around: every token the themes change is registered
        with <code>@property</code> at the end of <code>variables.css</code> and
        transitions on <code>:root</code>. A new token that differs between the themes
        needs a line there. A drawing or figure must not bake in one theme's colors: inline
        SVGs use the tokens (see <code>src/assets/seed-method-matrix.svg</code>), and text
        on a tint of its own color uses <code>--warn-on-tint</code> or{' '}
        <code>--good-on-tint</code>, which darken a step on the light page. The hex
        values and contrast ratios listed on this page are the dark theme's. The light
        theme redefines the same tokens under{' '}
        <code>:root[data-theme="light"]</code> in the same file: a warm paper
        background (<code>#E8E4DA</code>, never white), near-black ink, and a dark ochre
        for gold text. Gold as a button fill uses{' '}
        <code>--fill-good</code> with <code>--on-fill</code> text and is the same in both
        themes. Marks with no text on them (the progress bar, the contents marker, the
        active carousel dot) use <code>--good</code>, so they darken with the accent on
        the light page. Tints are written <code>rgba(var(--good-rgb), 0.12)</code> so they
        follow the theme too.
      </p>

      <h2>Surfaces</h2>
      <p>
        Four background tones for vertical depth. The lighter the surface, the
        further "forward" it sits in the visual hierarchy.
      </p>
      <div className="docs-swatches">
        <Swatch name="--bg"        val="#0E0F11" desc="Base background — almost-black. The body / page color." />
        <Swatch name="--surface"   val="#16181B" desc="Card / panel background. One step up from --bg." />
        <Swatch name="--surface-2" val="#1D1F23" desc="Hover state, striped row." />
        <Swatch name="--surface-3" val="#25282D" desc="Pressed / active state." />
      </div>
      <p className="docs-section-label">In context</p>
      <div className="docs-surface-stack" aria-hidden="true">
        <div className="docs-stack-row docs-stack-row--bg">
          <span>--bg</span>
          <div className="docs-stack-card docs-stack-card--surface">
            <span>--surface</span>
            <div className="docs-stack-card docs-stack-card--surface-2">
              <span>--surface-2</span>
              <div className="docs-stack-card docs-stack-card--surface-3">
                <span>--surface-3</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <h2>Rules (borders)</h2>
      <p>Two border weights — the second is for emphasis.</p>
      <div className="docs-swatches">
        <Swatch name="--rule"        val="#2A2D32" desc="Default border / divider." />
        <Swatch name="--rule-strong" val="#3B3F46" desc="Emphasized border (focus rings, active states)." />
      </div>
      <p className="docs-section-label">In context</p>
      <div className="docs-rule-demo">
        <div className="docs-rule-sample" style={{ borderColor: 'var(--rule)' }}>
          --rule
        </div>
        <div className="docs-rule-sample" style={{ borderColor: 'var(--rule-strong)' }}>
          --rule-strong
        </div>
      </div>

      <h2>Ink (text)</h2>
      <p>
        Three text shades on the warm-grey ramp. All three meet WCAG AA against{' '}
        <code>--bg</code>; the top two clear AAA.
      </p>
      <div className="docs-swatches">
        <Swatch name="--ink"      val="#F2EFE8" desc="Primary text. Contrast ≥ 13:1 (AAA)." />
        <Swatch name="--ink-mid"  val="#A4A29A" desc="Secondary text. Contrast ~7.4:1 (AAA)." />
        <Swatch name="--ink-soft" val="#8A8A87" desc="Tertiary / metadata. Contrast ~5.8:1 (AA)." />
      </div>
      <p className="docs-section-label">In context</p>
      <div className="docs-ink-demo">
        <p style={{ color: 'var(--ink)', fontSize: 18, marginBottom: 8 }}>
          Primary text — used for headings and main body copy.
        </p>
        <p style={{ color: 'var(--ink-mid)', fontSize: 14, marginBottom: 8 }}>
          Secondary text — supporting prose, descriptions, table cells.
        </p>
        <p style={{ color: 'var(--ink-soft)', fontSize: 12, fontFamily: 'var(--mono)', letterSpacing: '0.04em', margin: 0 }}>
          TERTIARY · METADATA · ROUTE LABELS · DATES
        </p>
      </div>
      <p>
        <code>--ink-dim</code> was retired during the accessibility audit; all consumers
        moved to <code>--ink-soft</code>.
      </p>

      <h2>Accents</h2>
      <p>
        Three semantic accents with paired dim variants for muted use (e.g. backgrounds
        of badges where the bright color is the foreground).
      </p>
      <div className="docs-swatches">
        <Swatch name="--good"     val="#E8C547" desc="Positive / award / link-current. Yellow." />
        <Swatch name="--good-dim" val="#9B8224" desc="Muted yellow — backgrounds, hover tints." />
        <Swatch name="--warn"     val="#FF7C3A" desc="Warning / critical / before-state. Orange." />
        <Swatch name="--warn-dim" val="#8F4A22" desc="Muted orange." />
        <Swatch name="--info"     val="#6BB3FF" desc="Info / link / after-state. Blue." />
      </div>
      <p className="docs-section-label">In context</p>
      <div className="docs-accent-demo">
        <span className="docs-accent-chip" style={{ background: 'rgba(232, 197, 71, 0.12)', color: 'var(--good)', borderColor: 'rgba(232, 197, 71, 0.4)' }}>good</span>
        <span className="docs-accent-chip" style={{ background: 'rgba(255, 124, 58, 0.12)', color: 'var(--warn)', borderColor: 'rgba(255, 124, 58, 0.4)' }}>warn</span>
        <span className="docs-accent-chip" style={{ background: 'rgba(107, 179, 255, 0.14)', color: 'var(--info)', borderColor: 'rgba(107, 179, 255, 0.4)' }}>info</span>
        <span className="docs-accent-num" style={{ color: 'var(--good)' }}>42</span>
        <span className="docs-accent-num" style={{ color: 'var(--warn)' }}>4.3%</span>
        <span className="docs-accent-num" style={{ color: 'var(--info)' }}>355</span>
      </div>

      <h2>Contrast cheatsheet</h2>
      <PropsTable rows={[
        { name: '--ink',      type: 'on --bg', default: '~13.2:1', desc: 'AAA — body, headings.' },
        { name: '--ink-mid',  type: 'on --bg', default: '~7.4:1',  desc: 'AAA — secondary text.' },
        { name: '--ink-soft', type: 'on --bg', default: '~5.8:1',  desc: 'AA — metadata, tertiary.' },
        { name: '--good',     type: 'on --bg', default: '~8.9:1',  desc: 'AAA — accent text.' },
        { name: '--warn',     type: 'on --bg', default: '~5.5:1',  desc: 'AA — accent text.' },
        { name: '--info',     type: 'on --bg', default: '~9.4:1',  desc: 'AAA — accent text / links.' },
      ]} />

      <h2>Usage</h2>
      <Code lang="css" head="Always reference by token name">
{`/* Good */
.thing {
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--rule);
}

/* Bad — never hardcode the hex */
.thing {
  background: #16181B;
  color: #F2EFE8;
  border: 1px solid #2A2D32;
}`}
      </Code>
    </PageWrap>
  )
}

function TypographyDoc() {
  return (
    <PageWrap
      eyebrow="DESIGN SYSTEM"
      title="Typography"
      lede="Three families. Each with one job. Declared once in variables.css, referenced everywhere as var(--serif) / var(--sans) / var(--mono)."
      path="design/typography"
    >
      <h2>Tokens</h2>
      <PropsTable rows={[
        { name: '--serif', type: 'Libron',         default: 'headings', desc: 'Editorial / case-study titles and big numbers.' },
        { name: '--sans',  type: 'Inter',          default: 'body',     desc: 'Body copy, UI labels, controls.' },
        { name: '--mono',  type: 'JetBrains Mono', default: 'metadata', desc: 'Eyebrows, captions, code, tags, technical detail.' },
      ]} />

      <h2>Families</h2>

      <div className="docs-font-card" style={{ fontFamily: 'var(--serif)' }}>
        <div className="docs-font-head">
          <span className="docs-font-name">Libron</span>
          <span className="docs-font-token">var(--serif)</span>
        </div>
        <p className="docs-font-aabb">Aa Bb Cc 12 34</p>
        <p className="docs-font-pangram">The quick brown fox jumps over the lazy dog.</p>
        <p className="docs-font-meta">
          Reading serif with reduced serifs, by Nico Verbruggen (OFL). Static weights 400 / 700,
          each with an italic; other requested weights snap to the nearest. Used for case-study
          titles, section headings, and big numbers in <code>Callout</code> / <code>StatRow</code>.
        </p>
      </div>

      <div className="docs-font-card" style={{ fontFamily: 'var(--sans)' }}>
        <div className="docs-font-head">
          <span className="docs-font-name">Inter</span>
          <span className="docs-font-token">var(--sans)</span>
        </div>
        <p className="docs-font-aabb">Aa Bb Cc 12 34</p>
        <p className="docs-font-pangram">The quick brown fox jumps over the lazy dog.</p>
        <p className="docs-font-meta">
          Weights 300 / 400 / 500 / 600 / 700. Used for body copy, navbar, buttons, page
          descriptions, and most UI controls.
        </p>
      </div>

      <div className="docs-font-card" style={{ fontFamily: 'var(--mono)' }}>
        <div className="docs-font-head">
          <span className="docs-font-name">JetBrains Mono</span>
          <span className="docs-font-token">var(--mono)</span>
        </div>
        <p className="docs-font-aabb">Aa Bb Cc 12 34</p>
        <p className="docs-font-pangram">The quick brown fox jumps over the lazy dog.</p>
        <p className="docs-font-meta">
          Weights 400 / 500 / 600. Used for section labels ("SEC. 04"), tags, captions,
          audit tables, dates, code snippets.
        </p>
      </div>

      <h2>Hierarchy in context</h2>
      <p>
        Real samples rendered with the same CSS the rest of the site uses, so this scales
        when you bump a token.
      </p>
      <div className="docs-type-scale">
        <div className="docs-type-row">
          <span className="docs-type-label">PAGE H1 · serif 400 · clamp(32–48px)</span>
          <h1 className="docs-type-h1">University of Michigan Seed Library</h1>
        </div>
        <div className="docs-type-row">
          <span className="docs-type-label">SECTION H2 · serif 400 · 28px</span>
          <h2 className="docs-type-h2">A connected system across physical and digital touchpoints.</h2>
        </div>
        <div className="docs-type-row">
          <span className="docs-type-label">SUB H3 · sans 600 · 18px</span>
          <h3 className="docs-type-h3">Round 1: paper prototype, n=6</h3>
        </div>
        <div className="docs-type-row">
          <span className="docs-type-label">EYEBROW · mono 600 · 11px · 0.06em</span>
          <p className="docs-type-eyebrow">SEC. 04 · PERSONAS</p>
        </div>
        <div className="docs-type-row">
          <span className="docs-type-label">BODY · sans 400 · 16px</span>
          <p className="docs-type-body">
            Every participant succeeded at obtaining a capsule and failed at the next
            step: knowing what was inside. Without identification, every downstream
            interaction was effectively unreachable.
          </p>
        </div>
        <div className="docs-type-row">
          <span className="docs-type-label">CAPTION · mono 400 · 12px</span>
          <p className="docs-type-caption">FIG. 4.1 · Affinity boards (15 themes, 47 codes)</p>
        </div>
        <div className="docs-type-row">
          <span className="docs-type-label">CODE · mono 400 · 13px</span>
          <p>
            <code>var(--serif)</code>, <code>var(--sans)</code>, <code>var(--mono)</code>
          </p>
        </div>
        <div className="docs-type-row">
          <span className="docs-type-label">STAT · serif 500 · 28–48px</span>
          <p className="docs-type-stat">4.3%</p>
        </div>
      </div>

      <h2>Sizes</h2>
      <p>
        There is no global type scale. Sizes are declared per context, usually with{' '}
        <code>clamp(min, vw, max)</code> so headings scale fluidly with viewport width.
        Common patterns:
      </p>
      <Code lang="css" head="Common size patterns">
{`/* Case-study title — fluid */
.case-title {
  font-size: clamp(32px, 4vw, 48px);
}

/* Body */
.body-text { font-size: 16px; line-height: 1.65; }

/* Eyebrow / mono caption */
.eyebrow {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}`}
      </Code>

      <h2>Loading</h2>
      <p>
        Libron is self-hosted: four WOFF2 files live in{' '}
        <code>src/assets/fonts/libron/</code> (with its OFL license) and are declared with{' '}
        <code>@font-face</code> at the top of <code>src/css/global.css</code>. Inter and
        JetBrains Mono are imported from Google Fonts CSS2. Everything uses <code>display=swap</code>.
      </p>
      <Code lang="css" head="src/css/global.css">
{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');

@font-face {
  font-family: 'Libron';
  src: url('../assets/fonts/libron/Libron-Regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
/* + Italic (400 italic), Bold (700), BoldItalic (700 italic) */`}
      </Code>
    </PageWrap>
  )
}

function SpacingRow({ px, note }) {
  return (
    <div className="docs-spacing-row">
      <span className="docs-spacing-label">{px}px</span>
      <span className="docs-spacing-bar" style={{ width: px }} aria-hidden="true" />
      <span className="docs-spacing-note">{note}</span>
    </div>
  )
}

function LayoutDoc() {
  return (
    <PageWrap
      eyebrow="DESIGN SYSTEM"
      title="Layout & Spacing"
      lede="Symmetric content column. Sticky left rail. Editorial reading width. Spacing by feel, not by strict 4/8 grid."
      path="design/layout"
    >
      <h2>Layout tokens</h2>
      <PropsTable rows={[
        { name: '--max-width', type: 'px', default: '1464px', desc: 'Outermost page max-width. Wingspan + page padding.' },
        { name: '--content-w', type: 'px', default: '840px',  desc: 'Reading column for case-study prose.' },
        { name: '--rail-w',    type: 'px', default: '240px',  desc: 'Left rail (TOC) width. Mirrored on the right for symmetry.' },
        { name: '--rail-gap',  type: 'px', default: '40px',   desc: 'Gap between rail and content column.' },
      ]} />

      <h2>The symmetric content column</h2>
      <p>
        Every case study uses a 3-column grid: TOC rail on the left, prose in the middle,
        breathing room on the right. The right column intentionally mirrors the left's
        width so the prose stays optically centered, even though only the left has
        visible content.
      </p>

      <div className="docs-layout-diagram" aria-hidden="true">
        <div className="docs-layout-ruler">
          <span>0</span>
          <span>—</span>
          <span>1464px ←  --max-width  →</span>
          <span>—</span>
          <span>end</span>
        </div>
        <div className="docs-layout-row">
          <div className="docs-layout-cell docs-layout-cell--rail">
            <span className="docs-layout-token">--rail-w</span>
            <span className="docs-layout-px">240px</span>
            <span className="docs-layout-role">TOC rail</span>
          </div>
          <div className="docs-layout-cell docs-layout-cell--gap">
            <span className="docs-layout-token">--rail-gap</span>
            <span className="docs-layout-px">40</span>
          </div>
          <div className="docs-layout-cell docs-layout-cell--content">
            <span className="docs-layout-token">--content-w</span>
            <span className="docs-layout-px">840px</span>
            <span className="docs-layout-role">prose</span>
          </div>
          <div className="docs-layout-cell docs-layout-cell--gap">
            <span className="docs-layout-token">--rail-gap</span>
            <span className="docs-layout-px">40</span>
          </div>
          <div className="docs-layout-cell docs-layout-cell--rail">
            <span className="docs-layout-token">--rail-w</span>
            <span className="docs-layout-px">240px</span>
            <span className="docs-layout-role">(empty — for symmetry)</span>
          </div>
        </div>
      </div>

      <Code lang="css" head="Approximate layout (simplified)">
{`.case-study-layout {
  display: grid;
  grid-template-columns:
    var(--rail-w)
    var(--rail-gap)
    minmax(0, var(--content-w))
    var(--rail-gap)
    var(--rail-w);
  max-width: var(--max-width);
  margin: 0 auto;
  padding: 0 32px;
}`}
      </Code>

      <h2>Open Layout Demo →</h2>
      <p>
        The internal <code>/layout-demo</code> route renders the full grid with
        measurement overlays — every rail, gap, and column width drawn to scale. Useful
        for sanity-checking when tuning any of the tokens above.
      </p>
      <p>
        <a className="docs-cta" href="/layout-demo">
          Open <code>/layout-demo</code> →
        </a>
      </p>

      <h2>Spacing scale</h2>
      <p>
        There is no enforced 4/8px grid. The site uses a small set of common values for
        margins, gaps, and padding. Bars below are drawn at actual pixel width.
      </p>
      <div className="docs-spacing-scale">
        <SpacingRow px={4}  note="Tight — chip gaps, icon padding." />
        <SpacingRow px={8}  note="Tight — inline gaps, small button padding." />
        <SpacingRow px={12} note="Compact — meta rows, dense table cells." />
        <SpacingRow px={16} note="Default — most paragraph margins, card padding." />
        <SpacingRow px={20} note="Comfortable — slightly looser body rhythm." />
        <SpacingRow px={24} note="Card padding, between-figure spacing." />
        <SpacingRow px={32} note="Page-level padding, hero spacing." />
        <SpacingRow px={48} note="Between case-study sections." />
        <SpacingRow px={64} note="Major separators (e.g. above CaseStudyFooter)." />
      </div>

      <h2>Responsive behavior</h2>
      <p>
        The case-study layout collapses below the wingspan width. The TOC rail goes
        sticky on desktop and disappears on narrow viewports; the right "ghost" rail
        collapses first so prose can expand. Specific breakpoints are tuned per
        component — the docs site for example switches its sidebar at 880px, the audit
        table at 1100px.
      </p>

      <h2>Page padding</h2>
      <p>
        Page-level horizontal padding is <code>32px</code> on desktop, scaling down to{' '}
        <code>16–24px</code> on mobile via the existing breakpoint blocks in{' '}
        <code>src/css/layout.css</code>.
      </p>

      <h2>Home work grid</h2>
      <p>
        The home page lists work in two grids. The featured case studies are large cards
        in a two-column grid that spans the full page width, so its left edge lines up
        with the hero; it drops to one column at 880px. Everything else sits under
        "More work" as small cards, as many to a row as fit at 230px or wider. Styles live
        in <code>src/css/index.css</code> under <code>.work-*</code> (large cards) and{' '}
        <code>.more-*</code> (small cards). The numbers below are the large grid's.
      </p>
      <PropsTable rows={[
        { name: 'column-gap', type: 'desktop', default: '48px', desc: 'Space between the two columns.' },
        { name: 'row-gap', type: 'desktop', default: '64px', desc: 'Space between rows. Larger than the column gap so each card reads as its own piece.' },
        { name: 'row-gap', type: '≤ 880px', default: '40px', desc: 'Single-column spacing on phones and narrow windows.' },
        { name: 'thumbnail', type: 'aspect', default: '16 / 10', desc: 'Fixed frame so screenshots of different sizes line up. Cropped from the top, except e-ink panels (shown whole) and type-only tiles.' },
      ]} />
      <h3>Large cards</h3>
      <ul>
        <li>
          <strong>With a mouse</strong> (<code>hover: hover</code> and{' '}
          <code>pointer: fine</code>): the card is its image. At rest the image shows with
          the topic and date in a pill at the top, and the title and buttons on a dark band
          at the bottom. On hover (0.15s after the mouse arrives; it closes 0.8s after the mouse
          leaves, timed in <code>FeaturedCard</code>) or keyboard focus, a frosted layer covers the
          image, the title rises, and the description and tags fade in under it. The
          description is always laid out and its height is measured
          (<code>--reveal-h</code>), so the card never changes size.
        </li>
        <li>
          <strong>On touch screens</strong> there is no hover, so the same content is
          stacked: image, then topic, title, description, tags and buttons.
        </li>
        <li>
          <strong>Thumbnails aren't links.</strong> Cards point to different kinds of places
          (a case study, a live app, a preview), so every action is a labeled button and the
          image is decorative. The first "open" action (live app, site, prototype, or preview) is the filled gold primary button. Everything else, including "Case study", is an outline.
        </li>
      </ul>
      <h3>Small cards</h3>
      <ul>
        <li>
          Image, date, title, then the links, then the description. The links are
          underlined text; on hover or keyboard focus the underline gives way to a hairline
          box that hugs the text, fainter on its top and left.
        </li>
        <li>
          A small card's title is the short name. When the browser tab and link previews
          need the full one, the entry in <code>src/data/caseStudies.js</code> sets{' '}
          <code>pageTitle</code> as well (the WCAG Audit does).
        </li>
      </ul>
    </PageWrap>
  )
}

/* ============================================================
   Patterns
   ============================================================ */

function SeoMeta() {
  return (
    <PageWrap
      eyebrow="PATTERNS"
      title="SEO & Meta Tags"
      lede="Per-route document.title, description, Open Graph, Twitter Cards, robots."
      path="patterns/seo-meta"
    >
      <h2>How it works</h2>
      <p>
        Two layers:
      </p>
      <ol>
        <li>
          <strong>Static fallback</strong> in <code>index.html</code> — covers crawlers that
          don't execute JavaScript (Facebook, LinkedIn, iMessage, most Slack previews).
        </li>
        <li>
          <strong>Per-route updates</strong> in <code>App.jsx</code> — a useEffect that
          mutates <code>document.head</code> whenever the route changes. Covers Googlebot
          and other JS-aware crawlers, plus browser tab titles.
        </li>
      </ol>

      <h2>What gets set per route</h2>
      <ul>
        <li><code>document.title</code> → <em>"Page Title · Anthony Shephard's Portfolio"</em></li>
        <li><code>{`<meta name="description">`}</code></li>
        <li><code>og:title</code>, <code>og:description</code>, <code>og:image</code>, <code>og:url</code></li>
        <li><code>twitter:title</code>, <code>twitter:description</code>, <code>twitter:image</code></li>
        <li><code>{`<meta name="robots">`}</code> → <code>noindex,nofollow</code> for internal routes, else <code>index,follow</code></li>
      </ul>

      <h2>Per-route data</h2>
      <p>
        Case studies inherit their <code>subtitle</code> as the description and their{' '}
        <code>heroImage</code> as the OG image. Non-case-study routes (Resume, About,
        Audit, Todo, Layout Demo) have bespoke descriptions in <code>PAGE_DESCRIPTIONS</code>.
        All of it lives in <code>src/data/routeMeta.js</code>, which also feeds the
        per-route HTML files written at build time.
      </p>

      <h2>Default share image</h2>
      <p>
        Any route without its own image uses <code>public/share-home.jpg</code>, a 1200 × 628
        screenshot of the home page (<code>DEFAULT_SHARE_IMAGE</code> in <code>App.jsx</code>).{' '}
        <code>index.html</code> points at the same file with an absolute URL plus{' '}
        <code>og:image:width</code>, <code>og:image:height</code>, and <code>og:image:alt</code>,
        since LinkedIn and most other crawlers only read the static tags. When the home page
        changes enough to matter, retake the screenshot under a new filename so platforms
        that cache previews fetch it fresh, then re-scrape with LinkedIn's Post Inspector.
      </p>

      <Note kind="warn">
        <p>
          The dynamic updates help JS-aware crawlers. For social previews, the fallback in{' '}
          <code>index.html</code> is what most platforms see. To preview per-route OG cards
          correctly, you'd need SSR or a build-time prerender step — not currently set up.
        </p>
      </Note>
    </PageWrap>
  )
}

function AnalyticsDoc() {
  return (
    <PageWrap
      eyebrow="PATTERNS"
      title="Analytics"
      lede="Google Analytics 4 via gtag.js. Manual page_view per route change."
      path="patterns/analytics"
    >
      <h2>Setup</h2>
      <p>
        The <code>gtag.js</code> script loads asynchronously from{' '}
        <code>index.html</code>. The config sets{' '}
        <code>send_page_view: false</code> so GA doesn't auto-fire on initial load.
      </p>

      <Code lang="html" head="index.html">
{`<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){ dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', 'G-XXXX', { send_page_view: false });
</script>`}
      </Code>

      <h2>Per-route page_view</h2>
      <p>
        The same useEffect that updates the meta tags also fires a manual{' '}
        <code>page_view</code>:
      </p>

      <Code lang="jsx" head="App.jsx (excerpt)">
{`if (typeof window.gtag === 'function') {
  window.gtag('event', 'page_view', {
    page_title: title,
    page_path: \`/\${route}\`,
    page_location: window.location.href,
  })
}`}
      </Code>

      <p>
        Reports show clean logical paths (<code>/seed-library</code>,{' '}
        <code>/audit</code>) rather than the literal hash URL.
      </p>

      <Note kind="warn">
        <p>
          React's <code>{`<StrictMode>`}</code> double-mounts effects in development, which
          doubles the dev <code>page_view</code> count. Production builds are unaffected.
        </p>
      </Note>
    </PageWrap>
  )
}

function AccessibilityDoc() {
  return (
    <PageWrap
      eyebrow="PATTERNS"
      title="Accessibility"
      lede="WCAG 2.1 AA. Self-audited. 11 findings resolved across two passes."
      path="patterns/accessibility"
    >
      <h2>Resolved findings</h2>
      <p>
        See <a href="/audit">/audit</a> for the full audit table. Highlights:
      </p>
      <ul>
        <li><strong>Page titles</strong> — every route updates <code>document.title</code> on navigation.</li>
        <li><strong>Skip link</strong> — first focusable element on every case study page.</li>
        <li><strong>Lightbox focus management</strong> — captures previous focus on open, traps Tab inside, restores on close.</li>
        <li><strong>Carousel announcements</strong> — slide counter has <code>aria-live="polite"</code> so screen readers narrate the change.</li>
        <li><strong>Use of color</strong> — disabled carousel arrows render <code>·</code> instead of <code>←</code>/<code>→</code>; reduced opacity is supplementary.</li>
        <li><strong>Dropdown trigger</strong> — Navbar dropdown is keyboard-operable with proper <code>aria-haspopup</code> / <code>aria-expanded</code>.</li>
      </ul>

      <h2>Patterns to follow</h2>
      <ul>
        <li>Every interactive element has a real <code>{`<button>`}</code> or <code>{`<a>`}</code>.</li>
        <li>Decorative icons get <code>aria-hidden="true"</code>; the button itself carries the label.</li>
        <li>State changes that aren't visually obvious go through an <code>aria-live</code> region.</li>
        <li>Color is never the only signal. Pair with shape, opacity, or text.</li>
      </ul>
    </PageWrap>
  )
}

/* ============================================================
   Data
   ============================================================ */

function ProjectsSchema() {
  return (
    <PageWrap
      eyebrow="DATA"
      title="PROJECTS Schema"
      lede="Builds that aren't case studies: live apps, side projects, and hardware. Listed on the home page alongside the case studies."
      path="data/projects"
    >
      <p>
        Defined in <code>src/data/projects.js</code>. Exported as <code>PROJECTS</code>.
        Home merges these with <code>CASE_STUDIES</code> into one work grid and sorts the
        combined list by <code>sortDate</code>, newest first. When two items share a month,
        projects come first, and otherwise ties keep data-file order.
      </p>

      <h2>Entry shape</h2>
      <PropsTable rows={[
        { name: 'id', type: 'string', required: true, desc: 'Unique key for the card.' },
        { name: 'title', type: 'string', required: true, desc: 'Card title.' },
        { name: 'eyebrow', type: 'string', required: true, desc: 'Short uppercase context, e.g. "Web app · Personal project".' },
        { name: 'term', type: 'string', required: true, desc: 'When the work happened, shown after the eyebrow ("Oct 2026").' },
        { name: 'sortDate', type: "'YYYY-MM'", required: true, desc: 'Month the work ended. Drives home page order.' },
        { name: 'description', type: 'string', required: true, desc: 'Two to three sentence summary on the card.' },
        { name: 'tags', type: 'string[]', required: true, desc: 'Tool and skill chips.' },
        { name: 'thumb', type: 'imported image', required: true, desc: 'Card thumbnail. Shown in a 16:10 frame, cropped from the top.' },
        { name: 'thumbAlt', type: 'string', default: '—', desc: 'Alt text, used when the thumbnail opens in the Lightbox.' },
        { name: 'panel', type: 'boolean', default: 'false', desc: 'Thumbnail is a render of a physical screen. Shown whole on black instead of cropped.' },
        { name: 'preview', type: '{ label }', default: '—', desc: 'Lightbox caption for a project with no public URL. Pair it with a { preview: true } link.' },
        { name: 'links', type: 'Array<{ label, href } | { label, preview: true }>', required: true, desc: 'Card buttons, left to right. The first is the filled primary button. External hrefs open in a new tab.' },
      ]} />

      <Note kind="warn">
        <p>
          The e-ink calendar's live deployment serves a real calendar, so its card only links
          to the code and opens a render made from the sample fixture data. Never point it at
          the deployment or use a render made from live data.
        </p>
      </Note>

      <Code lang="js" head="projects.js">
{`import myThumb from '../assets/projects/my-app.jpg'

export const PROJECTS = [
  // …existing entries
  {
    id: 'my-app',
    title: 'My App',
    eyebrow: 'Web app · Personal project',
    term: 'Nov 2026',
    sortDate: '2026-11',
    description: 'What it does, who it is for, and one detail worth knowing.',
    tags: ['React', 'TypeScript'],
    thumb: myThumb,
    links: [{ label: 'Open app', href: 'https://my-app.vercel.app/' }],
  },
]`}
      </Code>
    </PageWrap>
  )
}

function CaseStudiesSchema() {
  return (
    <PageWrap
      eyebrow="DATA"
      title="CASE_STUDIES Schema"
      lede="The shape of every case study entry. Drives Home, the Navbar dropdown, and per-route SEO."
      path="data/case-studies"
    >
      <p>
        Defined in <code>src/data/caseStudies.js</code>. Exported as <code>CASE_STUDIES</code>.
        Each entry is consumed in three places: the Home work grid (thumbnail, tags,
        subtitle, buttons), the Navbar case-study dropdown, and the per-route meta-tag
        updates (subtitle → description, heroImage → og:image). Home merges these with
        the non-case-study builds in <code>src/data/projects.js</code>, which use the same
        card fields, and sorts the combined list by <code>sortDate</code>, newest first.
      </p>

      <h2>Entry shape</h2>
      <PropsTable rows={[
        { name: 'id', type: 'string', required: true, desc: 'Hash route id. Must match the key in App.jsx ROUTES.' },
        { name: 'title', type: 'string', required: true, desc: 'Full case-study title.' },
        { name: 'eyebrow', type: 'string', required: true, desc: 'Short uppercase context (course, role).' },
        { name: 'subtitle', type: 'string', required: true, desc: 'One-paragraph summary. Reused as the meta description.' },
        { name: 'term', type: 'string', required: true, desc: 'When the work happened, shown after the eyebrow on the Home card ("Fall 2025").' },
        { name: 'sortDate', type: "'YYYY-MM'", required: true, desc: 'Month the work ended. Home sorts newest first. Ties keep array order, with projects ahead of case studies.' },
        { name: 'tags', type: 'string[]', required: true, desc: 'Small chips on the Home card (methods, tools).' },
        { name: 'award', type: 'string', default: '—', desc: 'Optional award chip displayed on the Home card.' },
        { name: 'links', type: 'Array<{ label, href }>', required: true, desc: 'Card buttons, left to right. Any live site or prototype goes first as the filled primary button. The case study link goes last and is always an outline (secondary) button, even when it is the only one. External hrefs open in a new tab.' },
        { name: 'heroImage', type: 'imported image', default: '—', desc: 'Image module (import from ../assets). Used as the og:image, the hero preload, and the default Home thumbnail.' },
        { name: 'cardImage', type: 'imported image', default: 'heroImage', desc: 'Optional Home thumbnail override.' },
        { name: 'cardImagePosition', type: 'string', default: "'top center'", desc: 'Optional object-position for the thumbnail.' },
        { name: 'cardImageFit', type: 'string', default: "'cover'", desc: 'Optional object-fit for the thumbnail.' },
        { name: 'cardText', type: '{ big, small }', default: '—', desc: 'Type-only thumbnail for a case study without a usable image.' },
      ]} />

      <h2>Adding a case study</h2>
      <ol>
        <li>Import a hero image at the top of <code>caseStudies.js</code>.</li>
        <li>Add an entry to the <code>CASE_STUDIES</code> array.</li>
        <li>Create <code>src/pages/&lt;Title&gt;.jsx</code>.</li>
        <li>Register the route in <code>App.jsx</code>.</li>
      </ol>

      <Code lang="js" head="caseStudies.js">
{`import myHero from '../assets/my-case-hero.png'

export const CASE_STUDIES = [
  // …existing entries
  {
    id: 'my-case',
    title: 'My Case Study',
    eyebrow: 'Course · Role',
    term: 'Fall 2026',
    sortDate: '2026-12',
    subtitle: 'One paragraph summary.',
    tags: ['Tag A', 'Tag B'],
    heroImage: myHero,
    links: [{ label: 'Case study', href: '/my-case' }],
  },
]`}
      </Code>
    </PageWrap>
  )
}

/* ============================================================
   Blog
   ============================================================ */

function BlogSystem() {
  return (
    <PageWrap
      eyebrow="BLOG"
      title="Blog System"
      lede="A file-based blog. Posts are Markdown files; everything else — routing, SEO, the RSS feed — is derived from them at build time."
      path="blog"
    >
      <p>
        The blog has no CMS and no database. Each post is a Markdown file in{' '}
        <code>src/content/blog/</code>. Vite loads them all at build time, a shared
        parser turns the frontmatter into post objects, and the rest of the app
        (the index, individual posts, per-route SEO, the RSS feed) reads from that
        one derived list.
      </p>

      <h2>Authoring a post</h2>
      <p>
        Drop a <code>.md</code> file in <code>src/content/blog/</code>. The filename
        becomes the slug unless the frontmatter overrides it. Frontmatter is a{' '}
        <code>---</code>-fenced block at the top of the file:
      </p>
      <Code lang="markdown" head="src/content/blog/welcome.md">
{`---
title: Welcome to the blog
slug: welcome
date: 2026-06-12
excerpt: A short note on what this blog is, what it isn't, and what to expect.
tags: [meta]
draft: false
---

Body copy in **Markdown**. Fenced code blocks are syntax-highlighted.`}
      </Code>

      <PropsTable rows={[
        { name: 'title', type: 'string', desc: 'Post title. Defaults to "Untitled" if omitted.' },
        { name: 'slug', type: 'string?', desc: 'URL slug. Falls back to the filename (minus .md).' },
        { name: 'date', type: 'string', desc: 'ISO date (YYYY-MM-DD). Drives the newest-first sort.' },
        { name: 'excerpt', type: 'string', desc: 'One-line summary. Used on the index and as the per-post meta description / og:description.' },
        { name: 'tags', type: 'string[]', desc: 'Flow (tags: [a, b]) or block list. Powers the index filter strip and ALL_TAGS.' },
        { name: 'draft', type: 'boolean', desc: 'Drafts render in dev but are stripped from production builds and the RSS feed.' },
        { name: 'heroImage', type: 'string?', desc: 'Optional URL path (e.g. /blog-assets/<slug>/cover.jpg). Becomes the post’s og:image.' },
        { name: 'heroImageAlt', type: 'string?', desc: 'Alt text for the hero image.' },
      ]} />

      <h2>Data layer</h2>
      <p>
        <code>src/data/blog.js</code> is the client-side layer. It uses Vite’s{' '}
        <code>import.meta.glob</code> to pull every Markdown file in as a raw string,
        runs each through the shared parser, sorts newest-first, and drops drafts in
        production. It exports three things the rest of the app consumes:
      </p>
      <PropsTable rows={[
        { name: 'POSTS', type: 'Post[]', desc: 'All visible posts, newest first. Drafts included in dev, excluded in prod.' },
        { name: 'ALL_TAGS', type: 'string[]', desc: 'First-seen-ordered union of every tag across visible posts.' },
        { name: 'findPost(slug)', type: '(string) => Post?', desc: 'Lookup by slug, mirroring findDocsPage / CASE_STUDIES.find. Returns undefined when absent.' },
      ]} />

      <h2>Shared frontmatter parser</h2>
      <p>
        <code>src/data/parseFrontmatter.js</code> is pure JS with no Vite imports, so
        it runs in both the browser (via <code>blog.js</code>) and Node (via the RSS
        script) — both consumers stay in lockstep on format. Beyond parsing the
        frontmatter it derives the fields Markdown can’t express: it computes a word
        count (stripping code, images, and Markdown punctuation first) and a read-time
        estimate at <code>{`225`}</code> words per minute.
      </p>
      <Note>
        <p>
          The parser accepts both YAML list styles (<code>tags: [a, b]</code> and the
          indented <code>- a</code> block form) plus quoted scalars and booleans, so
          hand-written posts and editor-written posts parse identically.
        </p>
      </Note>

      <h2>Rendering</h2>
      <p>
        <code>src/data/marked.js</code> is a single shared <code>marked</code> instance
        used by both <code>BlogPost.jsx</code> (the rendered post) and the editor’s
        live preview, so the two render paths never drift. Fenced code blocks run
        through <code>marked-highlight</code> + Prism, with a small set of languages
        bundled eagerly — no runtime CDN fetches, which keeps the deploy self-contained
        and CSP-clean.
      </p>

      <h2>Routing &amp; SEO</h2>
      <PropsTable rows={[
        { name: '/blog', type: 'index', desc: 'Post list with a tag filter strip. Rendered by pages/Blog.jsx.' },
        { name: '/blog/<slug>', type: 'post', desc: 'Individual post. pages/BlogPost.jsx renders the body via the shared marked instance.' },
      ]} />
      <p>
        <code>App.jsx</code> resolves any <code>blog/&lt;slug&gt;</code> path through{' '}
        <code>findPost</code> and wires per-post SEO from the post itself: the excerpt
        becomes the meta description, the title flows into <code>og:title</code>, and{' '}
        <code>heroImage</code> (when set) becomes the <code>og:image</code>. See{' '}
        <a href="/docs/patterns/seo-meta">SEO &amp; Meta Tags</a> for the shared machinery.
      </p>

      <h2>RSS feed</h2>
      <p>
        <code>npm run build</code> runs <code>scripts/blog-rss.mjs</code> as a postbuild
        step (alongside the SPA fallback). It reads the same Markdown files through the
        same shared parser and writes <code>dist/blog/feed.xml</code> — drafts excluded.
      </p>
      <Code lang="json" head="package.json">
{`"scripts": {
  "build": "vite build && node scripts/spa-fallback.mjs && node scripts/blog-rss.mjs"
}`}
      </Code>

      <h2>The editor</h2>
      <p>
        <code>/blog-editor</code> is a dev-only authoring UI that writes these Markdown
        files for you — a two-pane form with a live preview, image upload, and
        draft/publish, backed by a custom Vite plugin. It ships no code to production.
        It has its own page: <a href="/docs/blog/editor">Blog Editor</a>.
      </p>

      <h2>Related components</h2>
      <PropsTable rows={[
        { name: 'RecentPostsSidebar', type: 'component', desc: 'Sidebar list of recent posts, shown alongside a post.' },
        { name: 'TagPill', type: 'component', desc: 'The tag chip used on the index filter strip and post meta.' },
        { name: 'BlogEditorToolbar', type: 'component', desc: 'Formatting toolbar for the dev-only editor.' },
      ]} />
    </PageWrap>
  )
}

function BlogEditorDoc() {
  return (
    <PageWrap
      eyebrow="BLOG"
      title="Blog Editor"
      lede="A dev-only authoring UI at /blog-editor. Two-pane live-preview editor on the front, a custom Vite plugin writing Markdown to disk on the back — and nothing at all in production."
      path="blog/editor"
    >
      <p>
        Posts are just Markdown files (see <a href="/docs/blog">Blog System</a>), so they
        can always be edited by hand in an IDE. The editor is the nicer path: a form with
        a live preview that serializes to exactly the same on-disk format the loader reads
        back, so hand-edits and editor-edits round-trip cleanly.
      </p>

      <h2>Dev-only by construction</h2>
      <p>
        The whole feature is gated on <code>import.meta.env.DEV</code>. In a production
        build the component renders a short "editor is dev-only" notice and Vite's dead-code
        elimination tree-shakes the rest of the form out of the bundle. The write path lives
        in a Vite plugin (<code>vite-plugins/blog-writer.js</code>) that registers its
        endpoints through <code>configureServer</code> — a hook only <code>vite dev</code>
        ever calls. That is the entire security model: on the deployed site there is no
        endpoint to talk to.
      </p>
      <Note kind="good">
        <p>
          Nothing to lock down in production because nothing is exposed there. The editor UI
          and its server both simply cease to exist outside <code>vite dev</code>.
        </p>
      </Note>

      <h2>Architecture</h2>
      <p>
        <code>pages/BlogEditor.jsx</code> (the React UI) talks to the plugin over three
        dev-server endpoints. Payloads are small JSON bodies; responses are JSON with a
        readable <code>error</code> on failure so the UI can surface it inline.
      </p>
      <PropsTable rows={[
        { name: 'POST /__write-post', type: 'endpoint', desc: 'Serialize the form to frontmatter + body and write src/content/blog/<slug>.md.' },
        { name: 'DELETE /__delete-post/<slug>', type: 'endpoint', desc: 'Remove a post file from disk.' },
        { name: 'POST /__upload-image', type: 'endpoint', desc: 'Decode a base64 image and write it under public/blog-assets/<slug>/.' },
      ]} />
      <p>
        After every write or delete the plugin invalidates the <code>src/data/blog.js</code>
        module in Vite's graph and pushes an HMR update, so the new/edited/removed post
        shows up across the index, post pages, and docs sidebar without a manual refresh
        (Vite's watcher catches adds and edits on its own; the poke is mainly there so
        <em> deletes</em> propagate too).
      </p>

      <h2>Serialization</h2>
      <p>
        The frontmatter serializer is hand-rolled to match the reader in{' '}
        <code>parseFrontmatter.js</code> exactly, rather than reaching for a YAML library
        whose output (block-style arrays, 80-column wrapping, its own quote escapes) the
        lightweight parser wouldn't read back the same way. Dates are always single-quoted
        so YAML never coerces them to a <code>Date</code>; other scalars are quoted only
        when they'd otherwise be misread; tags are written flow-style; hero fields are
        emitted only when set, for cleaner diffs on re-save.
      </p>

      <h2>What the UI does</h2>
      <PropsTable rows={[
        { name: 'Live preview', type: 'editing', desc: 'Right pane renders the body through the same shared marked instance the live site uses (memoized per body change).' },
        { name: 'Load / New', type: 'editing', desc: 'Dropdown loads any existing post into the form; New clears it. /blog-editor?slug=welcome deep-links straight into a post.' },
        { name: 'Auto-slug', type: 'editing', desc: 'Slug derives from the title (kebab-case) until you edit the slug field, then it stops tracking.' },
        { name: 'Tags', type: 'editing', desc: 'Chip input with autocomplete over ALL_TAGS. Enter/comma commits, Backspace on empty removes the last chip.' },
        { name: 'Toolbar + shortcuts', type: 'editing', desc: 'Bold/italic/etc. act on the textarea selection; Cmd/Ctrl+B and Cmd/Ctrl+I are wired directly.' },
        { name: 'Draft vs Publish', type: 'saving', desc: 'Two save buttons differ only in the draft flag. Drafts render in dev, are stripped from prod and the RSS feed.' },
      ]} />

      <h2>Images</h2>
      <p>
        Images upload by drag-and-drop onto the body, via the toolbar, or through the hero
        field. The file is read to base64, POSTed to <code>/__upload-image</code>, and
        written to <code>public/blog-assets/&lt;slug&gt;/</code> (bucketed by slug, or{' '}
        <code>drafts/</code> when the post has no slug yet). The plugin enforces a MIME
        allowlist (png, jpeg, gif, webp, avif, svg), a 5&nbsp;MB cap, a filename-collision
        counter, and — via a strict kebab-case slug regex — no path traversal. On success
        the editor drops standard image Markdown at the cursor.
      </p>
      <p>
        Clicking an image in the preview opens a resize modal: pick width or height in{' '}
        <code>px</code> or <code>%</code> and the change is find-and-replaced into the body
        Markdown live (as a <code>{`{width=…}`}</code> sizing hint), with Cancel restoring
        the pre-edit snapshot.
      </p>

      <h2>Guardrails</h2>
      <PropsTable rows={[
        { name: 'Dirty tracking', type: 'safety', desc: 'The form is diffed against a snapshot frozen on load and on save, so "unsaved changes" is precise.' },
        { name: 'Navigation guard', type: 'safety', desc: 'While dirty, it vetoes SPA navigation via the cancelable spa-nav-attempt event (see Routing) and arms beforeunload for tab-close / reload.' },
        { name: 'Delete confirm', type: 'safety', desc: 'Deleting opens a focus-trapped modal (Cancel is the default focus) rather than a click-twice arm, so a stray double-click can never delete.' },
        { name: 'Slug-change panel', type: 'safety', desc: 'Editing a loaded post’s slug forces a choice — save as a new post, or move (delete the original after writing) — before saving re-enables.' },
      ]} />
    </PageWrap>
  )
}

/* ============================================================
   Components
   ============================================================ */

const COMPONENT_DOCS = {
  navbar: {
    title: 'Navbar',
    file: 'src/components/Navbar.jsx',
    blurb:
      'Top-of-page chrome. Shown on every route. Renders the breadcrumb / site title, scroll progress bar, case-study dropdown, the light / dark button, and the page links: Home, About, Blog and Resume minus the page you are on (so the four main pages always show three), then the external/social links. On phones the Home link is dropped; the name on the left goes home.',
    props: [
      { name: 'onHome', type: '() => void', required: true, desc: 'Navigate back to the home route. Wired up by App.jsx.' },
      { name: 'slug', type: 'string', desc: 'Current route id (e.g. "seed-library"). Determines the breadcrumb label and dropdown current state.' },
      { name: 'label', type: 'string', desc: 'Optional sub-label appended after the slug. Rarely used.' },
      { name: 'crumbOverride', type: 'string', desc: 'Override the displayed breadcrumb text. Used by internal pages.' },
      { name: 'caseStudyMenu', type: 'boolean', default: 'false', desc: 'Force-show the case-study dropdown even when the slug is not a case study.' },
      { name: 'hideProgress', type: 'boolean', default: 'false', desc: 'Hide the scroll progress bar. Use on pages without scrollable content.' },
    ],
    usage: `<Navbar onHome={onHome} slug="seed-library" />

// Internal page with custom label, no progress bar:
<Navbar
  onHome={onHome}
  slug="audit"
  crumbOverride="Accessibility Audit"
  hideProgress
/>`,
    notes: (
      <>
        <p>
          The dropdown trigger is a real <code>{`<button>`}</code> with{' '}
          <code>aria-haspopup="menu"</code> and <code>aria-expanded</code>. Esc closes,
          outside-click closes, focus returns to the trigger.
        </p>
      </>
    ),
  },
  'progress-bar': {
    title: 'ProgressBar',
    file: 'src/components/ProgressBar.jsx',
    blurb:
      'Thin scroll-progress bar at the top of the page. Used internally by Navbar; not typically rendered directly.',
    props: [],
    usage: `// Rendered automatically by <Navbar />.
// Not intended for standalone use.`,
  },
  'table-of-contents': {
    title: 'TableOfContents',
    file: 'src/components/TableOfContents.jsx',
    blurb:
      'Sticky left-rail TOC for case studies. Highlights the currently visible section based on scroll position.',
    props: [
      { name: 'sections', type: 'Array<{ num, label, id }>', required: true, desc: 'List of sections. id must match an element id on the page (used by the scroll-spy IntersectionObserver).' },
    ],
    usage: `const SECTIONS = [
  { num: 1, label: 'The problem', id: 'sec-1' },
  { num: 2, label: 'Research approach', id: 'sec-2' },
  // …
]

<TableOfContents sections={SECTIONS} />`,
    notes: (
      <p>
        Uses <code>IntersectionObserver</code> internally. Sections are highlighted as
        they enter the viewport. The corresponding sidebar entry receives{' '}
        <code>aria-current="location"</code>.
      </p>
    ),
  },
  'case-study-hero': {
    title: 'CaseStudyHero',
    file: 'src/components/CaseStudyHero.jsx',
    blurb:
      'Top of each case study. Eyebrow, title and subtitle on the left, the hero image on the right in a 16:10 frame, and the meta rows under both.',
    props: [
      { name: 'kicker', type: 'string', desc: 'Small uppercase eyebrow above the title.' },
      { name: 'title', type: 'string', required: true, desc: 'Main title.' },
      { name: 'titleEmphasis', type: 'string | ReactNode', desc: 'Trailing emphasised fragment of the title (rendered with accent color).' },
      { name: 'subtitle', type: 'string', desc: 'Lead paragraph below the title.' },
      { name: 'meta', type: 'Array<{ label, value }>', desc: 'Meta rows under the title and image (role, team, stack, etc.). Leave out anything the title or kicker already says.' },
      { name: 'heroImage', type: 'imported image', desc: 'Hero image source.' },
      { name: 'heroImageAlt', type: 'string', desc: 'Image alt text.' },
      { name: 'heroImageContain', type: 'boolean', desc: 'Use object-fit: contain instead of cover.' },
      { name: 'heroLabel', type: 'string', desc: 'Optional bottom label on the image (e.g. award).' },
      { name: 'heroVideo', type: '{ src, startPoster, preview, poster, captions, title, length }', desc: 'A video in a phone over the hero image (HeroVideo.jsx). preview is a small silent cut that plays there by itself, under a play button, with a pause button in the corner; under reduced motion it shows poster and waits. src is the whole video with sound (an mp4 cropped to the phone screen, 720 × 1482): pressing play opens it large in a dialog, from the beginning. startPoster is its first frame, captions a WebVTT file. Coming from the home page the phone fades in while the image travels. Only the Chore Tracker has one.' },
    ],
    usage: `<CaseStudyHero
  kicker="BSI UX Capstone"
  title="University of Michigan Seed Library"
  subtitle="Redesigning a campus seed distribution system…"
  meta={META}
  heroImage={seedHero}
  heroImageAlt="UMSI Expo poster"
  heroLabel="UMSI Expo Pathway Award"
/>`,
  },
  'case-study-footer': {
    title: 'CaseStudyFooter',
    file: 'src/components/CaseStudyFooter.jsx',
    blurb:
      'Bottom of each case study. Shows previous/next case-study links derived from CASE_STUDIES order.',
    props: [
      { name: 'slug', type: 'string', required: true, desc: 'Current case-study id. Used to compute prev/next.' },
      { name: 'children', type: 'ReactNode', desc: 'Optional content rendered above the prev/next row (e.g. credits).' },
    ],
    usage: `<CaseStudyFooter slug="seed-library">
  <p>Credits, acknowledgements, etc.</p>
</CaseStudyFooter>`,
  },
  'section-label': {
    title: 'SectionLabel',
    file: 'src/components/SectionLabel.jsx',
    blurb:
      '"SEC. 04" eyebrow above each case-study section heading. Pairs with TableOfContents numbering.',
    props: [
      { name: 'num', type: 'number', required: true, desc: 'Section number.' },
      { name: 'children', type: 'ReactNode', desc: 'Label text rendered next to the number.' },
    ],
    usage: `<SectionLabel num={4}>Personas</SectionLabel>
<h2>Two personas, one decision tree.</h2>`,
  },
  'image-slot': {
    title: 'ImageSlot',
    file: 'src/components/ImageSlot.jsx',
    blurb:
      'Captioned figure with click-to-zoom. Accepts a single image, multiple images, raw SVG, or raw HTML.',
    props: [
      { name: 'id', type: 'string', desc: 'Optional anchor id for deep linking.' },
      { name: 'caption', type: 'ReactNode', desc: 'Figure caption.' },
      { name: 'label', type: 'string', desc: 'Optional small label above the figure (e.g. "FIG. 3.1").' },
      { name: 'src', type: 'string', desc: 'Single image source.' },
      { name: 'srcs', type: 'Array<{ src, alt }>', desc: 'Multiple images displayed side-by-side. Each is independently zoomable.' },
      { name: 'svg', type: 'string', desc: 'Raw SVG markup (dangerouslySetInnerHTML).' },
      { name: 'html', type: 'string', desc: 'Raw HTML markup.' },
      { name: 'alt', type: 'string', desc: 'Image alt text.' },
      { name: 'aspect', type: '"16x9" | "9x16" | "4x3" | "1x1"', default: '"16x9"', desc: 'Frame aspect ratio.' },
      { name: 'contain', type: 'boolean', desc: 'Use object-fit: contain instead of cover.' },
      { name: 'phone', type: 'boolean', desc: 'Shorthand: forces 9x16 aspect (phone screenshot).' },
      { name: 'children', type: 'ReactNode', desc: 'Fallback content when no src is provided.' },
    ],
    usage: `<ImageSlot
  label="FIG. 3.1 · Affinity diagram"
  caption="Round 1 clustering. 47 codes across 9 themes."
  src={affinityImg}
  alt="Affinity board, round 1"
  aspect="4x3"
/>`,
  },
  'image-grid': {
    title: 'ImageGrid',
    file: 'src/components/ImageGrid.jsx',
    blurb:
      'Simple N-column grid wrapper. Pass ImageSlot or other children inside.',
    props: [
      { name: 'columns', type: '2 | 3 | 4', default: '4', desc: 'Number of grid columns.' },
      { name: 'children', type: 'ReactNode', required: true, desc: 'Grid items.' },
    ],
    usage: `<ImageGrid columns={3}>
  <ImageSlot src={a} alt="…" />
  <ImageSlot src={b} alt="…" />
  <ImageSlot src={c} alt="…" />
</ImageGrid>`,
  },
  'grid-frames': {
    title: 'GridFrames',
    file: 'src/components/GridFrames.jsx',
    blurb:
      'Data-driven N-column grid. Each cell renders a labeled, captioned, zoomable frame. The grid wires the frames into a single Lightbox carousel.',
    props: [
      { name: 'items', type: 'Array<{ ix, name, src, alt, desc, contain }>', required: true, desc: 'Items. ix = index label (e.g. "3.1"). name = short name. desc = description below the label.' },
      { name: 'cols', type: '2 | 3 | 4', default: '4', desc: 'Number of columns.' },
      { name: 'aspect', type: '"9x16" | "16x9" | "4x3" | "1x1"', default: '"9x16"', desc: 'Frame aspect ratio.' },
    ],
    usage: `const PAGES = [
  { ix: '7.1', name: 'Plant Listing', src: imgPlantListing, alt: '…', desc: '…' },
  { ix: '7.2', name: 'Plant Detail', src: imgPlantDetail, alt: '…', desc: '…' },
  // …
]

<GridFrames items={PAGES} cols={4} aspect="9x16" />`,
    notes: (
      <p>
        Clicking any frame opens the Lightbox at that index. Prev/Next inside the
        Lightbox iterates through all frames in the grid.
      </p>
    ),
  },
  'scroll-figure': {
    title: 'ScrollFigure',
    file: 'src/components/ScrollFigure.jsx',
    blurb:
      'Long image that pages within a fixed frame. Useful for very tall research artifacts (user flows, journey maps).',
    props: [
      { name: 'id', type: 'string', desc: 'Optional anchor id.' },
      { name: 'caption', type: 'ReactNode', desc: 'Figure caption below the frame.' },
      { name: 'src', type: 'string', required: true, desc: 'Image source.' },
      { name: 'alt', type: 'string', required: true, desc: 'Alt text.' },
      { name: 'naturalAspect', type: 'string', desc: 'Native aspect ratio of the image (e.g. "9 / 32") for accurate page math.' },
      { name: 'pages', type: 'number', default: '2', desc: 'Number of pages to split the image into.' },
    ],
    usage: `<ScrollFigure
  id="user-flow"
  caption="FIG. 5.2 · End-to-end user flow"
  src={imgUserFlow}
  alt="User flow"
  pages={3}
/>`,
    notes: (
      <p>
        Pagination is keyboard-accessible (Tab to the controls, Enter to advance). The
        page indicator has <code>aria-live="polite"</code> so AT announces changes.
        Clicking the image opens it in the Lightbox.
      </p>
    ),
  },
  'video-section': {
    title: 'VideoSection',
    file: 'src/components/VideoSection.jsx',
    blurb:
      'Embedded video block. Supports MP4 + MOV sources, an optional CSS crop, and responsive height that caps at 50vh on large screens.',
    props: [
      { name: 'title', type: 'string', desc: 'Optional heading above the video.' },
      { name: 'description', type: 'string', desc: 'Optional caption below the heading.' },
      { name: 'mp4', type: 'string', desc: 'MP4 source URL.' },
      { name: 'mov', type: 'string', desc: 'Fallback MOV source URL.' },
      { name: 'maxWidth', type: 'string', default: '"360px"', desc: 'Max width of the video element.' },
      { name: 'cropPct', type: 'number', default: '0', desc: 'Symmetric CSS crop (0–0.5). Applies a transform scale to zoom past the visible frame edges.' },
      { name: 'aspectRatio', type: 'string', desc: 'CSS aspect-ratio for the crop frame (only used when cropPct > 0).' },
      { name: 'responsiveHeight', type: 'boolean', default: 'false', desc: 'Cap video height to 100vh on mobile / 50vh ≥1100px. Width auto-adjusts.' },
    ],
    usage: `<VideoSection
  description="Guided tour of the discovery, map, calendar, and create flows."
  mp4={\`\${import.meta.env.BASE_URL}the-diag-demo.mp4\`}
  maxWidth="100%"
  responsiveHeight
/>`,
    notes: (
      <p>
        All videos on the site are silent. <code>{`<track kind="captions">`}</code> is
        not currently required because there's no audio content (closed as N/A in the
        WCAG audit).
      </p>
    ),
  },
  lightbox: {
    title: 'Lightbox',
    file: 'src/components/Lightbox.jsx',
    blurb:
      'Full-screen image modal with two render modes. Single-image mode (pass src / svg / html) for one-shot zooms. Track mode (pass items[]) for carousels — renders every slide in a flex track and translates it on navigation, matching the in-page carousel transition.',
    props: [
      { name: 'items', type: 'Array<{ src, alt }>', desc: 'Track mode. When provided, every slide is rendered side-by-side and the track is translated based on index. Use for carousels so navigation animates smoothly instead of swapping images.' },
      { name: 'src', type: 'string', desc: 'Single-image mode. Mutually exclusive with svg / html / items.' },
      { name: 'svg', type: 'string', desc: 'Raw SVG markup (dangerouslySetInnerHTML). Single-image mode.' },
      { name: 'html', type: 'string', desc: 'Raw HTML markup. Single-image mode.' },
      { name: 'alt', type: 'string', desc: 'Alt text / fallback aria-label.' },
      { name: 'label', type: 'string', desc: 'Footer label and aria-label for the dialog.' },
      { name: 'isOpen', type: 'boolean', required: true, desc: 'Controlled state. Renders nothing when false.' },
      { name: 'onClose', type: '() => void', required: true, desc: 'Called on Esc, outside click, X button, or arrow click when there\'s no next.' },
      { name: 'onPrev', type: '() => void', desc: 'Called on left arrow / ArrowLeft / swipe-right.' },
      { name: 'onNext', type: '() => void', desc: 'Called on right arrow / image click / ArrowRight / swipe-left.' },
      { name: 'canPrev', type: 'boolean', default: 'true', desc: 'Disable the prev arrow without removing it (e.g. at the start of a finite series). Also gates swipe-right.' },
      { name: 'canNext', type: 'boolean', default: 'true', desc: 'Disable the next arrow. Also gates swipe-left.' },
      { name: 'index', type: 'number', desc: 'Current slide index. Required for track mode; optional for single-image mode (used by the mobile counter).' },
      { name: 'total', type: 'number', desc: 'Total slide count. Drives the mobile counter ("2 / 5"). Required to render the counter.' },
      { name: 'accent', type: '"good" | "info" | "warn"', desc: 'Color accent for arrows / close button.' },
    ],
    usage: `// Single-image:
const [open, setOpen] = useState(false)
return (
  <>
    <button onClick={() => setOpen(true)}>Zoom</button>
    <Lightbox
      src={src}
      alt="…"
      label="FIG. 3.1 · Affinity board"
      isOpen={open}
      onClose={() => setOpen(false)}
    />
  </>
)

// Carousel (track mode):
const [open, setOpen] = useState(false)
const [i, setI] = useState(0)
const total = boards.length
return (
  <Lightbox
    items={boards.map((b, ix) => ({ src: b.src, alt: b.label || \`Board \${ix + 1}\` }))}
    label="FIG. 4.1 · Affinity boards"
    isOpen={open}
    onClose={() => setOpen(false)}
    onPrev={() => setI((n) => Math.max(0, n - 1))}
    onNext={() => setI((n) => Math.min(total - 1, n + 1))}
    canPrev={i > 0}
    canNext={i < total - 1}
    index={i}
    total={total}
  />
)`,
    notes: (
      <>
        <p>
          <strong>Track mode.</strong> Every slide is rendered up front so the browser
          can use its image cache (which is already warm from the in-page carousel that
          triggered the lightbox). Navigation is a pure CSS transform — no fetch, no
          paint gap, no abrupt swap. Matches the in-page carousel transition exactly.
        </p>
        <p>
          <strong>Tall images.</strong> Each slide's aspect ratio is captured on{' '}
          <code>onLoad</code>. When naturalHeight / naturalWidth &gt; 1.6, that slide
          gets <code>.is-tall-slide</code>. The behavior of that class is{' '}
          <em>viewport-conditional</em>:
        </p>
        <ul>
          <li>
            <strong>Desktop</strong> (above 720px wide, non-landscape-phone): the class
            has no effect. Images use the default <code>object-fit: contain</code> and
            fill the lightbox on their longest dimension — landscape fills width,
            portrait fills height.
          </li>
          <li>
            <strong>Mobile</strong> (under 720px, or landscape phones under 540px tall):
            the tall slide is set to <code>width: 100vw</code> with{' '}
            <code>overflow-y: auto</code>, so phone-screenshot-aspect images stay
            readable and scrollable inside the slide. Per-slide, not global, so a
            portrait slide next to a landscape slide both render correctly.
          </li>
        </ul>
        <p>
          <strong>Touch.</strong> Horizontal swipe (≥50px and dominating vertical movement
          by 1.5×) triggers <code>onPrev</code> / <code>onNext</code> with respect for{' '}
          <code>canPrev</code> / <code>canNext</code>. Vertical swipe scrolls the
          underlying tall slide if applicable.
        </p>
        <p>
          <strong>Mobile.</strong> Under 720px wide, or landscape phones under 540px
          tall, the lightbox goes full-bleed: no card chrome, no caption, floating
          close/arrows/counter. Track-mode transitions still play.
        </p>
        <p>
          <strong>Focus management.</strong> On open: captures{' '}
          <code>document.activeElement</code>, focuses the close button on the next
          animation frame, traps Tab/Shift+Tab inside the dialog. On close: restores the
          captured focus.
        </p>
      </>
    ),
  },
  'board-carousel': {
    title: 'BoardCarousel',
    file: 'src/components/BoardCarousel.jsx',
    blurb:
      'Carousel of board-shaped images with prev/next arrows. Used for affinity diagrams, research artifacts, and similar landscape content.',
    props: [
      { name: 'id', type: 'string', desc: 'Optional anchor id.' },
      { name: 'caption', type: 'ReactNode', desc: 'Caption below the carousel.' },
      { name: 'boards', type: 'Array<{ src, label }>', required: true, desc: 'Boards to display. label appears under the carousel.' },
      { name: 'aspect', type: '"16x9" | "9x16" | "4x3" | "1x1"', default: '"16x9"', desc: 'Frame aspect ratio.' },
      { name: 'contain', type: 'boolean', default: 'true', desc: 'object-fit: contain. Set false for cover.' },
    ],
    usage: `<BoardCarousel
  id="affinity"
  caption="FIG. 4.1 · Affinity boards (15 themes)"
  boards={AFFINITY_BOARDS}
  aspect="16x9"
/>`,
    notes: (
      <p>
        Disabled arrows render <code>·</code> instead of <code>←</code>/<code>→</code>{' '}
        to convey disabled state without relying on color. The slide counter has{' '}
        <code>aria-live="polite"</code>.
      </p>
    ),
  },
  'phone-carousel': {
    title: 'PhoneCarousel',
    file: 'src/components/PhoneCarousel.jsx',
    blurb:
      'Carousel for mobile screen mockups. Renders a phone-shaped frame around the active screen.',
    props: [
      { name: 'screens', type: 'Array<{ src, alt, label }>', required: true, desc: 'Phone screens.' },
    ],
    usage: `<PhoneCarousel screens={SCREENS} />`,
  },
  'research-carousel': {
    title: 'ResearchCarousel',
    file: 'src/components/ResearchCarousel.jsx',
    blurb:
      'Free-form research slide carousel. Each slide can be an image or a custom node.',
    props: [
      { name: 'slides', type: 'Array<{ src, alt, label, node }>', required: true, desc: 'Slides. If node is provided it replaces the image.' },
      { name: 'lightbox', type: 'boolean', default: 'true', desc: 'Enable Lightbox zoom on image slides.' },
    ],
    usage: `<ResearchCarousel slides={SLIDES} />`,
  },
  'demo-rail': {
    title: 'DemoRail',
    file: 'src/components/DemoRail.jsx',
    blurb:
      'Two-column layout: PhoneCarousel on one side, prose on the other. For walking through a flow alongside commentary.',
    props: [
      { name: 'screens', type: 'Array<{ src, alt, label }>', required: true, desc: 'Phone screens passed through to PhoneCarousel.' },
    ],
    usage: `<DemoRail screens={CREATE_FLOW_SCREENS}>
  <h3>Create event flow</h3>
  <p>…</p>
</DemoRail>`,
  },
  'before-after-pair': {
    title: 'BeforeAfterPair',
    file: 'src/components/BeforeAfterPair.jsx',
    blurb:
      'Side-by-side before/after comparison with annotations. After can render multiple images.',
    props: [
      { name: 'before', type: '{ label, tag, src, alt, annotations[] }', required: true, desc: 'Before-state object.' },
      { name: 'after', type: '{ label, tag, src or srcs[], alt, annotations[] }', required: true, desc: 'After-state object. srcs is an array of { src, alt } for multi-image after.' },
      { name: 'aspect', type: '"9x16" | "16x9" | "4x3" | "1x1"', default: '"9x16"', desc: 'Frame aspect ratio for both sides.' },
    ],
    usage: `<BeforeAfterPair
  aspect="4x3"
  before={{
    label: 'FIG. 8.1 · V1 system',
    tag: '4.32% completion',
    src: imgV1,
    alt: 'Original setup',
    annotations: ['Two machines required.', 'Loose seeds transfer.'],
  }}
  after={{
    label: 'FIG. 8.2 · V2 system',
    tag: 'design for ship',
    srcs: [{ src: imgV2, alt: '…' }, { src: imgV2Instructions, alt: '…' }],
    annotations: ['Envelope dispenser eliminated.', 'Color-coded.'],
  }}
/>`,
  },
  callout: {
    title: 'Callout',
    file: 'src/components/Callout.jsx',
    blurb:
      'Boxed callout for a notable finding. Optional label, stat, and title above the body.',
    props: [
      { name: 'label', type: 'string', desc: 'Small uppercase label.' },
      { name: 'stat', type: 'string', desc: 'Big number / percentage (rendered in serif).' },
      { name: 'title', type: 'string', desc: 'Title row.' },
      { name: 'tone', type: '"warn" | "good" | "info"', default: '"warn"', desc: 'Accent color.' },
      { name: 'children', type: 'ReactNode', desc: 'Body content.' },
    ],
    usage: `<Callout
  label="Key finding"
  stat="4.32%"
  title="Field flow completion baseline"
>
  <p>Pre-redesign, only 4.32% of users completed the seed-acquisition flow…</p>
</Callout>`,
  },
  'decision-card': {
    title: 'DecisionCard',
    file: 'src/components/DecisionCard.jsx',
    blurb:
      'Numbered design decision card. Title + rationale + body. Used to surface the "why" behind each decision in the design section.',
    props: [
      { name: 'number', type: 'number', required: true, desc: 'Decision number (1, 2, 3…).' },
      { name: 'title', type: 'string', required: true, desc: 'Short decision statement.' },
      { name: 'rationale', type: 'string', required: true, desc: 'One-sentence "why" — appears in a callout under the title.' },
      { name: 'children', type: 'ReactNode', desc: 'Body content with detail.' },
    ],
    usage: `<DecisionCard
  number={1}
  title="Color-coded capsules with paper-slip confirmation"
  rationale="A single identification method is a single point of failure…"
>
  <p>The redesign mapped each capsule color to one plant…</p>
</DecisionCard>`,
  },
  'finding-block': {
    title: 'FindingBlock',
    file: 'src/components/FindingBlock.jsx',
    blurb:
      'Bordered block with a small label and a body. Lighter weight than Callout; for surfacing observations inline with prose.',
    props: [
      { name: 'label', type: 'string', required: true, desc: 'Small label at the top of the block.' },
      { name: 'children', type: 'ReactNode', desc: 'Body content.' },
    ],
    usage: `<FindingBlock label="Observation">
  <p>Every participant succeeded at obtaining a capsule and failed at the next step…</p>
</FindingBlock>`,
  },
  'pull-quote': {
    title: 'PullQuote',
    file: 'src/components/PullQuote.jsx',
    blurb:
      'Stylized blockquote for participant quotes and similar emphasis. Optional attribution, context, and reference.',
    props: [
      { name: 'id', type: 'string', desc: 'Optional anchor id.' },
      { name: 'who', type: 'string', desc: 'Attribution (name / participant id).' },
      { name: 'context', type: 'string', desc: 'Context line below the attribution.' },
      { name: 'ref', type: 'string', desc: 'Reference (e.g. session id).' },
      { name: 'cite', type: 'string', desc: 'Citation URL passed to the underlying <blockquote cite="…">.' },
      { name: 'children', type: 'ReactNode', required: true, desc: 'Quote body.' },
    ],
    usage: `<PullQuote who="P3" context="Field study, Shapiro Library" ref="S3-0:42">
  I had no idea this even existed.
</PullQuote>`,
  },
  'stat-row': {
    title: 'StatRow',
    file: 'src/components/StatRow.jsx',
    blurb:
      'Row of large statistics. Each stat has a label, value, optional delta, and tone.',
    props: [
      { name: 'stats', type: 'Array<{ label, value, delta, tone }>', required: true, desc: 'Stat objects. tone is "warn" | "good" | "info".' },
    ],
    usage: `<StatRow stats={[
  { label: 'Field flow completion', value: '4.3%', delta: 'pre-redesign baseline', tone: 'warn' },
  { label: 'Awareness gap', value: '85%', delta: 'never heard of it', tone: 'warn' },
  { label: 'Seed identification', value: '0 / 7', delta: 'pre-design usability', tone: 'warn' },
]} />`,
    notes: (
      <p>
        Two-stat rows render side by side; three-stat rows render three-up. More
        than three wraps to the next row.
      </p>
    ),
  },
  'contrib-grid': {
    title: 'ContribGrid',
    file: 'src/components/ContribGrid.jsx',
    blurb:
      'Grid showing contributors with name + role. Used in case-study footers and team credits.',
    props: [
      { name: 'items', type: 'Array<{ name, role }>', required: true, desc: 'Contributors.' },
    ],
    usage: `<ContribGrid items={[
  { name: 'Anthony Shephard', role: 'Researcher · Liaison' },
  { name: 'Teammate', role: 'Designer' },
  // …
]} />`,
  },
  'cursor-grid': {
    title: 'CursorGrid',
    file: 'src/components/CursorGrid.jsx',
    blurb:
      'Decorative gridline reveal on the home page. A small canvas, just big enough for the reveal circle, follows the mouse and draws a 40px silver grid around it, with a gold glint that sweeps across the lines as the cursor travels. It sits behind every piece of content and never takes pointer events, so clicking and text selection work normally.',
    props: [
      { name: 'getRegion', type: '() => { left, top, right, bottom } | null', desc: 'Optional. Returns the viewport rect the effect is confined to. Called every frame, so it can measure live DOM and stays correct through scroll and resize. Without it, the whole viewport is the region.' },
    ],
    usage: `const headerRef = useRef(null)
const metaRef = useRef(null)

// Confine the grid to the hero's text area: left edge to the meta
// panel's divider, down to the hero's bottom rule.
const heroGridRegion = () => {
  const h = headerRef.current?.getBoundingClientRect()
  if (!h) return null
  const m = metaRef.current?.getBoundingClientRect()
  return { left: 0, top: h.top, right: m ? m.left : h.right, bottom: h.bottom - 1 }
}

return (
  <div className="home-page">
    <CursorGrid getRegion={heroGridRegion} />
    <header className="home-header" ref={headerRef}>
      …
      <div className="home-meta" ref={metaRef}>…</div>
    </header>
  </div>
)`,
    notes: (
      <>
        <h3>Layering</h3>
        <p>
          The canvas is <code>position: fixed</code> with <code>z-index: -1</code>, and{' '}
          <code>.home-page</code> sets <code>isolation: isolate</code>. That makes the page its
          own stacking context, so the canvas paints above the page background but below every
          piece of content. Opaque surfaces like the work cards cover it completely.
        </p>
        <h3>Performance</h3>
        <p>
          The canvas is only <code>SIZE</code> px square (the circle plus a little room for the
          glow) and moves with a CSS <code>transform</code> each frame. Its context transform
          absorbs that offset, so drawing code still works in viewport coordinates. A
          full-viewport canvas meant repainting millions of pixels per frame, which Firefox
          (often a CPU-backed canvas) couldn't keep up with: about 30ms per frame, so the grid
          trailed the cursor. The small canvas takes about 1.5ms. The glow is two wide, faint
          strokes rather than <code>shadowBlur</code>, which is slow on CPU canvases.
        </p>
        <h3>Behavior</h3>
        <ul>
          <li>Fades in while any part of the reveal circle overlaps the region, and fades out once it doesn't or the mouse leaves the window.</li>
          <li>The right and bottom edges of the region get a linear fade over <code>EDGE_FADE</code> px, down to <code>EDGE_MIN</code> (1%) at the line and zero past it.</li>
          <li>The glint advances with cursor travel, not time. When the fade settles, the animation loop stops and the last frame stays painted, so an idle page costs nothing.</li>
          <li>The grid is anchored to page coordinates, so it scrolls with the content.</li>
          <li>Touch-only devices (no hover, coarse pointer) never render it. With <code>prefers-reduced-motion</code>, the grid follows the cursor but the glint stays still.</li>
        </ul>
        <h3>Tuning</h3>
        <PropsTable rows={[
          { name: 'CELL', type: 'number', default: '40', desc: 'Grid spacing in px (half the 80px case-study hero grid).' },
          { name: 'RADIUS', type: 'number', default: '112', desc: 'Reveal radius in px.' },
          { name: 'SIZE', type: 'number', default: 'RADIUS × 2 + 8', desc: 'Canvas edge length in px. Derived from RADIUS.' },
          { name: 'PEAK_ALPHA', type: 'number', default: '0.7', desc: 'Overall opacity at the cursor.' },
          { name: 'SILVER / SILVER_BRIGHT / GOLD', type: 'rgba string', desc: 'Line color, glint shoulder, and glint peak (GOLD matches --good).' },
          { name: 'BAND_GAP', type: 'number', default: '176', desc: 'Distance between glints along the diagonal, in px.' },
          { name: 'TRAVEL', type: 'number', default: '0.9', desc: 'Glint travel per px of cursor movement.' },
          { name: 'EDGE_FADE', type: 'number', default: '100', desc: 'Length of the fade inside the right and bottom edges, in px.' },
          { name: 'EDGE_MIN', type: 'number', default: '0.01', desc: 'Opacity multiplier left at the edge line itself.' },
        ]} />
      </>
    ),
  },
}

function ComponentDoc({ data, path }) {
  return (
    <article>
      <p className="docs-eyebrow">COMPONENT · <code>{data.file}</code></p>
      <h1>{data.title}</h1>
      <p className="docs-lede">{data.blurb}</p>

      {data.props && data.props.length > 0 && (
        <>
          <h2>Props</h2>
          <PropsTable rows={data.props} />
        </>
      )}

      <h2>Usage</h2>
      <Code lang="jsx" head="Example">{data.usage}</Code>

      {data.notes && (
        <>
          <h2>Notes</h2>
          {data.notes}
        </>
      )}

      <Pager path={path} />
    </article>
  )
}

function ComponentsIndex() {
  return (
    <PageWrap
      eyebrow="COMPONENTS"
      title="Components Overview"
      lede="Every reusable component in src/components/. Grouped by purpose. Pick a component from the sidebar for props and usage."
      path="components"
    >
      <h2>Layout & navigation</h2>
      <ul>
        <li><a href="/docs/components/navbar">Navbar</a> — top-of-page chrome with breadcrumb, progress bar, dropdown, links.</li>
        <li><a href="/docs/components/progress-bar">ProgressBar</a> — internal scroll progress.</li>
        <li><a href="/docs/components/table-of-contents">TableOfContents</a> — sticky left rail with scroll-spy.</li>
        <li><a href="/docs/components/case-study-hero">CaseStudyHero</a> — top of every case study.</li>
        <li><a href="/docs/components/case-study-footer">CaseStudyFooter</a> — bottom of every case study (prev/next).</li>
        <li><a href="/docs/components/section-label">SectionLabel</a> — "SEC. 04" eyebrow.</li>
      </ul>

      <h2>Content & media</h2>
      <ul>
        <li><a href="/docs/components/image-slot">ImageSlot</a> — captioned figure with click-to-zoom.</li>
        <li><a href="/docs/components/image-grid">ImageGrid</a> — N-column grid wrapper.</li>
        <li><a href="/docs/components/grid-frames">GridFrames</a> — data-driven labeled grid.</li>
        <li><a href="/docs/components/scroll-figure">ScrollFigure</a> — paged scroll of tall images.</li>
        <li><a href="/docs/components/video-section">VideoSection</a> — embedded video with crop + responsive sizing.</li>
        <li><a href="/docs/components/lightbox">Lightbox</a> — full-screen image modal.</li>
      </ul>

      <h2>Carousels</h2>
      <ul>
        <li><a href="/docs/components/board-carousel">BoardCarousel</a> — landscape boards / artifacts.</li>
        <li><a href="/docs/components/phone-carousel">PhoneCarousel</a> — phone-shaped frame for mobile screens.</li>
        <li><a href="/docs/components/research-carousel">ResearchCarousel</a> — free-form slides.</li>
        <li><a href="/docs/components/demo-rail">DemoRail</a> — PhoneCarousel + prose layout.</li>
      </ul>

      <h2>Comparisons & highlights</h2>
      <ul>
        <li><a href="/docs/components/before-after-pair">BeforeAfterPair</a> — annotated before/after comparison.</li>
        <li><a href="/docs/components/callout">Callout</a> — highlighted finding block.</li>
        <li><a href="/docs/components/decision-card">DecisionCard</a> — numbered design decision.</li>
        <li><a href="/docs/components/finding-block">FindingBlock</a> — inline observation block.</li>
        <li><a href="/docs/components/pull-quote">PullQuote</a> — participant quote with attribution.</li>
        <li><a href="/docs/components/stat-row">StatRow</a> — large statistics row.</li>
        <li><a href="/docs/components/contrib-grid">ContribGrid</a> — team / contributor grid.</li>
      </ul>

      <h2>Decoration</h2>
      <ul>
        <li><a href="/docs/components/cursor-grid">CursorGrid</a> — shimmering gridline reveal around the cursor on the home page hero.</li>
      </ul>
    </PageWrap>
  )
}

function NotFound({ subPath }) {
  return (
    <article>
      <p className="docs-eyebrow">404</p>
      <h1>Page not found</h1>
      <p className="docs-lede">
        <code>{subPath ? `/docs/${subPath}` : '/docs'}</code> doesn't match any docs
        page. Use the sidebar.
      </p>
    </article>
  )
}

/* ============================================================
   Pages map
   ============================================================ */

// PAGES is the sub-router table for /docs. Keys are subpaths after /docs/,
// values are page components. Empty string '' maps to the docs index.
// This file owns its own routing because Docs is mounted from App.jsx by
// matching the FIRST segment ('docs'), then this map handles the rest.
const PAGES = {
  '': Overview,
  'getting-started': GettingStarted,
  'project-structure': ProjectStructure,
  'routing': Routing,
  'build-deploy': BuildDeploy,
  'design/colors': ColorsDoc,
  'design/typography': TypographyDoc,
  'design/layout': LayoutDoc,
  'patterns/seo-meta': SeoMeta,
  'patterns/analytics': AnalyticsDoc,
  'patterns/accessibility': AccessibilityDoc,
  'data/case-studies': CaseStudiesSchema,
  'data/projects': ProjectsSchema,
  'blog': BlogSystem,
  'blog/editor': BlogEditorDoc,
  'components': ComponentsIndex,
}

// Register all component docs under components/<key>. We do this in a
// loop instead of writing 23 PAGES entries by hand because every component
// doc renders the same ComponentDoc component, just with different data.
// The arrow function captures data and path so each lookup gets its
// own pre-bound page component.
Object.entries(COMPONENT_DOCS).forEach(([key, data]) => {
  const path = `components/${key}`
  PAGES[path] = () => <ComponentDoc data={data} path={path} />
})

/* ============================================================
   Sidebar
   ============================================================ */

// Sidebar renders the docs nav on the left. DOCS_NAV groups items by
// section (Overview, Architecture, Design system, Patterns, Data,
// Components). The current page gets aria-current="page" so screen
// readers announce it and CSS can style it as the active link.
function Sidebar({ subPath }) {
  return (
    <aside className="docs-sidebar" aria-label="Documentation navigation">
      {DOCS_NAV.map((section) => (
        <div className="docs-sidebar-section" key={section.section}>
          <h3>{section.section}</h3>
          <ul className="docs-sidebar-list">
            {section.items.map((item) => {
              // Empty path is the docs index, served at /docs (no slash).
              // Everything else gets a slash + sub-path.
              const href = `/docs${item.path ? '/' + item.path : ''}`
              const isCurrent = item.path === subPath
              return (
                <li key={item.path}>
                  <a href={href} aria-current={isCurrent ? 'page' : undefined}>
                    {item.title}
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </aside>
  )
}

/* ============================================================
   Main Docs component
   ============================================================ */

// Extracts the docs sub-path from the full route string. /docs becomes
// '' (index), /docs/components/lightbox becomes 'components/lightbox'.
function deriveSubPath(route) {
  if (!route || route === 'docs') return ''
  if (route.startsWith('docs/')) return route.slice('docs/'.length)
  return ''
}

// Docs is the sub-router. It receives `route` from App.jsx (the full path
// after the leading slash), derives the docs-specific sub-path, looks up
// the matching page in PAGES, and renders it inside the docs layout
// (sidebar + content area).
export default function Docs({ onHome, route }) {
  const subPath = deriveSubPath(route)

  // Scroll to top on sub-route change. Without this, navigating from a
  // long docs page to a new one would leave the new page scrolled to
  // wherever the previous one was. The [subPath] dep means this fires
  // on every sub-page navigation but not on other re-renders.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [subPath])

  const Page = PAGES[subPath]
  // Look up the matching nav entry to populate the navbar's "current page"
  // label. The index page has an empty title that we skip explicitly.
  const page = findDocsPage(subPath)
  const subLabel = page && page.path !== '' ? page.title : undefined

  return (
    <div className="docs-page">
      <a href="#docs-main" className="skip-link">Skip to content</a>
      <Navbar
        onHome={onHome}
        slug="docs"
        crumbOverride="Docs"
        label={subLabel}
        hideProgress
      />
      <div className="docs-layout">
        <Sidebar subPath={subPath} />
        <main id="docs-main" className="docs-content">
          {/* If the subpath isn't in PAGES, render the NotFound page. This
              is reached if someone types a bad URL by hand or follows a
              stale link to a page that was removed. */}
          {Page ? <Page /> : <NotFound subPath={subPath} />}
        </main>
      </div>
    </div>
  )
}
