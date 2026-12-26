(() => {
  'use strict';

  const {
    DEFAULT_SETTINGS,
    SETTING_KEYS,
    SELECTED_URLS_KEY,
    normalizeSettings,
    normalizeSelectedUrls,
    urlKey,
    tabUrl,
    tabState
  } = globalThis.MinhfoundCommon;

  const inputs = Array.from(document.querySelectorAll('input[data-key]'));
  const enabledInput = document.getElementById('enabled');
  const master = document.getElementById('master');
  const masterLabel = document.getElementById('masterLabel');
  const rows = Array.from(document.querySelectorAll('.row[data-feature]'));
  const statusText = document.getElementById('statusText');
  const foot = document.querySelector('.foot');
  const tabTitle = document.getElementById('tabTitle');
  const tabPill = document.getElementById('tabPill');
  const tabToggle = document.getElementById('tabToggle');
  const rowTips = new Map(rows.map((row) => [row, row.getAttribute('title') || '']));

  let state = { ...DEFAULT_SETTINGS };
  let selectedUrls = [];
  let activeTab = null;

  function paint() {
    for (const input of inputs) {
      input.checked = state[input.dataset.key] !== false;
    }

    const enabled = state.enabled !== false;

    const hasTab = !!(activeTab && typeof activeTab.id === 'number');
    const info = hasTab
      ? tabState(activeTab, { settings: state, selectedUrls })
      : { code: 'unavailable', active: false, selected: false };
    const supported = hasTab && info.code !== 'unavailable';
    const selected = supported && info.selected;
    const active = supported && info.active;

    for (const row of rows) {
      const input = row.querySelector('input');
      const usable = enabled && supported;
      if (input) input.disabled = !usable;
      row.classList.toggle('is-muted', !usable);
      row.title = !supported
        ? 'Not available on this page'
        : (enabled ? (rowTips.get(row) || '') : 'Turn on the master switch first');
    }

    // The master switch is global, but on pages the extension can't touch it
    // would look like this tab is enabled, so show it as unavailable there.
    master.classList.toggle('is-muted', !supported);
    masterLabel.textContent = !supported ? 'N/A' : (enabled ? 'Enabled' : 'Paused');
    master.title = supported ? 'Enable or pause everything' : 'Not available on this page';
    enabledInput.disabled = !supported;
    enabledInput.checked = supported && enabled;

    let title = 'Current tab';
    if (hasTab) {
      title = activeTab.title || '';
      if (!title) {
        const rawUrl = tabUrl(activeTab);
        try {
          title = new URL(rawUrl).hostname || rawUrl;
        } catch (_) {
          title = rawUrl || 'Current tab';
        }
      }
    }
    tabTitle.textContent = title;
    tabTitle.title = hasTab ? title : '';

    let pillText;
    let pillClass;
    let buttonText;
    let footerText;

    if (!supported) {
      pillText = 'N/A';
      pillClass = 'is-na';
      buttonText = "Can't use this page";
      footerText = hasTab ? 'Not available on this page' : 'No active tab';
    } else if (active) {
      pillText = 'Active';
      pillClass = 'is-active';
      buttonText = 'Stop using this tab';
      footerText = 'Active on this tab';
    } else if (selected) {
      pillText = 'Paused';
      pillClass = 'is-paused';
      buttonText = 'Stop using this tab';
      footerText = 'Paused on this tab';
    } else {
      pillText = 'Off';
      pillClass = 'is-off';
      buttonText = 'Use this tab';
      footerText = 'Not active on this tab';
    }

    tabPill.textContent = pillText;
    tabPill.className = 'tab-pill ' + pillClass;
    tabToggle.textContent = buttonText;
    tabToggle.disabled = !supported;
    tabToggle.classList.toggle('is-selected', selected);
    tabToggle.title = supported
      ? (selected
        ? 'Stop using the extension on this site'
        : 'Save this site so the extension turns on here')
      : '';
    statusText.textContent = footerText;
    foot.classList.toggle('is-paused', !active);
  }

  function refreshActiveTab() {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (chrome.runtime.lastError) activeTab = null;
        else activeTab = tabs && tabs[0] ? tabs[0] : null;
        paint();
      });
    } catch (_) {
      activeTab = null;
      paint();
    }
  }

  function load() {
    chrome.storage.local.get({ ...DEFAULT_SETTINGS, [SELECTED_URLS_KEY]: [] }, (stored) => {
      if (chrome.runtime.lastError || !stored) {
        state = normalizeSettings(DEFAULT_SETTINGS);
        selectedUrls = [];
      } else {
        state = normalizeSettings(stored);
        selectedUrls = normalizeSelectedUrls(stored[SELECTED_URLS_KEY]);
      }
      paint();
      refreshActiveTab();
    });
  }

  for (const input of inputs) {
    input.addEventListener('change', () => {
      const key = input.dataset.key;
      state[key] = input.checked;
      paint();
      chrome.storage.local.set({ [key]: input.checked });
    });
  }

  tabToggle.addEventListener('click', () => {
    if (!activeTab || typeof activeTab.id !== 'number') return;
    const key = urlKey(tabUrl(activeTab));
    if (!key) return;
    selectedUrls = selectedUrls.includes(key)
      ? selectedUrls.filter((value) => value !== key)
      : [...selectedUrls, key];
    paint();
    chrome.storage.local.set({ [SELECTED_URLS_KEY]: selectedUrls });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let touched = false;
    if (SELECTED_URLS_KEY in changes) {
      selectedUrls = normalizeSelectedUrls(changes[SELECTED_URLS_KEY].newValue);
      touched = true;
    }
    for (const key of SETTING_KEYS) {
      if (key in changes) {
        state[key] = changes[key].newValue !== false;
        touched = true;
      }
    }
    if (touched) paint();
  });

  try {
    chrome.tabs.onActivated.addListener(() => refreshActiveTab());
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (!activeTab || tabId !== activeTab.id || !tab) return;
      activeTab = tab;
      paint();
    });
    chrome.tabs.onRemoved.addListener((tabId) => {
      if (activeTab && activeTab.id === tabId) {
        activeTab = null;
        refreshActiveTab();
      }
    });
  } catch (_) {}

  load();
})();
