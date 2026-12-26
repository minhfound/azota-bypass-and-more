(() => {
  'use strict';

  const {
    DEFAULT_SETTINGS,
    SETTING_KEYS,
    SELECTED_URLS_KEY,
    normalizeSettings,
    normalizeSelectedUrls,
    tabState
  } = globalThis.MinhfoundCommon;

  const KEY = '__spiritUnlock';
  const STYLE_ID = '__spirit_unlock_style__';
  // Very high specificity so page stylesheets using !important still lose.
  const COPY_CSS = `
:not(#__spirit_unlock_a#__spirit_unlock_b#__spirit_unlock_c#__spirit_unlock_d#__spirit_unlock_e#__spirit_unlock_f) {
  -webkit-user-select: text !important;
  -moz-user-select: text !important;
  -ms-user-select: text !important;
  user-select: text !important;
  -webkit-touch-callout: default !important;
}
::selection {
  background: rgba(255, 128, 64, 0.38) !important;
}
`;

  const nativePostMessage = window.postMessage.bind(window);
  const OFF = { enabled: false, copy: false, fullscreen: false, alwaysActive: false, hideDevtools: false };

  let styleEl = null;
  let stored = { ...DEFAULT_SETTINGS };
  let selectedUrls = [];
  let tabUrl = '';
  let tabKnown = false;
  let current = { ...OFF };

  function effectiveState() {
    const info = tabState({ url: tabUrl }, { settings: stored, selectedUrls });
    const on = tabKnown && info.active;
    const out = { enabled: on };
    for (const key of SETTING_KEYS) {
      if (key !== 'enabled') out[key] = on && stored[key] !== false;
    }
    return out;
  }

  function isOn(feature, s = current) {
    return s.enabled !== false && s[feature] !== false;
  }

  function addStyle() {
    if (styleEl && styleEl.isConnected) return;
    const existing = document.getElementById(STYLE_ID);
    if (existing) {
      styleEl = existing;
      return;
    }
    const root = document.head || document.documentElement;
    if (!root) return;
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    styleEl.textContent = COPY_CSS;
    root.appendChild(styleEl);
  }

  function removeStyle() {
    if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
    styleEl = null;
    const existing = document.getElementById(STYLE_ID);
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
  }

  function applyCss(s) {
    if (isOn('copy', s)) addStyle();
    else removeStyle();
  }

  function push(s) {
    current = s;
    try {
      nativePostMessage({ [KEY]: 'settings', settings: s }, '*');
    } catch (_) {}
  }

  function refresh() {
    const s = effectiveState();
    applyCss(s);
    push(s);
  }

  function loadStorage() {
    try {
      chrome.storage.local.get({ ...DEFAULT_SETTINGS, [SELECTED_URLS_KEY]: [] }, (data) => {
        if (chrome.runtime.lastError || !data) {
          stored = normalizeSettings(DEFAULT_SETTINGS);
          selectedUrls = [];
        } else {
          stored = normalizeSettings(data);
          selectedUrls = normalizeSelectedUrls(data[SELECTED_URLS_KEY]);
        }
        refresh();
      });
    } catch (_) {
      stored = normalizeSettings(DEFAULT_SETTINGS);
      selectedUrls = [];
      refresh();
    }
  }

  function scheduleInfoRetry(attempt) {
    if (attempt >= 4) return;
    setTimeout(() => requestTabInfo(attempt + 1), 150 * (attempt + 1));
  }

  function requestTabInfo(attempt = 0) {
    try {
      chrome.runtime.sendMessage({ type: 'spirit:getTabInfo' }, (response) => {
        if (chrome.runtime.lastError || !response || typeof response.tabId !== 'number') {
          scheduleInfoRetry(attempt);
          return;
        }
        tabKnown = true;
        tabUrl = typeof response.url === 'string' ? response.url : '';
        refresh();
      });
    } catch (_) {
      scheduleInfoRetry(attempt);
    }
  }

  // Buffer messages until DOMContentLoaded if needed.
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data[KEY] !== 'ready') return;
    refresh();
  });

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      let relevant = false;
      if (SELECTED_URLS_KEY in changes) {
        selectedUrls = normalizeSelectedUrls(changes[SELECTED_URLS_KEY].newValue);
        relevant = true;
      }
      for (const key of SETTING_KEYS) {
        if (key in changes) {
          stored[key] = changes[key].newValue !== false;
          relevant = true;
        }
      }
      if (relevant) refresh();
    });
  } catch (_) {}

  try {
    chrome.runtime.onMessage.addListener((message) => {
      if (!message || message.type !== 'spirit:refresh') return false;
      requestTabInfo();
      return false;
    });
  } catch (_) {}

  // Same-document history moves can change the active URL without a reload.
  window.addEventListener('popstate', () => requestTabInfo(), true);
  window.addEventListener('hashchange', () => requestTabInfo(), true);

  // Stay off until both storage and this tab's URL are known.
  refresh();
  loadStorage();
  requestTabInfo();
  window.addEventListener('DOMContentLoaded', () => refresh(), true);
})();
