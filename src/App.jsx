// App.jsx is the heart of the SPA. It does five jobs:
//
//   1. Maps URL paths to React page components (the ROUTES table)
//   2. Implements history-API routing in ~30 lines (no router library)
//   3. Intercepts internal anchor clicks so navigation is a pushState
//      instead of a full page reload, while preserving every browser
//      convention (middle-click, cmd-click, target=_blank, etc.)
//   4. Keeps document.title, meta tags, and Open Graph synced per route
//   5. Fires GA4 page_view events on every navigation
//
// Everything else (page chrome, layout) lives in the page components.

import { useState, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

// CSS is imported here at the app shell so every page on every route has
// access to the global tokens, layout grid, and component styles. Order
// matters: variables.css → global.css → layout.css → components.css →
// page-specific stylesheets. Later imports can override earlier ones.
import './css/global.css'
import './css/layout.css'
import './css/components.css'
import './css/index.css'
import './css/about.css'
import './css/resume.css'
import './css/audit.css'
import './css/docs.css'
import './css/blog.css'

import Home from './pages/Home'
import TheDiag from './pages/TheDiag'
import Mintify from './pages/Mintify'
import Roamio from './pages/Roamio'
import SeedLibrary from './pages/SeedLibrary'
import CourtsAudit from './pages/CourtsAudit'
import ChoreTracker from './pages/ChoreTracker'
import LayoutDemo from './pages/LayoutDemo'
import About from './pages/About'
import Resume from './pages/Resume'
import AccessibilityAudit from './pages/AccessibilityAudit'
import Todo from './pages/Todo'
import Docs from './pages/Docs'
import Blog from './pages/Blog'
import BlogEditor from './pages/BlogEditor'
import { CASE_STUDIES } from './data/caseStudies'
// Titles, descriptions, and share images per route live in their own
// module so the postbuild script (scripts/spa-fallback.mjs) can bake the
// same values into a static HTML file for every route.
import { metaForRoute } from './data/routeMeta'
// The full route table. Keys are URL path segments (no leading slash); values
// are the page components. Adding a new route is exactly four steps:
//   1. Create src/pages/MyPage.jsx
//   2. Import it above
//   3. Add an entry here
//   4. Add a title to STATIC_TITLES and a description to PAGE_DESCRIPTIONS
//      in src/data/routeMeta.js
const ROUTES = {
  '': Home,
  'the-diag': TheDiag,
  'mintify': Mintify,
  'roamio': Roamio,
  'seed-library': SeedLibrary,
  'courts-audit': CourtsAudit,
  'chore-tracker': ChoreTracker,
  'layout-demo': LayoutDemo,
  'about': About,
  'resume': Resume,
  'audit': AccessibilityAudit,
  'todo': Todo,
  'docs': Docs,
  'blog': Blog,
  'blog-editor': BlogEditor,
}

// Reads the URL path and normalizes it into a route key. Strips leading and
// trailing slashes so '/seed-library' → 'seed-library' and '/' → '' (home).
// Sub-paths like 'docs/components/lightbox' are preserved as-is; the lookup
// below falls back to the first segment if the full path isn't registered.
function getRoute() {
  return window.location.pathname.replace(/^\/+/, '').replace(/\/+$/, '')
}

// Backward compatibility for the period when this app used hash routing.
// If a visitor arrives with a URL like example.com/#/seed-library (an old
// bookmark or a shared link from before the migration), this rewrites the
// URL in place using history.replaceState so the SPA can route normally
// from window.location.pathname. replaceState (not pushState) means there's
// no extra history entry to break the browser back button.
function migrateLegacyHash() {
  if (typeof window === 'undefined') return null
  const h = window.location.hash
  if (h.startsWith('#/')) {
    const path = h.replace(/^#\/?/, '')
    const target = '/' + path + window.location.search
    window.history.replaceState(null, '', target)
    return path
  }
  return null
}

// Imperatively sets a meta tag in <head>. Creates the tag if it doesn't
// exist yet (first navigation), reuses it on subsequent navigations.
// `attr` is either 'name' (standard meta) or 'property' (Open Graph).
// The two namespaces use different attribute names in HTML.
function setMeta(key, value, attr = 'name') {
  if (value == null || value === '') return
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attr, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', value)
}

// Converts a path or full URL into an absolute URL. Open Graph image
// crawlers (Facebook, LinkedIn, iMessage) require absolute URLs for og:image.
// Passes through anything that already starts with http(s).
function absoluteUrl(path) {
  if (!path) return path
  if (/^https?:\/\//.test(path)) return path
  const sep = path.startsWith('/') ? '' : '/'
  return `${window.location.origin}${sep}${path}`
}

// --- Card thumbnail <-> case study image ---------------------------------
// Going from the home page to a case study (or back), the card's picture
// and the case study's opening picture are the same image. For that one
// navigation both get the same view-transition-name, and the browser moves
// and reshapes one into the other (the CSS is at the end of layout.css).

const SHARED_IMAGE_NAME = 'hero-image'
// What a large card lays over its image (the label, title and buttons)
// gets its own name for the same navigation. Left in the page's picture it
// would be drawn under the travelling image and pop back on top when the
// image lands; on its own layer it stays above the image the whole way.
const CARD_CONTENT_NAME = 'card-content'

// Plain swap instead when the browser has no view transitions or the
// visitor asked for reduced motion.
function canMorph() {
  return (
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

// On screen right now? An image scrolled out of view would fly in from
// (or out to) nowhere, so it doesn't take part.
function onScreen(el) {
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight
}

const heroImage = () => document.querySelector('.hero-frame img')

// The home page card for a case study is the card holding a link to it.
function cardImage(id) {
  for (const link of document.querySelectorAll(`a[href="/${id}"]`)) {
    const img = link.closest('.work-card, .more-card')?.querySelector('.work-thumb img')
    if (img) return img
  }
  return null
}

// The content a card lays over this image, if it does: only the large
// cards, and only in the layout where the image fills the card (devices
// with a mouse). In the stacked layout nothing covers the image.
function cardOverlay(img) {
  const card = img?.closest('.work-card')
  if (!card) return null
  const thumb = card.querySelector('.work-thumb')
  const body = card.querySelector('.work-body')
  return thumb && body && getComputedStyle(thumb).position === 'absolute' ? body : null
}

// The image the page being left shares with the page being opened: the one
// in the page now, and how to find its counterpart once the new page is up.
// null when the two pages share none (anything but home <-> a case study).
// Either image can be missing: the WCAG Audit has none.
function sharedImage(from, to) {
  const isCaseStudy = (id) => CASE_STUDIES.some((c) => c.id === id)
  if (from === '' && isCaseStudy(to)) return { leaving: cardImage(to), arriving: heroImage }
  if (to === '' && isCaseStudy(from)) return { leaving: heroImage(), arriving: () => cardImage(from) }
  return null
}

export default function App() {
  // useState's lazy initializer (the arrow function form) runs only on the
  // first render. On the very first mount we check for a legacy hash URL
  // and rewrite it to a clean path before reading the route. Without the
  // lazy form, this would run on every render and re-trigger the migration.
  const [route, setRoute] = useState(() => {
    const migrated = migrateLegacyHash()
    return migrated !== null ? migrated : getRoute()
  })

  // The route on screen, for handlers that are registered once and so can't
  // read the state. On back/forward the URL has already changed by the time
  // we hear about it, so this is the only record of the page being left.
  const routeRef = useRef(route)

  // Where the home page was scrolled to when it was last left, so coming
  // back from a case study lands on the same card.
  const homeScroll = useRef(0)

  // Shows a route. Every navigation ends here.
  //
  // Scroll: a new page opens at the top. The home page reopens where it
  // was left when you return to it with back/forward, or from a case
  // study by any link, so the card you opened is where you left it.
  //
  // Between the home page and a case study the swap runs inside a view
  // transition: the pages cross-fade and, when the image they share is on
  // screen at both ends (see sharedImage), it travels from one to the
  // other.
  function showRoute(next, { traversal = false } = {}) {
    const from = routeRef.current
    routeRef.current = next
    if (from === '') homeScroll.current = window.scrollY
    const shared = sharedImage(from, next)
    const top = next === '' && (traversal || shared) ? homeScroll.current : 0
    // flushSync: the new page has to be in the document before we scroll
    // it, and before the browser takes its picture of it.
    const swap = () => {
      flushSync(() => setRoute(next))
      window.scrollTo({ top, behavior: 'instant' })
    }
    if (!shared || !canMorph()) {
      swap()
      return
    }
    const leaving = onScreen(shared.leaving) ? shared.leaving : null
    const leavingOverlay = cardOverlay(leaving)
    if (leaving) leaving.style.viewTransitionName = SHARED_IMAGE_NAME
    if (leavingOverlay) leavingOverlay.style.viewTransitionName = CARD_CONTENT_NAME
    const named = []
    const transition = document.startViewTransition(() => {
      // The browser has its picture of the old page; a name may only be
      // on one element at a time, so take them off before the new page is up.
      if (leaving) leaving.style.viewTransitionName = ''
      if (leavingOverlay) leavingOverlay.style.viewTransitionName = ''
      swap()
      const img = leaving && shared.arriving()
      if (!onScreen(img)) return
      img.style.viewTransitionName = SHARED_IMAGE_NAME
      named.push(img)
      const overlay = cardOverlay(img)
      if (overlay) {
        overlay.style.viewTransitionName = CARD_CONTENT_NAME
        named.push(overlay)
      }
    })
    transition.finished.finally(() => {
      for (const el of named) el.style.viewTransitionName = ''
    })
  }

  // popstate fires when the user uses the browser back/forward buttons.
  // It does NOT fire for our own pushState calls in the click handler.
  // We update React state directly there. The empty dep array means we
  // register the listener once and tear it down on unmount.
  useEffect(() => {
    // We place the scroll ourselves (see showRoute); left on, the browser's
    // own restoring runs after ours and lands somewhere else.
    window.history.scrollRestoration = 'manual'
    const onPop = () => showRoute(getRoute(), { traversal: true })
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // SPA navigation via global click interception. The single delegated
  // listener on document is preferred over wrapping every <a> in a custom
  // Link component because plain <a href> elements already give us native
  // semantics (middle-click, right-click "open in new tab", focus styles,
  // copy link address). We only override the default for a narrow case:
  // plain left-clicks on same-origin links that aren't opting out via
  // target or download. Anything else falls through to the browser.
  useEffect(() => {
    const onClick = (e) => {
      // Anything other than primary left mouse button: skip.
      if (e.button !== 0) return
      // Modifier keys mean the user wants the browser default (new tab,
      // new window, save target, etc.), so don't intercept.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      // Something else already handled this event (e.g. a button inside
      // a link). Don't double-handle.
      if (e.defaultPrevented) return
      // .closest() walks up the DOM tree to find the nearest <a> ancestor,
      // so clicks on <span>s or <img>s inside a link still navigate.
      const a = e.target.closest('a')
      if (!a) return
      // target="_blank" or any framed target: respect the author's intent.
      if (a.target && a.target !== '' && a.target !== '_self') return
      // download attribute means the browser handles it as a file download.
      if (a.hasAttribute('download')) return
      const href = a.getAttribute('href')
      if (!href) return
      // External (http://, https://), protocols (mailto:, tel:), or in-page
      // anchors (#section): let the browser handle natively.
      if (/^([a-z]+:|\/\/|#)/i.test(href)) return
      // Cross-origin same-window navigation: not our SPA's concern.
      if (a.origin !== window.location.origin) return

      // Past all the bailouts. This is a same-origin SPA navigation.
      e.preventDefault()
      const target = a.pathname + a.search + a.hash
      // Clicking the link to the current page is a no-op; don't push a
      // duplicate history entry.
      if (target === window.location.pathname + window.location.search + window.location.hash) return
      // Give any interested component a chance to veto the navigation.
      // The blog editor uses this to prompt for confirmation when the
      // form has unsaved changes. The event is cancelable; calling
      // preventDefault() on it aborts the navigation entirely.
      const navEv = new CustomEvent('spa-nav-attempt', { cancelable: true })
      window.dispatchEvent(navEv)
      if (navEv.defaultPrevented) return
      window.history.pushState(null, '', target)
      showRoute(getRoute())
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  // This effect is the canonical place where per-route side effects happen.
  // It runs on every route change because of the [route] dep array, so:
  //   - document.title updates so the browser tab name follows navigation
  //   - meta tags update for SEO, link previews, robots directive
  //   - GA4 receives a page_view event with the new path
  // Note: in dev mode <StrictMode> double-mounts effects, so you'll see
  // two page_view events per navigation in dev. Production runs once.
  useEffect(() => {
    const { title, description, image, noindex } = metaForRoute(route)
    const imageUrl = absoluteUrl(image)

    document.title = title

    setMeta('description', description, 'name')
    setMeta('og:title', title, 'property')
    setMeta('og:description', description, 'property')
    setMeta('og:image', imageUrl, 'property')
    setMeta('og:url', window.location.href, 'property')
    setMeta('twitter:title', title, 'name')
    setMeta('twitter:description', description, 'name')
    setMeta('twitter:image', imageUrl, 'name')
    setMeta('robots', noindex ? 'noindex, nofollow' : 'index, follow', 'name')

    // window.gtag is the global function injected by the Google Analytics
    // gtag.js script tag in index.html. The script is async, so it might
    // not be loaded yet on the very first render. The typeof guard avoids
    // a ReferenceError in that case. The script also might be blocked by
    // an ad blocker; same guard handles that.
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_title: title,
        page_path: `/${route}`,
        page_location: window.location.href,
      })
    }
  }, [route])

  // Pages call this onHome prop when they need to navigate back to the home
  // page programmatically (e.g. the navbar logo). It's passed as a prop
  // because the pages live inside <Page /> below and would otherwise have
  // to read window.history themselves. Passing a function down is cleaner.
  // The early return avoids pushing a duplicate history entry when already
  // on the home page.
  function goHome() {
    if (window.location.pathname === '/') return
    window.history.pushState(null, '', '/')
    showRoute('')
  }

  // Two-step route resolution: try the exact path first, then fall back to
  // the first segment. This is what makes Docs.jsx work as a sub-router.
  // Any path starting with 'docs/' resolves to the Docs page, which then
  // reads its own sub-path internally. Final fallback is Home, so an
  // unknown route quietly displays the home page instead of throwing.
  const Page = ROUTES[route] ?? ROUTES[route.split('/')[0]] ?? Home

  // Preload every case study hero image, no matter which route is active.
  // The hidden, zero-size <img> tags below trigger the browser to fetch
  // and decode each image off-screen so the first visit to any case study
  // already has its hero in memory. This trades a small upfront network
  // cost for a much snappier perceived load when the user opens a case study.
  const heroPreloads = CASE_STUDIES.filter((c) => c.heroImage)

  return (
    <>
      {/* Home gets called without the onHome / route props because it's
          the root destination. It doesn't need to navigate home, and its
          children don't need to know the route. Every other page receives
          both: onHome for the navbar logo's click, and route for components
          like Docs that need to derive their sub-path from it. */}
      {Page === Home ? (
        <Home />
      ) : (
        <Page onHome={goHome} route={route} />
      )}
      {/* The hero preloader. aria-hidden plus zero dimensions plus
          pointer-events:none means the images are invisible, untabbable,
          and undiscoverable to assistive tech. loading="eager" overrides
          any browser default of lazy-loading so the preload actually
          happens immediately. decoding="async" tells the browser it can
          decode these in a background thread without blocking layout. */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        {heroPreloads.map((c) => (
          <img
            key={c.id}
            src={c.heroImage}
            alt=""
            loading="eager"
            decoding="async"
          />
        ))}
      </div>
    </>
  )
}
