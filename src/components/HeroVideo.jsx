// HeroVideo is the phone over a case study's hero image. A short silent
// cut of the video plays in it, under a play button. The video proper has
// sound, so it only starts when the button is pressed: it then opens
// large, in the same phone, over the page, from the beginning.
// CaseStudyHero renders this when it is given a heroVideo.

import { useEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'

const wantsLessMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function HeroVideo({
  src,          // the mp4 with sound, cropped to the phone's screen
  startPoster,  // its first frame, shown while it loads
  preview,      // the small silent cut that plays in the hero
  poster,       // the preview's first frame: shown until it plays, and
                // in its place for visitors who asked for reduced motion
  captions,     // WebVTT captions for the narration
  title,        // names the video for screen readers
  length,       // how long it runs, in words ("45 seconds")
}) {
  const [open, setOpen] = useState(false)
  // The preview moves by itself for longer than five seconds, so it has
  // a pause button (WCAG 2.2.2). It starts paused under reduced motion.
  const [previewOn, setPreviewOn] = useState(() => !wantsLessMotion())
  const [inView, setInView] = useState(true)
  const dialogRef = useRef(null)
  const videoRef = useRef(null)
  const previewRef = useRef(null)

  // Opening and starting the video happen inside the press itself, so
  // browsers allow the sound. flushSync puts the dialog in the document
  // before we ask it to open.
  const play = () => {
    flushSync(() => setOpen(true))
    dialogRef.current?.showModal()
    videoRef.current?.play().catch(() => {})
  }

  // The preview rests while it's scrolled away.
  useEffect(() => {
    const el = previewRef.current
    if (!el || typeof IntersectionObserver !== 'function') return
    const watcher = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    watcher.observe(el)
    return () => watcher.disconnect()
  }, [])

  // One place decides whether the preview is running: not when paused,
  // out of view, or behind the open video.
  useEffect(() => {
    const el = previewRef.current
    if (!el) return
    if (previewOn && inView && !open) el.play().catch(() => {})
    else el.pause()
  }, [previewOn, inView, open])

  // The page behind shouldn't scroll while the video is open.
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [open])

  return (
    <div className="hero-video">
      <button
        type="button"
        className="phone"
        onClick={play}
        aria-label={`Play video: ${title}${length ? ` (${length}, with sound)` : ' (with sound)'}`}
      >
        <span className="phone-body">
          <span className="phone-screen">
            {/* Decoration for the button: silent, looping, no controls. */}
            <video
              ref={previewRef}
              src={preview}
              poster={poster}
              muted
              loop
              playsInline
              preload={previewOn ? 'auto' : 'none'}
              disablePictureInPicture
              tabIndex={-1}
              aria-hidden="true"
            />
          </span>
        </span>
        <span className="phone-play" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>
        </span>
      </button>
      <button
        type="button"
        className="hero-video-pause"
        onClick={() => setPreviewOn((on) => !on)}
        aria-label={previewOn ? 'Pause the silent preview' : 'Play the silent preview'}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {previewOn
            ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
            : <path d="M8 5.5v13l11-6.5z" />}
        </svg>
      </button>
      {open && createPortal(
        // A native dialog: it holds keyboard focus, closes on Esc and
        // gives focus back to the play button. Closing unmounts the
        // video, which stops it, so the next press starts it over. A
        // press outside the phone lands on the dialog itself and closes it.
        <dialog
          ref={dialogRef}
          className="video-dialog"
          aria-label={title}
          onClose={() => setOpen(false)}
          onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}
        >
          <div className="phone phone--large">
            <span className="phone-body">
              <span className="phone-screen">
                {/* playsInline keeps iPhones from taking it full screen. */}
                <video ref={videoRef} src={src} poster={startPoster} controls playsInline>
                  {captions && <track kind="captions" srcLang="en" label="English" src={captions} />}
                </video>
              </span>
            </span>
          </div>
          <button
            type="button"
            className="video-dialog-close"
            aria-label="Close video"
            onClick={() => dialogRef.current?.close()}
          >
            ×
          </button>
        </dialog>,
        document.body
      )}
    </div>
  )
}
