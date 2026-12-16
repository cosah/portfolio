// The site's light or dark theme, and the header button that switches it.
//
// The theme is the data-theme attribute on <html> ("light" or "dark"); the
// tokens in src/css/variables.css key off it. A small script in index.html
// sets it before the first paint, so the page never flashes the other
// theme. This hook reads it, switches it, and keeps it in step with the
// device setting until the visitor chooses for themselves.
//
// A choice is remembered in localStorage only while it differs from the
// device setting. Switching back to what the device asks for forgets the
// choice, so the site follows the device again from then on.

import { useEffect, useState } from 'react'

const STORAGE_KEY = 'theme'
const CHANGE_EVENT = 'themechange'
const lightQuery = () => window.matchMedia('(prefers-color-scheme: light)')

const deviceTheme = () => (lightQuery().matches ? 'light' : 'dark')

// What <html> says right now. Anything but "light" is the dark theme.
export const currentTheme = () =>
  document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'

// localStorage throws in some private modes; the theme then just follows
// the device and a choice lasts until the page is reloaded.
function storedTheme() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function remember(theme) {
  try {
    if (theme === deviceTheme()) window.localStorage.removeItem(STORAGE_KEY)
    else window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Nothing to do: see storedTheme.
  }
}

// The colors fade from one theme to the other over 0.8s: variables.css
// registers the tokens and puts the transition on <html>. The class holds
// every other transition still for that long (see variables.css for why).
// A second switch part-way through turns the fade around, so the timer
// starts again each time.
const FADE_MS = 800
let fadeTimer = 0

function apply(theme) {
  const root = document.documentElement
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-fading')
    window.clearTimeout(fadeTimer)
    fadeTimer = window.setTimeout(() => root.classList.remove('theme-fading'), FADE_MS + 100)
  }
  root.dataset.theme = theme
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
}

// Returns [theme, toggleTheme].
export function useTheme() {
  const [theme, setTheme] = useState(currentTheme)

  useEffect(() => {
    const onChange = () => setTheme(currentTheme())
    // The device switched (sunset, or the visitor changed the setting):
    // follow it unless they picked a theme here.
    const query = lightQuery()
    const onDevice = () => {
      if (!storedTheme()) apply(deviceTheme())
    }
    window.addEventListener(CHANGE_EVENT, onChange)
    query.addEventListener('change', onDevice)
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange)
      query.removeEventListener('change', onDevice)
    }
  }, [])

  const toggleTheme = () => {
    const next = currentTheme() === 'light' ? 'dark' : 'light'
    remember(next)
    apply(next)
  }

  return [theme, toggleTheme]
}
