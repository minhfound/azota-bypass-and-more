# minhfound Exam Unlocker

A Chromium extension that unlocks exam pages only on sites you save.

## Features

- **Saved-site selection** — press **Use this tab** to save the current site by
  origin (`scheme + host + port`), so the Azota intro page and test page stay
  enabled together. Saved sites persist across reloads, tab closes, and browser
  restarts. Multiple sites can be saved; **Stop using this tab** removes one.
  The popup shows the tab status: `Active`, `Off`, `Paused`, or `N/A`.
- **Colored toolbar icon** — the `M` logo shows the current tab's state at a
  glance: orange = `Active`, amber = `Paused`, slate grey = `Off` / unavailable.
  The background worker updates the icon and tooltip per tab when its URL or
  the saved-site list changes.
- **Copy & shortcuts** — a high-specificity stylesheet forces
  `user-select: text` and a `MutationObserver` strips inline `user-select: none`.
  Capture-phase listeners swallow blocking `copy`, `cut`, `paste`, `contextmenu`,
  `selectstart`, `dragstart`, right-click, paste-input, and shortcut events
  before the page's own handlers run.
- **Fullscreen bypass** — replaces `requestFullscreen` / `exitFullscreen` and the
  fullscreen state getters. The page sees a fake fullscreen element and receives
  `fullscreenchange`, while the browser window stays normal.
- **Always active window** — getters force `document.hidden` to `false`,
  `visibilityState` to `"visible"`, and `hasFocus()` to `true`. Blocking
  `visibilitychange`, `blur`, `focus`, and `mouseleave` events are swallowed so
  the page keeps thinking it is active.
- **Hide DevTools** — `outerWidth` and `outerHeight` getters return the current
  `innerWidth` / `innerHeight`, so the outer/inner delta Azota checks stays at
  zero even with the Gemini side panel or docked DevTools open.
- **Hardening** — everything starts off and is installed in the page's main
  world at `document_start`, before page scripts run, in every frame. Settings
  and saved sites apply live without reloading matching tabs.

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
