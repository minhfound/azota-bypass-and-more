(() => {
  'use strict';

  if (globalThis.MinhfoundCommon) return;

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    copy: true,
    fullscreen: true,
    alwaysActive: true,
    hideDevtools: true
  });
  const SETTING_KEYS = Object.freeze(Object.keys(DEFAULT_SETTINGS));
  const SELECTED_URLS_KEY = 'selectedUrls';
  const LEGACY_SELECTED_TABS_KEY = 'selectedTabs';

  function normalizeSettings(raw) {
    const s = raw || {};
    const out = {};
    for (const key of SETTING_KEYS) out[key] = s[key] !== false;
    return out;
  }

  // Selection is keyed by the page's site (origin), not a tab id or exact
  // path. Exam flows often move between pages like /de-thi/<code> and
  // /test/take-test/.../<code>, and both should stay enabled together.
  // File pages keep their exact normalized URL.
  function urlKey(raw) {
    if (typeof raw !== 'string' || raw === '') return '';
    let parsed;
    try {
      parsed = new URL(raw);
    } catch (_) {
      return '';
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin + '/';
    }
    if (parsed.protocol === 'file:') {
      parsed.hash = '';
      return parsed.href;
    }
    return '';
  }

  function normalizeSelectedUrls(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const value of raw) {
      const key = urlKey(value);
      if (key && !out.includes(key)) out.push(key);
    }
    return out;
  }

  function normalizeLegacyTabIds(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const value of raw) {
      const id = Number(value);
      if (Number.isInteger(id) && id >= 0 && !out.includes(id)) out.push(id);
    }
    return out;
  }

  function tabUrl(tab) {
    if (!tab) return '';
    return tab.url || tab.pendingUrl || '';
  }

  function tabState(tab, state) {
    const key = urlKey(tabUrl(tab));
    if (!key) {
      return { code: 'unavailable', active: false, selected: false, key: '' };
    }
    const settings = state && state.settings ? state.settings : DEFAULT_SETTINGS;
    const selectedUrls = state && Array.isArray(state.selectedUrls) ? state.selectedUrls : [];
    const selected = selectedUrls.includes(key);
    if (!selected) return { code: 'off', active: false, selected: false, key };
    if (settings.enabled === false) return { code: 'paused', active: false, selected: true, key };
    return { code: 'active', active: true, selected: true, key };
  }

  globalThis.MinhfoundCommon = Object.freeze({
    DEFAULT_SETTINGS,
    SETTING_KEYS,
    SELECTED_URLS_KEY,
    LEGACY_SELECTED_TABS_KEY,
    normalizeSettings,
    normalizeSelectedUrls,
    normalizeLegacyTabIds,
    urlKey,
    tabUrl,
    tabState
  });
})();
