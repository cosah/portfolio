// Home is the landing page. It shows the site eyebrow, a one-line value
// prop, a meta panel with role/school/program/year, and then the work:
// case studies (src/data/caseStudies.js) and projects (src/data/projects.js)
// merged and sorted newest first. Items marked `featured` get the large
// cards; the rest get smaller cards under "More work". Every card action
// is a real anchor (or a button for Lightbox previews) so middle-click and
// "open in new tab" work natively.

import { useEffect, useRef, useState } from 'react'
import { CASE_STUDIES } from '../data/caseStudies'
import { PROJECTS } from '../data/projects'
import Navbar from '../components/Navbar'
import Lightbox from '../components/Lightbox'
import CursorGrid from '../components/CursorGrid'

// Normalize both data sources into one card shape. Projects come first so
// that, when two items share a sortDate month, the project wins the tie.
// Array.prototype.sort is stable, so ties otherwise keep data-file order.
const WORK = [
  ...PROJECTS.map((p) => ({ ...p, key: p.id })),
  ...CASE_STUDIES.map((c) => ({
    key: c.id,
    title: c.title,
    eyebrow: c.eyebrow,
    term: c.term,
    sortDate: c.sortDate,
    description: c.subtitle,
    short: c.short,
    featured: c.featured,
    tags: c.tags,
    award: c.award,
    thumb: c.cardImage || c.heroImage,
    thumbPosition: c.cardImagePosition,
    thumbFit: c.cardImageFit,
    cardText: c.cardText,
    links: c.links,
  })),
].sort((a, b) => b.sortDate.localeCompare(a.sortDate))
const FEATURED = WORK.filter((w) => w.featured)
const MORE = WORK.filter((w) => !w.featured)

// Internal routes start with "/" and stay in the SPA. Everything else is
// an external deployment, prototype, or repo and opens in a new tab.
function isExternal(href) {
  return !href.startsWith('/')
}
function externalProps(href) {
  return isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}
}

// The thumbnail is decorative and not a link: cards point to different
// kinds of places (case study, live app, preview), so every action is an
// explicit, labeled button instead. Hidden from screen readers since the
// title and buttons carry meaning.
function Thumb({ item }) {
  const cls = `work-thumb${item.panel ? ' is-panel' : ''}${item.cardText ? ' is-text' : ''}`
  return (
    <div className={cls} aria-hidden="true">
      {item.cardText ? (
        <span className="work-thumb-text">
          <span className="big">{item.cardText.big}</span>
          <span className="small">{item.cardText.small}</span>
        </span>
      ) : (
        <img
          src={item.thumb}
          alt=""
          loading="lazy"
          style={{ objectPosition: item.thumbPosition, objectFit: item.thumbFit }}
        />
      )}
    </div>
  )
}

// A card's buttons. `linkClass` is "work-link" on the large cards and
// "more-link" on the small ones; both get "is-primary" on the filled one.
function CardLinks({ item, linkClass, onPreview }) {
  return (
    <div className={`${linkClass}s`}>
      {item.links.map((link, i) => {
        // The first link is primary (filled) unless it's an internal
        // case-study link. Those are always outline, so gold fill
        // consistently means "open the thing".
        const primary = i === 0 && (link.preview || isExternal(link.href))
        const cls = `${linkClass}${primary ? ' is-primary' : ''}`
        if (link.preview) {
          return (
            <button key={link.label} type="button" className={cls} onClick={() => onPreview(item.key)}>
              {link.label} <span aria-hidden="true">⤢</span>
            </button>
          )
        }
        const external = isExternal(link.href)
        return (
          <a key={link.label} className={cls} href={link.href} {...externalProps(link.href)}>
            {link.label}{' '}
            <span aria-hidden="true">{external ? '↗' : '→'}</span>
            {/* Names the card in each link so a screen reader's links list
                reads "Open app, NoteTube" rather than five identical
                "Open app" entries. */}
            <span className="sr-only">, {item.title}{external ? ' (opens in a new tab)' : ''}</span>
          </a>
        )
      })}
    </div>
  )
}

// Static meta data for the right side of the home header. Anything that
// changes (year, program) gets edited here, not deep inside JSX.
const HOME_META = [
  { label: 'Role', value: 'PM, UX, Research, AI builder' },
  { label: 'School', value: 'University of Michigan' },
  { label: 'Program', value: 'Master of Science in Information' },
  { label: 'Track', value: 'User Centered Agile Development' },
  { label: 'Graduating', value: 'May 2027' },
]

// A featured card. On devices that can hover, the card is the image: the
// label sits at the top, and the title and buttons at the bottom. On hover
// the title rises and the description and tags open under it (see the
// image-card block in index.css). Everything stays in the page for screen
// readers.
//
// Hover has two delays, so it is timed here and not in CSS: the card opens
// 0.15s after the mouse arrives and closes 0.8s after it leaves. Timers
// (rather than CSS transition delays) mean a card that has started to
// open always finishes opening before it closes; a delay in CSS would
// freeze it half-open. Only one card is open at a time: opening one
// closes any that is still waiting out its 0.8s.
const OPEN_DELAY_MS = 150
const CLOSE_DELAY_MS = 800
let closeOpenCard = null

function FeaturedCard({ item, onPreview }) {
  const [open, setOpen] = useState(false)
  const hoverTimer = useRef(0)
  const close = useRef(() => {})
  useEffect(() => {
    close.current = () => {
      window.clearTimeout(hoverTimer.current)
      setOpen(false)
    }
    return () => {
      window.clearTimeout(hoverTimer.current)
      if (closeOpenCard === close.current) closeOpenCard = null
    }
  }, [])
  const onMouseEnter = () => {
    window.clearTimeout(hoverTimer.current)
    hoverTimer.current = window.setTimeout(() => {
      if (closeOpenCard && closeOpenCard !== close.current) closeOpenCard()
      closeOpenCard = close.current
      setOpen(true)
    }, OPEN_DELAY_MS)
  }
  const onMouseLeave = () => {
    window.clearTimeout(hoverTimer.current)
    hoverTimer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY_MS)
  }

  // The description is always laid out, so the card never changes size on
  // hover. At rest the title is moved down over it by the description's
  // height, which CSS can't know, so it's measured here and passed as
  // --reveal-h.
  const revealRef = useRef(null)
  const [revealHeight, setRevealHeight] = useState(0)
  useEffect(() => {
    const el = revealRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => setRevealHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <li
      className={`work-card${open ? ' is-open' : ''}`}
      style={{ '--reveal-h': `${revealHeight}px` }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <Thumb item={item} />

      <div className="work-body">
        <p className="work-card-eyebrow">
          {item.eyebrow} <span className="work-term">{item.term}</span>
        </p>
        <div className="work-foot">
          <h2 className="work-title">{item.title}</h2>
          <div className="work-reveal" ref={revealRef}>
            {/* Two lengths, one shown at a time by CSS: the full text in
                the stacked layout, the short one over the image.
                display: none also hides the other from screen readers, so
                nothing is read twice. */}
            <p className={`work-desc${item.short ? ' has-short' : ''}`}>{item.description}</p>
            {item.short && <p className="work-desc is-short">{item.short}</p>}
            <ul className="work-tags" aria-label="Skills and tools">
              {item.tags.map((tag) => (
                <li key={tag} className="work-tag">{tag}</li>
              ))}
              {/* Optional award marker. Only the Seed Library case study
                  has one right now (UMSI Expo Pathway Award). */}
              {item.award && <li className="work-award">★ {item.award}</li>}
            </ul>
          </div>
          <CardLinks item={item} linkClass="work-link" onPreview={onPreview} />
        </div>
      </div>
    </li>
  )
}

export default function Home() {
  // Only one Lightbox preview can be open at a time, so the open card's key
  // is the state. Used by cards with no public URL (the e-ink calendar).
  const [previewKey, setPreviewKey] = useState(null)
  const previewItem = WORK.find((w) => w.key === previewKey)

  // The cursor grid is confined to the hero's text area: from the left
  // edge to the meta panel's divider line, and down to the hero's bottom
  // rule. When the meta panel stacks under the text (narrow windows), it
  // stops at the top of the panel instead.
  const headerRef = useRef(null)
  const metaRef = useRef(null)
  const heroGridRegion = () => {
    const header = headerRef.current
    if (!header) return null
    const h = header.getBoundingClientRect()
    const region = { left: 0, top: h.top, right: document.documentElement.clientWidth, bottom: h.bottom - 1 }
    const meta = metaRef.current?.getBoundingClientRect()
    if (meta) {
      if (meta.left > h.left + h.width / 2) region.right = meta.left
      else region.bottom = meta.top
    }
    return region
  }

  return (
    <div className="home-page">
      {/* Decorative gridline reveal around the cursor, confined to the
          hero. Sits behind all content (see .cursor-grid in index.css). */}
      <CursorGrid getRegion={heroGridRegion} />
      {/* Skip link is the first focusable element. Keyboard users hitting
          Tab once on page load land here, can press Enter, and jump
          straight to the work list. WCAG 2.4.1. */}
      <a href="#work" className="skip-link">Skip to work</a>

      {/* hideProgress because the home page is short enough that the
          progress bar wouldn't move meaningfully. crumbOverride suppresses
          the "work / [slug]" default and replaces it with "Home". */}
      <Navbar crumbOverride="Home" hideProgress />

      <header className="home-header" ref={headerRef}>
        <div>
          <h1>
            Anthony Shephard.
            <br/>
            <em>Product designer.</em>
          </h1>
          <p>Case studies and builds in product design, project management, and UX research. Most come from real clients and real usability tests, and several are live apps you can open. I build with AI coding agents and check their work against acceptance criteria and automated tests.</p>
        </div>
        <div className="home-meta" ref={metaRef}>
          {HOME_META.map(({ label, value }) => (
            <div key={label} className="row">
              <span>{label.toLowerCase()}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </header>

      <main id="work" className="work-section">
        <p className="work-eyebrow"><span className="num">01</span> · Selected work</p>
        {/* Newest first. To change the order, change sortDate in the data
            files rather than reordering arrays. To move a card between the
            two grids, set or remove `featured` there. */}
        <ul className="work-grid">
          {FEATURED.map((item) => (
            <FeaturedCard key={item.key} item={item} onPreview={setPreviewKey} />
          ))}
        </ul>

        {MORE.length > 0 && (
          <>
            <p className="work-eyebrow more-eyebrow"><span className="num">02</span> · More work</p>
            <ul className="more-grid">
              {MORE.map((item) => (
                <li key={item.key} className="more-card">
                  <Thumb item={item} />
                  <div className="more-body">
                    <p className="more-card-eyebrow">{item.term}</p>
                    <h2 className="more-title">{item.title}</h2>
                    <CardLinks item={item} linkClass="more-link" onPreview={setPreviewKey} />
                    <p className="more-desc">{item.short || item.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      <footer className="home-footer">
        <span className="end-marker">end of index · anthony.shephard</span>
        {/* HTML entity for the smiling face emoji. Same visual as the
            literal emoji character but avoids relying on file encoding. */}
        <span>thanks for visiting &#x1F604;</span>
      </footer>

      <Lightbox
        isOpen={Boolean(previewItem)}
        onClose={() => setPreviewKey(null)}
        src={previewItem?.thumb}
        alt={previewItem?.thumbAlt}
        label={previewItem?.preview?.label}
      />
    </div>
  )
}
