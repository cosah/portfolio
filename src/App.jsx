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

// A case study's hero image. When a phone with a video lies over it
// (HeroVideo), the whole frame travels, so the phone comes and goes with
// the image.
function heroImage() {
  const frame = document.querySelector('.hero-frame')
  if (!frame) return null
  return frame.querySelector('.hero-video') ? frame : frame.querySelector('.zoom-trigger img')
}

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

// --- About, Blog and Resume slide down over the page --------------------
// These three open like a sheet pulled down from the top of the screen,
// header included, and slide back up when you leave them. Which way a
// navigation moves:
//
//   'down'  a link to one of them; forward onto one; back onto one from
//           the home page
//   'up'    leaving one for the home page (any way), or leaving one with
//           back (the page it covered is underneath, where you left it)
//   null    everything else, and moving between Blog and one of its posts
//
// The motion itself is in layout.css (html.sheet-down / html.sheet-up).
const SHEETS = new Set(['about', 'blog', 'resume'])

function sheetSlide(from, next, traversal) {
  const isChild = (page, parent) => page.startsWith(`${parent}/`)
  if (SHEETS.has(next)) {
    if (isChild(from, next)) return null
    if (traversal === 'back') {
      if (SHEETS.has(from)) return 'up'
      return from === '' ? 'down' : null
    }
    return 'down'
  }
  if (SHEETS.has(from)) {
    if (isChild(next, from)) return null
    if (next === '' || traversal === 'back') return 'up'
  }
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
  // back to it lands on the same card.
  const homeScroll = useRef(0)

  // History entries are numbered (history.state.idx), which is how back is
  // told from forward, and each entry's scroll position is kept so back
  // and forward return to where you were.
  const historyIndex = useRef(0)
  const scrollByEntry = useRef(new Map())
  // The slide in progress, so a finished one doesn't clear the class of
  // the one that interrupted it.
  const slideInProgress = useRef(null)
  // The move in progress, slide or image, so a press can end it.
  const moveInProgress = useRef(null)

  // While a page is moving the browser shows pictures of it, and a press
  // lands on <html>, not on what's under the pointer. So a press ends the
  // move at once and its click is passed on to whatever is there: no link
  // or button is dead while pages move.
  useEffect(() => {
    const root = document.documentElement
    let passClick = false
    const onPointerDown = () => {
      passClick = Boolean(moveInProgress.current)
      moveInProgress.current?.skipTransition()
    }
    const onClick = (e) => {
      if (!passClick) return
      passClick = false
      if (e.target !== root) return
      const under = document.elementFromPoint(e.clientX, e.clientY)
      if (!under || under === root) return
      under.dispatchEvent(new MouseEvent('click', {
        bubbles: true, cancelable: true, composed: true, view: window,
        clientX: e.clientX, clientY: e.clientY, button: e.button,
        metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey,
      }))
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  // Remembers a move until it ends.
  function trackMove(transition) {
    moveInProgress.current = transition
    transition.finished.finally(() => {
      if (moveInProgress.current === transition) moveInProgress.current = null
    })
  }

  // Shows a route. Every navigation ends here.
  //   traversal: 'back' or 'forward' for the browser's buttons, null for a link
  //   index: the history entry being shown
  //
  // Scroll: a link opens the page at the top; back and forward return to
  // where that entry was left. The home page also reopens where it was
  // left when a link takes you to it from a case study or from About,
  // Blog or Resume, so the card you opened is where you left it.
  //
  // Motion: About, Blog and Resume slide down from the top and back up
  // (see sheetSlide). Between the home page and a case study the pages
  // cross-fade and, when the image they share is on screen at both ends
  // (see sharedImage), it travels from one to the other. Anything else
  // swaps at once, as does everything when the browser has no view
  // transitions or the visitor asked for reduced motion.
  function showRoute(next, { traversal = null, index = historyIndex.current } = {}) {
    const from = routeRef.current
    routeRef.current = next
    scrollByEntry.current.set(historyIndex.current, window.scrollY)
    historyIndex.current = index
    if (from === '') homeScroll.current = window.scrollY

    const shared = sharedImage(from, next)
    const slide = sheetSlide(from, next, traversal)
    let top = 0
    if (traversal) top = scrollByEntry.current.get(index) ?? (next === '' ? homeScroll.current : 0)
    else if (next === '' && (shared || SHEETS.has(from))) top = homeScroll.current

    // flushSync: the new page has to be in the document before we scroll
    // it, and before the browser takes its picture of it.
    const swap = () => {
      flushSync(() => setRoute(next))
      window.scrollTo({ top, behavior: 'instant' })
    }
    const root = document.documentElement
    root.classList.remove('sheet-down', 'sheet-up')
    if (!canMorph() || (!slide && !shared)) {
      swap()
      return
    }

    if (slide) {
      const cls = `sheet-${slide}`
      root.classList.add(cls)
      const transition = document.startViewTransition(swap)
      slideInProgress.current = transition
      trackMove(transition)
      transition.finished.finally(() => {
        if (slideInProgress.current === transition) root.classList.remove(cls)
      })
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
    trackMove(transition)
    transition.finished.finally(() => {
      for (const el of named) el.style.viewTransitionName = ''
    })
  }

  // Adds a history entry for a path and shows it. Links and goHome use this.
  function pushRoute(target) {
    const index = historyIndex.current + 1
    window.history.pushState({ idx: index }, '', target)
    showRoute(getRoute(), { index })
  }

  // popstate fires when the user uses the browser back/forward buttons.
  // It does NOT fire for our own pushState calls in the click handler.
  // We update React state directly there. The empty dep array means we
  // register the listener once and tear it down on unmount.
  useEffect(() => {
    // We place the scroll ourselves (see showRoute); left on, the browser's
    // own restoring runs after ours and lands somewhere else.
    window.history.scrollRestoration = 'manual'
    // Number the entry we started on (a reload keeps its number).
    const startIndex = window.history.state?.idx
    if (typeof startIndex === 'number') {
      historyIndex.current = startIndex
    } else {
      window.history.replaceState({ ...window.history.state, idx: 0 }, '')
    }
    const onPop = () => {
      // An entry with no number was added by something else; call it back.
      const stamped = window.history.state?.idx
      const index = typeof stamped === 'number' ? stamped : Math.max(0, historyIndex.current - 1)
      const traversal = index > historyIndex.current ? 'forward' : 'back'
      showRoute(getRoute(), { traversal, index })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // showRoute only reads refs and the state setter, so the copy from the
    // first render is as good as any later one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      pushRoute(target)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
    // pushRoute only reads refs and the state setter, so the copy from the
    // first render is as good as any later one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    pushRoute('/')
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
