// CaseStudyHero is the top section of every case study page. The kicker,
// title and subtitle sit on the left and the hero image on the right, in
// the same 16:10 frame as the home page cards. The facts ("role: ...")
// run in a row under both. On narrow screens the image comes first.
// A case study with a video gets it in a phone over the image (HeroVideo).

import { useState } from 'react'
import Lightbox from './Lightbox'
import HeroVideo from './HeroVideo'

export default function CaseStudyHero({
  kicker,           // tiny eyebrow above the title
  title,
  titleEmphasis,    // last span of the title rendered as <em> (different color)
  subtitle,
  meta,             // array of {label, value} for the right side meta panel
  heroImage,
  heroImageAlt,
  heroImageContain, // toggle object-fit: contain (vs default cover)
  heroLabel,
  heroVideo,        // { src, startPoster, preview, poster, captions, title, length }: see HeroVideo
}) {
  const [open, setOpen] = useState(false)


  return (
    // aria-labelledby points the section's accessible name at the H1 below.
    <section className="hero" aria-labelledby="case-study-title">
      <div className={`hero-frame${heroImage ? ' has-image' : ''}${heroImage && heroImageContain ? ' contain' : ''}`}>
        {heroImage ? (
          <button
            type="button"
            className="zoom-trigger"
            onClick={() => setOpen(true)}
            aria-label={`Enlarge: ${heroImageAlt || heroLabel || 'hero image'}`}
          >
            <img src={heroImage} alt={heroImageAlt || ''} />
          </button>
        ) : (
          // Draft state: text inside the frame as a label.
          heroLabel && <span aria-hidden="true">[ {heroLabel} ]</span>
        )}
        {heroImage && heroVideo && <HeroVideo {...heroVideo} />}
      </div>
      {heroImage && (
        <Lightbox
          src={heroImage}
          alt={heroImageAlt}
          label={heroImageAlt || heroLabel}
          isOpen={open}
          onClose={() => setOpen(false)}
        />
      )}
      <div className="hero-meta">
        <div className="hero-title-block">
          {kicker && <p className="kicker">{kicker}</p>}
          <h1 id="case-study-title">
            {title}
            {/* Fragment ({}) wraps multiple children without adding a wrapper
                element. Used here to attach a space and the emphasis span
                after the main title. */}
            {titleEmphasis && (
              <>
                {' '}
                <em>{titleEmphasis}</em>
              </>
            )}
          </h1>
          {subtitle && <p className="lead">{subtitle}</p>}
        </div>
        {meta && meta.length > 0 && (
          <div className="specs">
            {meta.map(({ label, value }) => (
              <div key={label} className="row">
                {/* Lowercase the label visually but keep the actual data
                    uppercase-tolerant. Avoids forcing call sites to think
                    about presentation. */}
                <span>{label.toLowerCase()}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
