// routeMeta.js holds everything the site knows about a route's title,
// description, share image, and robots directive. Two callers use it:
//
//   - App.jsx, which updates <head> on every client-side navigation
//   - scripts/spa-fallback.mjs, which at build time writes one static HTML
//     file per route with the same values baked in, so link previews and
//     crawlers that don't run JavaScript get the right page (and a 200)
//
// Keep it free of React and of anything that touches window or document:
// the build script loads it in Node.

import { CASE_STUDIES } from './caseStudies'
import { DOCS_FLAT, findDocsPage } from './docsNav'
import { POSTS, findPost } from './blog'

// Default Open Graph share image for any route without its own (case study
// heroes and blog post heroes replace it). It's a screenshot of the home
// page, kept in public/ so index.html can reference the same file for
// crawlers that don't run JavaScript (LinkedIn, iMessage, Slack).
export const DEFAULT_SHARE_IMAGE = '/share-home.jpg'


export const SITE_NAME = "Anthony Shephard's Portfolio"
const DEFAULT_DESCRIPTION = "Case studies and live builds in product design, project management, and UX research by Anthony Shephard. Real clients, real usability tests, and working apps you can open."

// Static page titles. Case studies aren't listed here, they get their
// titles from CASE_STUDIES.title inside titleForRoute. Sub-paths under docs
// also fall through to docs-specific handling.
export const STATIC_TITLES = {
  '': SITE_NAME,
  resume: 'Resume',
  about: 'About',
  audit: 'Accessibility Audit',
  todo: 'Todo',
  'layout-demo': 'Layout Demo',
  docs: 'Docs',
  blog: 'Blog',
  'blog-editor': 'Blog editor',
}

// Per-route meta descriptions. Used for <meta name="description">,
// og:description, and twitter:description. Case studies inherit from
// CASE_STUDIES.subtitle so we don't duplicate copy.
const PAGE_DESCRIPTIONS = {
  '': DEFAULT_DESCRIPTION,
  resume: "Anthony Shephard's resume. Master of Science in Information student (User Centered Agile Development) at the University of Michigan, graduating May 2027, after a Bachelor of Science in Information. PM, UX, research, and design.",
  about: "Anthony Shephard off the clock. Origins, current obsessions, a few opinions worth defending, and the tools I work with daily.",
  audit: "Internal accessibility audit of this portfolio site. WCAG 2.1 AA, self-review.",
  todo: "Internal open todos: content, accessibility, performance, engineering.",
  'layout-demo': "Internal layout demo for the symmetric content-column system.",
  docs: "Documentation for this portfolio repository. Architecture, design system, patterns, and every reusable component.",
  blog: "Short notes from Anthony Shephard. Building, reading, cooking, and the occasional opinion.",
  'blog-editor': "Internal dev-only blog editor.",
}

// Routes in this set get a noindex/nofollow robots meta tag and are also
// listed as Disallow entries in public/robots.txt. They're reachable by URL
// (useful for sharing with reviewers) but excluded from search indexing.
export const INTERNAL_ROUTES = new Set(['audit', 'todo', 'layout-demo', 'blog-editor'])

// Builds the browser tab title for a given route. Sub-paths under /docs
// (e.g. 'docs/components/lightbox') are unpacked here so each sub-page
// gets a meaningful title like "Lightbox · Docs · Anthony Shephard's Portfolio".
export function titleForRoute(routeKey) {
  if (routeKey === 'docs' || routeKey.startsWith('docs/')) {
    const subPath = routeKey === 'docs' ? '' : routeKey.slice('docs/'.length)
    const page = findDocsPage(subPath)
    const docsTitle = page ? `${page.title} · Docs` : 'Docs'
    return `${docsTitle} · ${SITE_NAME}`
  }
  // Blog sub-paths: '/blog/welcome' becomes "Welcome to the blog · Blog · ...".
  if (routeKey.startsWith('blog/')) {
    const slug = routeKey.slice('blog/'.length)
    const post = findPost(slug)
    const blogTitle = post ? `${post.title} · Blog` : 'Blog'
    return `${blogTitle} · ${SITE_NAME}`
  }
  if (routeKey in STATIC_TITLES) {
    const v = STATIC_TITLES[routeKey]
    return v === SITE_NAME ? v : `${v} · ${SITE_NAME}`
  }
  // If it's not in STATIC_TITLES, check CASE_STUDIES; case study pages
  // use their own title from the data file (pageTitle when the card's
  // title is a short form of it).
  const cs = CASE_STUDIES.find((c) => c.id === routeKey)
  return cs ? `${cs.pageTitle ?? cs.title} · ${SITE_NAME}` : SITE_NAME
}

// Aggregates everything the meta-tag useEffect needs in one object. Fallback
// order for description: case study subtitle → exact-path description →
// route-root description (so 'docs/anything' inherits the docs description) →
// site default. Same for noindex: sub-paths inherit from their parent.
export function metaForRoute(routeKey) {
  const cs = CASE_STUDIES.find((c) => c.id === routeKey)
  const routeRoot = routeKey.split('/')[0]
  // Blog post lookup: when the route is 'blog/<slug>', pull the post and
  // use its excerpt as the description, its title in the meta tags, and
  // its hero image as the og:image when one is set.
  const post = routeKey.startsWith('blog/')
    ? findPost(routeKey.slice('blog/'.length))
    : null
  return {
    title: titleForRoute(routeKey),
    description:
      post?.excerpt ||
      cs?.subtitle ||
      PAGE_DESCRIPTIONS[routeKey] ||
      PAGE_DESCRIPTIONS[routeRoot] ||
      DEFAULT_DESCRIPTION,
    image: post?.heroImage || cs?.heroImage || DEFAULT_SHARE_IMAGE,
    noindex: INTERNAL_ROUTES.has(routeKey) || INTERNAL_ROUTES.has(routeRoot),
  }
}

// Every address the site answers at, as route keys ('' is home). The build
// script writes one HTML file for each. Drafts are left out: POSTS only
// includes them in dev, and the script filters again to be safe.
export function allRouteKeys() {
  return [
    ...Object.keys(STATIC_TITLES),
    ...CASE_STUDIES.map((c) => c.id),
    ...DOCS_FLAT.filter((d) => d.path).map((d) => `docs/${d.path}`),
    ...POSTS.filter((p) => !p.draft).map((p) => `blog/${p.slug}`),
  ]
}
