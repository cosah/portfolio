import seedSiteHero from '../assets/projects/seed-library-site.jpg'
import mintifyHero from '../assets/mintify-hero-poster.png'
import roamioHero from '../assets/roamio-homepage.png'
import diagHero from '../assets/diag-hero.png'
import choreHero from '../assets/chore-tracker/hero.jpg'

// Case studies. Array order drives the Navbar dropdown and the prev/next
// links in CaseStudyFooter. The home page list is sorted by `sortDate`
// instead, and mixes these in with src/data/projects.js.
//
// Home card fields:
//   - term: shown after the eyebrow ("Fall 2025").
//   - sortDate: 'YYYY-MM' the work ended. Home sorts newest first. Ties
//     keep array order.
//   - links: card buttons, left to right. Any live site or prototype goes
//     first and is the primary (filled) button. The case study link goes
//     last and is always styled as a secondary (outline) button, even
//     when it's the only one, so gold fill always means "open the thing".
//   - cardImage: optional thumbnail override. Defaults to heroImage, which
//     stays the og:image and preload target.
//   - cardImagePosition / cardImageFit: optional object-position /
//     object-fit for the thumbnail.
//   - cardText: optional type-only thumbnail for case studies without a
//     usable image.
//   - featured: true puts the card in the large grid at the top of the home
//     page. Everything else gets a smaller card under "More work".
//   - short: optional one or two sentence version of the subtitle, result
//     first. Shown where space is tight: over a featured card's image on
//     hover, and on the smaller cards. Falls back to the subtitle.
export const CASE_STUDIES = [
  {
    id: 'seed-library',
    title: 'University of Michigan Seed Library',
    eyebrow: 'BSI UX Capstone · Research, Design & Build',
    term: 'Fall 2025 – Summer 2026',
    sortDate: '2026-09',
    subtitle:
      'Redesigning a campus seed distribution system from a 4% completion rate to a connected physical-digital ecosystem, tested with 355 participants across four research methods. After the capstone, I built the site in Next.js with a CMS the library staff can edit.',
    tags: ['Mixed-Methods Research', 'Client Liaison', 'Figma', 'Next.js', 'Directus CMS'],
    short:
      'A redesign of a campus seed library that had a 4% completion rate, tested with 355 participants. I then built the site in Next.js with a CMS the staff can edit.',
    featured: true,
    award: 'UMSI Expo 26 BSI UX Pathway Award',
    heroImage: seedSiteHero,
    links: [
      { label: 'Open site', href: 'https://seed-library-eight.vercel.app/' },
      { label: 'Case study', href: '/seed-library' },
    ],
  },
  {
    id: 'chore-tracker',
    title: 'Shared Chore Tracker',
    eyebrow: 'Team project · Lead developer',
    term: 'Fall 2026',
    sortDate: '2026-12',
    subtitle:
      'A mobile web app where housemates share one chore list and can check who did what. When someone adds a chore, it suggests who should take it, based on each person\'s preferences and open chores. Five of us built it with React, Express, and Postgres in four agile sprints, with just over 1,000 automated tests.',
    short:
      'A mobile web app where housemates share one chore list and can check who did what. Five of us built it in four sprints with AI coding agents, checked by just over 1,000 automated tests.',
    featured: true,
    tags: ['Agile / Jira', 'React', 'Express', 'Postgres', 'AI coding agents'],
    heroImage: choreHero,
    links: [
      { label: 'Open app', href: 'https://si526-team.vercel.app' },
      { label: 'Case study', href: '/chore-tracker' },
    ],
  },
  {
    id: 'mintify',
    title: 'Mintify × Michigan Justice For All',
    eyebrow: 'Mintify Consulting · Project Manager',
    term: 'Fall 2025',
    sortDate: '2025-12',
    subtitle:
      'Led a 10-person student consulting team to redesign Michigan debt court forms for a real government client, coordinating three pods across research, analysis, and design over 15 weeks.',
    featured: true,
    tags: ['10-Person Team', 'Client Relations', 'Form Redesign'],
    heroImage: mintifyHero,
    links: [
      { label: 'Case study', href: '/mintify' },
    ],
  },
  {
    id: 'roamio',
    title: 'Roamio',
    eyebrow: 'Product Design · Customer Discovery',
    term: 'Winter 2026',
    sortDate: '2026-04',
    subtitle:
      'Led the ideation, design, and strategy of a travel marketplace connecting travelers with verified local agents. Owned customer discovery research from scratch: 5 sessions, 10 hypotheses, and a research pivot that changed the product.',
    short:
      'A travel marketplace connecting travelers with verified local agents. I ran customer discovery from scratch: 5 sessions, 10 hypotheses, and a research pivot that changed the product.',
    featured: true,
    tags: ['Hypothesis Testing', 'Two-Sided Marketplace', 'Figma Make'],
    heroImage: roamioHero,
    links: [
      { label: 'Open prototype', href: 'https://www.figma.com/make/8aDzPLod12FLVoPWeNwNGD/Travel-Package-Service-Prototype?fullscreen=1' },
      { label: 'Case study', href: '/roamio' },
    ],
  },
  {
    id: 'the-diag',
    title: 'The Diag',
    eyebrow: 'Advanced UX Design · iOS App Design',
    term: 'Fall 2025',
    sortDate: '2025-12',
    subtitle:
      'A native iOS event discovery app for the University of Michigan, built end-to-end from competitive analysis to usability-tested hi-fi prototype, with full ownership of the Create Event feature.',
    tags: ['Product Strategy', 'Hi-Fi Prototyping', 'Usability Testing'],
    heroImage: diagHero,
    links: [
      { label: 'Open prototype', href: 'https://www.figma.com/proto/GPrbf3nseOkGdO0t5HjXn4/SI-407-Group-Project?node-id=419-11643&starting-point-node-id=419-11643&scaling=scale-down&page-id=377-4356' },
      { label: 'Case study', href: '/the-diag' },
    ],
  },
  {
    id: 'courts-audit',
    title: 'WCAG Audit',
    // The browser tab and link previews keep the full name.
    pageTitle: 'Michigan Courts Accessibility Audit',
    eyebrow: 'Web Development & Accessibility · WCAG 2.1 AA Audit',
    term: 'Fall 2025',
    sortDate: '2025-12',
    subtitle:
      'A WCAG 2.1 AA compliance audit of 7 Michigan Courts pages delivered to a real government client, with full ownership of Site 4 and Presentation Lead for the client-facing findings deck.',
    tags: ['Manual Testing', 'Assistive Tech', 'Government Client'],
    cardText: { big: 'WCAG 2.1 AA', small: '7 pages audited · Michigan Courts' },
    links: [
      { label: 'Case study', href: '/courts-audit' },
    ],
  },
]
