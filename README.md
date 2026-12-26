# minhfound Exam Unlocker

A Chromium extension that unlocks exam pages only on sites you save.

![minhfound Exam Unlocker popup](screenshot.png)

## Features

- **Copy & shortcuts** — restores text selection, copy/cut/paste, right-click,
  drag, `Ctrl+C/V/X/A`, `F12`, DevTools shortcuts, view-source, save, print,
  and `PrintScreen`.
- **Fullscreen bypass** — the page believes it entered fullscreen while the
  browser window stays normal.
- **Always active window** — the page always sees its tab as visible and
  focused, even in the background.
- **Hide DevTools** — opening the Gemini side panel or docked DevTools does not
  trigger the site's DevTools warning.

## How it works

- **Copy & shortcuts** — an injected high-specificity stylesheet forces
  `user-select: text` on every element, and a `MutationObserver` strips inline
  `user-select: none` rules as the page adds them. Capture-phase listeners on
  `window` swallow blocking `copy`, `cut`, `paste`, `contextmenu`,
  `selectstart`, `dragstart`, right-click, paste-input, and shortcut events
  before the page's own handlers run.
- **Fullscreen bypass** — `Element.requestFullscreen` / `exitFullscreen` (plus
  the `webkit`/`moz`/`ms` variants) are replaced with wrappers that record a fake
  fullscreen element, return a resolved promise, and dispatch synthetic
  `fullscreenchange` events. The `fullscreenElement` and `fullscreenEnabled`
  getters are overridden to report that fake state, and the real fullscreen
  request is exited if one was active.
- **Always active window** — getters on `Document.prototype` force
  `document.hidden` to `false`, `visibilityState` to `"visible"`, and
  `hasFocus()` to `true`. Capture-phase listeners swallow `visibilitychange`,
  `blur`, `focus`, and `mouseleave` events from the page.
- **Hide DevTools** — `window.outerWidth` and `window.outerHeight` getters
  return the current `innerWidth` / `innerHeight`, so the outer/inner size
  difference stays at zero and the page's detection check reads as normal.

Everything lives in `page.js`, which runs in the page's main world at
`document_start` before the site's scripts, in every frame. Saving or removing
a site, and switching **Enabled** / **Paused**, reloads the affected saved-site
tabs automatically so changes start at `document_start`. Feature switches apply
live through `content.js`.

## Install

1. Open `chrome://extensions` (or `edge://extensions` / Cốc Cốc extensions).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select this repo folder (the one with `manifest.json`).
4. Refresh any exam tab that was already open.

Requires Chromium 111+ with Manifest V3 support.

## Use

1. Open the exam page and click the colored **M** icon.
2. Press **Use this tab** — the site is saved, status becomes `Active`, and the
   toolbar icon turns orange. Moving from the exam intro to the test page stays
   active automatically.
3. Use **Enabled** to pause everything on saved sites (`Paused`, amber icon), or
   toggle individual features.
4. Repeat on another site to save it too. Unsaved sites stay normal and show the
   slate grey icon.

Only `http:`, `https:`, and `file:` pages can be saved (`http`/`https` share by
site, `file:` uses the exact URL). `chrome://` and similar pages show `N/A`.
Older saved URLs and tab-id selections are migrated automatically.

If a site needs real outer-window dimensions, turn off **Hide DevTools**. If
video sites stop entering fullscreen, turn off **Fullscreen bypass**.
