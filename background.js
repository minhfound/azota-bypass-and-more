'use strict';

importScripts('common.js');

const {
  DEFAULT_SETTINGS,
  SELECTED_URLS_KEY,
  LEGACY_SELECTED_TABS_KEY,
  normalizeSettings,
  normalizeSelectedUrls,
  normalizeLegacyTabIds,
  tabUrl,
  tabState
} = globalThis.MinhfoundCommon;

const TITLE = 'minhfound Exam Unlocker';
const STATE_LABELS = {
  active: 'Active on this tab',
  paused: 'Paused on this tab',
  off: 'Off on this tab',
  unavailable: 'Not available on this page'
};
const ICON_PATHS = {
  active: {
    16: 'icons/active-16.png',
    32: 'icons/active-32.png',
    48: 'icons/active-48.png',
    128: 'icons/active-128.png'
  },
  paused: {
    16: 'icons/paused-16.png',
    32: 'icons/paused-32.png',
    48: 'icons/paused-48.png',
    128: 'icons/paused-128.png'
  },
  off: {
    16: 'icons/off-16.png',
    32: 'icons/off-32.png',
    48: 'icons/off-48.png',
    128: 'icons/off-128.png'
  }
};

async function readState() {
  try {
    const stored = await chrome.storage.local.get({
      ...DEFAULT_SETTINGS,
      [SELECTED_URLS_KEY]: []
    });
    return {
      settings: normalizeSettings(stored),
      selectedUrls: normalizeSelectedUrls(stored[SELECTED_URLS_KEY])
    };
  } catch (_) {
    return {
      settings: normalizeSettings(DEFAULT_SETTINGS),
      selectedUrls: []
    };
  }
}

function settle(result) {
  if (result && typeof result.catch === 'function') result.catch(() => {});
  return result;
}

async function applyTabState(tab, state) {
  if (!tab || typeof tab.id !== 'number') return;
  const info = tabState(tab, state);
  const iconState = info.code === 'unavailable' ? 'off' : info.code;
  try {
    await settle(chrome.action.setIcon({ tabId: tab.id, path: ICON_PATHS[iconState] }));
  } catch (_) {}
  try {
    await settle(chrome.action.setTitle({
      tabId: tab.id,
      title: `${TITLE} - ${STATE_LABELS[info.code]}`
    }));
  } catch (_) {}
}

async function refreshAllTabs() {
  let tabs;
  try {
    tabs = await chrome.tabs.query({});
  } catch (_) {
    return;
  }
  const state = await readState();
  await Promise.all((tabs || []).map((tab) => applyTabState(tab, state)));
}

async function refreshTab(tabId, tab) {
  let target = tab;
  if (!target) {
    try {
      target = await chrome.tabs.get(tabId);
    } catch (_) {
      return;
    }
  }
  const state = await readState();
  await applyTabState(target, state);
}

function notifyTab(tabId) {
  try {
    settle(chrome.tabs.sendMessage(tabId, { type: 'spirit:refresh' }));
  } catch (_) {}
}

async function migrateLegacySelection() {
  let stored;
  try {
    stored = await chrome.storage.local.get([SELECTED_URLS_KEY, LEGACY_SELECTED_TABS_KEY]);
  } catch (_) {
    return;
  }
  if (!stored) return;
  const hasUrls = Object.prototype.hasOwnProperty.call(stored, SELECTED_URLS_KEY);
  const hasLegacy = Object.prototype.hasOwnProperty.call(stored, LEGACY_SELECTED_TABS_KEY);
  if (!hasUrls && !hasLegacy) return;

  let nextUrls = null;
  if (hasUrls) {
    const raw = stored[SELECTED_URLS_KEY];
    const normalized = normalizeSelectedUrls(raw);
    const same = Array.isArray(raw) &&
      raw.length === normalized.length &&
      normalized.every((value, index) => value === raw[index]);
    if (!same) nextUrls = normalized;
  } else {
    const legacyIds = normalizeLegacyTabIds(stored[LEGACY_SELECTED_TABS_KEY]);
    const urls = [];
    if (legacyIds.length) {
      try {
        const openTabs = await chrome.tabs.query({});
        for (const tab of openTabs || []) {
          if (legacyIds.includes(tab.id)) urls.push(tabUrl(tab));
        }
      } catch (_) {}
    }
    nextUrls = normalizeSelectedUrls(urls);
  }

  if (nextUrls !== null) {
    try {
      await chrome.storage.local.set({ [SELECTED_URLS_KEY]: nextUrls });
    } catch (_) {}
  }
  if (hasLegacy) {
    try {
      await chrome.storage.local.remove(LEGACY_SELECTED_TABS_KEY);
    } catch (_) {}
  }
}

let migration = null;
function ensureMigrated() {
  if (!migration) migration = migrateLegacySelection().catch(() => {});
  return migration;
}

// Content scripts ask for their tab's top-level URL. sender.tab is set by the
// browser, so the page cannot spoof it.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'spirit:getTabInfo') return false;
  const tab = sender && sender.tab;
  const tabId = tab && typeof tab.id === 'number' ? tab.id : null;
  let url = tabUrl(tab);
  if (!url && sender && sender.frameId === 0 && typeof sender.url === 'string') {
    url = sender.url;
  }
  sendResponse({ tabId, url });
  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  ensureMigrated().then(refreshAllTabs).catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  ensureMigrated().then(refreshAllTabs).catch(() => {});
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (SELECTED_URLS_KEY in changes || 'enabled' in changes) {
    refreshAllTabs().catch(() => {});
  }
});

chrome.tabs.onCreated.addListener((tab) => {
  refreshTab(tab.id, tab).catch(() => {});
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo) return;
  if (typeof changeInfo.url === 'string') {
    refreshTab(tabId, tab).catch(() => {});
    notifyTab(tabId);
    return;
  }
  if (changeInfo.status === 'loading') {
    refreshTab(tabId, tab).catch(() => {});
  }
});

// Paint per-tab icons once the worker wakes up.
ensureMigrated().then(refreshAllTabs).catch(() => {});
