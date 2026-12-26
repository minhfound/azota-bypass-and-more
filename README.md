# minhfound Exam Unlocker

A Chromium extension that runs only on sites you save, unlocking
copy/selection/shortcuts, faking fullscreen state, hiding DevTools detection,
and keeping the page convinced its tab is always visible and focused.

## Features

- **Saved-site selection** - nothing is touched until you open the popup on a
  tab and press **Use this tab**. The extension saves that page's site (origin:
  `scheme + host + port`) instead of a temporary tab id or one exact path. On
  Azota, saving the exam intro page (`/vi/de-thi/<code>`) also keeps the
  test-taking page (`/vi/test/take-test/.../<code>`) active, because they are
  the same site. Saved sites stay enabled after reloads, closing and reopening
  tabs, or restarting the browser. Press **Stop using this tab** to remove the
  site. You can save as many sites as you want; any tab currently on a saved
  site is active. The popup shows the current tab's title and status:
  `Active`, `Off`, `Paused`, or `N/A`.
- **Colored toolbar icon** - the `M` logo is colored on the toolbar and shows
  the current tab's state at a glance: orange = `Active`, amber = `Paused`
  (master switch off), slate grey = `Off` / not available. Hovering it shows the
  status in the tooltip.
- **Copy & shortcuts** - restores text selection, copy/cut/paste, right-click,
  drag, `Ctrl+C/V/X/A`, `F12`, devtools shortcuts, view-source, save, print,
  and `PrintScreen`. Inline `user-select: none` styles are stripped continuously.
- **Fullscreen bypass** - intercepts `requestFullscreen` / `exitFullscreen`
  (including vendor-prefixed variants) and reports a fake fullscreen element.
  The page believes it is in fullscreen; you stay in a normal window.
- **Always active window** - `document.hidden` is always `false`,
  `document.visibilityState` is always `"visible"`, `document.hasFocus()` is
  always `true`, and page listeners for `visibilitychange`, window `blur`/`focus`,
  and document `mouseleave` never fire.
- **Hide DevTools** - spoofs `window.outerWidth` and `window.outerHeight` to
  match `innerWidth` / `innerHeight`. Azota's detector compares the outer/inner
  size delta, so opening Chrome's Gemini side panel (or real docked DevTools)
  no longer triggers the "close DevTools" warning.
- **Extra hardening** - all overrides are installed at `document_start` before
  page scripts run, across every frame and `about:blank`/`srcdoc` iframes.
  Saved sites and settings apply live without reloading matching tabs.

## Install

1. Open `chrome://extensions` (or `edge://extensions`, or the Cốc Cốc extensions page).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select this repository folder (the one containing `manifest.json`).
4. Reload any exam tab that was already open before installing or updating.

Requires a Chromium-based browser with Manifest V3 `world: "MAIN"` content
scripts and service workers (Chrome/Edge/Cốc Cốc 111+).

## Use

1. Open the exam page.
2. Click the colored **M** icon on the toolbar.
3. Press **Use this tab**. The status switches to **Active**, the toolbar icon
   turns orange for this tab, and the footer reads `Active on this tab`. The
   whole site is saved, so moving from the exam intro page to the test page
   stays active without pressing anything again.
4. Use the **Enabled** switch to pause everything on saved sites (status and
   icon turn amber / `Paused`), or the individual feature switches to choose
   what runs.
5. On another site, open the popup and press **Use this tab** to save that site
   too. Tabs on sites you have not saved stay completely normal and show the
   slate grey icon.

Only `http:`, `https:`, and `file:` pages can be saved. `http`/`https` pages
share one saved site by origin; `file:` pages keep their exact normalized URL.
Chrome blocks extensions on `chrome://`, `edge://`, and similar internal pages;
the popup shows `N/A` there.

Selections saved by older versions as full URLs or tab ids are normalized to
their site automatically.

If a site depends on real outer-window dimensions, turn off **Hide DevTools**.
If video sites stop entering fullscreen, turn off **Fullscreen bypass**.

## Files

| File | Role |
| --- | --- |
| `manifest.json` | MV3 manifest, permissions, icons, service worker, content scripts |
| `common.js` | Shared site-key normalization, selection matching, tab-state logic |
| `background.js` | Per-tab toolbar icon/status, saved-site state, legacy migration |
| `page.js` | MAIN-world overrides (runs before page scripts) |
| `content.js` | Isolated-world bridge: site/settings sync, selection CSS |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup, status and site selection UI |
| `icons/` | Colored `M` icons for active, paused, and off states (16/32/48/128) |
