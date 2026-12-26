(() => {
  'use strict';

  if (window.__spiritUnlockerInstalled) return;
  window.__spiritUnlockerInstalled = true;

  const DEFAULTS = { enabled: true, copy: true, fullscreen: true, alwaysActive: true, hideDevtools: true };
  const KEY = '__spiritUnlock';
  // Start inert; content.js switches this tab on only after it is selected.
  let settings = { enabled: false, copy: false, fullscreen: false, alwaysActive: false, hideDevtools: false };

  const isOn = (feature) => settings.enabled !== false && settings[feature] !== false;
  const addWin = window.addEventListener.bind(window);
  const postMsg = window.postMessage.bind(window);
  const stopImmediate = Event.prototype.stopImmediatePropagation;
  const nativeSetTimeout = window.setTimeout.bind(window);
  const NativeEvent = window.Event;
  const NativePromise = window.Promise;
  const nativeDispatch = EventTarget.prototype.dispatchEvent;
  const nativeHasFocus = Document.prototype.hasFocus;
  const nativeQuerySelectorAll = Element.prototype.querySelectorAll;

  const getDesc = (prop) => {
    try {
      return Object.getOwnPropertyDescriptor(Document.prototype, prop);
    } catch (_) {
      return undefined;
    }
  };

  const docGetters = {
    hidden: getDesc('hidden'),
    visibilityState: getDesc('visibilityState'),
    webkitHidden: getDesc('webkitHidden'),
    webkitVisibilityState: getDesc('webkitVisibilityState'),
    mozHidden: getDesc('mozHidden'),
    mozVisibilityState: getDesc('mozVisibilityState'),
    msHidden: getDesc('msHidden'),
    msVisibilityState: getDesc('msVisibilityState'),
    fullscreenElement: getDesc('fullscreenElement'),
    webkitFullscreenElement: getDesc('webkitFullscreenElement'),
    webkitCurrentFullScreenElement: getDesc('webkitCurrentFullScreenElement'),
    mozFullScreenElement: getDesc('mozFullScreenElement'),
    msFullscreenElement: getDesc('msFullscreenElement'),
    fullscreenEnabled: getDesc('fullscreenEnabled'),
    webkitFullscreenEnabled: getDesc('webkitFullscreenEnabled'),
    mozFullScreenEnabled: getDesc('mozFullScreenEnabled'),
    msFullscreenEnabled: getDesc('msFullscreenEnabled')
  };

  const nativeRequest = {
    requestFullscreen: Element.prototype.requestFullscreen,
    webkitRequestFullscreen: Element.prototype.webkitRequestFullscreen,
    webkitRequestFullScreen: Element.prototype.webkitRequestFullScreen,
    mozRequestFullScreen: Element.prototype.mozRequestFullScreen,
    msRequestFullscreen: Element.prototype.msRequestFullscreen
  };

  const nativeExit = {
    exitFullscreen: Document.prototype.exitFullscreen,
    webkitExitFullscreen: Document.prototype.webkitExitFullscreen,
    webkitCancelFullScreen: Document.prototype.webkitCancelFullScreen,
    mozCancelFullScreen: Document.prototype.mozCancelFullScreen,
    msExitFullscreen: Document.prototype.msExitFullscreen
  };

  function overrideGetter(prop, desc, getter) {
    if (!desc || !desc.configurable) return;
    try {
      Object.defineProperty(Document.prototype, prop, {
        configurable: true,
        enumerable: desc.enumerable,
        get: getter,
        set: desc.set
      });
    } catch (_) {}
  }

  // ---------------------------------------------------------------
  // Hide DevTools (window-size spoof)
  // Sites compare outer vs inner size; report outer == inner so a
  // side panel (Gemini, etc.) never registers as docked DevTools.
  // ---------------------------------------------------------------

  for (const prop of ['outerWidth', 'outerHeight']) {
    const desc =
      Object.getOwnPropertyDescriptor(window, prop) ||
      Object.getOwnPropertyDescriptor(Window.prototype, prop);
    if (!desc || typeof desc.get !== 'function') continue;
    const nativeGet = desc.get;
    try {
      Object.defineProperty(window, prop, {
        configurable: true,
        enumerable: desc.enumerable !== false,
        get() {
          if (isOn('hideDevtools')) {
            const inner = prop === 'outerWidth' ? window.innerWidth : window.innerHeight;
            if (typeof inner === 'number') return inner;
          }
          return nativeGet.call(this);
        }
      });
    } catch (_) {}
  }

  // ---------------------------------------------------------------
  // Always active window
  // ---------------------------------------------------------------

  for (const [prop, value] of [
    ['hidden', false],
    ['webkitHidden', false],
    ['mozHidden', false],
    ['msHidden', false]
  ]) {
    const desc = docGetters[prop];
    if (!desc) continue;
    const orig = desc.get;
    overrideGetter(prop, desc, function () {
      if (isOn('alwaysActive')) return value;
      return orig ? orig.call(this) : undefined;
    });
  }

  for (const [prop, value] of [
    ['visibilityState', 'visible'],
    ['webkitVisibilityState', 'visible'],
    ['mozVisibilityState', 'visible'],
    ['msVisibilityState', 'visible']
  ]) {
    const desc = docGetters[prop];
    if (!desc) continue;
    const orig = desc.get;
    overrideGetter(prop, desc, function () {
      if (isOn('alwaysActive')) return value;
      return orig ? orig.call(this) : undefined;
    });
  }

  if (typeof nativeHasFocus === 'function') {
    try {
      Object.defineProperty(Document.prototype, 'hasFocus', {
        configurable: true,
        writable: true,
        value: function hasFocus() {
          if (isOn('alwaysActive')) return true;
          return nativeHasFocus.apply(this, arguments);
        }
      });
    } catch (_) {}
  }

  // ---------------------------------------------------------------
  // Fullscreen bypass (fake fullscreen state)
  // ---------------------------------------------------------------

  let fakeFsElement = null;
  let fsEventSeq = 0;

  function realFullscreenElement() {
    const desc =
      docGetters.fullscreenElement ||
      docGetters.webkitFullscreenElement ||
      docGetters.webkitCurrentFullScreenElement;
    if (!desc || typeof desc.get !== 'function') return null;
    try {
      return desc.get.call(document) || null;
    } catch (_) {
      return null;
    }
  }

  function scheduleFsChange(target) {
    const seq = ++fsEventSeq;
    nativeSetTimeout(() => {
      if (seq !== fsEventSeq) return;
      const host = target && target.isConnected ? target : document;
      const types = [
        'fullscreenchange',
        'webkitfullscreenchange',
        'mozfullscreenchange',
        'MSFullscreenChange'
      ];
      for (const type of types) {
        try {
          nativeDispatch.call(host, new NativeEvent(type, { bubbles: true }));
        } catch (_) {}
      }
    }, 0);
  }

  function fakeRequestFullscreen(el) {
    const real = realFullscreenElement();
    if (real) {
      const exit = nativeExit.exitFullscreen || nativeExit.webkitExitFullscreen;
      if (typeof exit === 'function') {
        try {
          const result = exit.call(document);
          if (result && typeof result.catch === 'function') result.catch(() => {});
        } catch (_) {}
      }
    }
    fakeFsElement = el || document.documentElement;
    scheduleFsChange(fakeFsElement);
    return NativePromise.resolve();
  }

  for (const name of Object.keys(nativeRequest)) {
    const orig = nativeRequest[name];
    if (typeof orig !== 'function') continue;
    try {
      Object.defineProperty(Element.prototype, name, {
        configurable: true,
        writable: true,
        value: function (...args) {
          if (isOn('fullscreen')) return fakeRequestFullscreen(this);
          return orig.apply(this, args);
        }
      });
    } catch (_) {}
  }

  for (const name of Object.keys(nativeExit)) {
    const orig = nativeExit[name];
    if (typeof orig !== 'function') continue;
    try {
      Object.defineProperty(Document.prototype, name, {
        configurable: true,
        writable: true,
        value: function (...args) {
          if (isOn('fullscreen')) {
            if (fakeFsElement) {
              const prev = fakeFsElement;
              fakeFsElement = null;
              scheduleFsChange(prev);
              return NativePromise.resolve();
            }
            if (realFullscreenElement()) return orig.apply(this, args);
            return NativePromise.resolve();
          }
          return orig.apply(this, args);
        }
      });
    } catch (_) {}
  }

  for (const prop of [
    'fullscreenElement',
    'webkitFullscreenElement',
    'webkitCurrentFullScreenElement',
    'mozFullScreenElement',
    'msFullscreenElement'
  ]) {
    const desc = docGetters[prop];
    if (!desc) continue;
    const orig = desc.get;
    overrideGetter(prop, desc, function () {
      if (isOn('fullscreen')) {
        if (fakeFsElement) return fakeFsElement;
        return orig ? orig.call(this) : null;
      }
      return orig ? orig.call(this) : null;
    });
  }

  for (const prop of [
    'fullscreenEnabled',
    'webkitFullscreenEnabled',
    'mozFullScreenEnabled',
    'msFullscreenEnabled'
  ]) {
    const desc = docGetters[prop];
    if (!desc) continue;
    const orig = desc.get;
    overrideGetter(prop, desc, function () {
      if (isOn('fullscreen')) return true;
      return orig ? orig.call(this) : undefined;
    });
  }

  // ---------------------------------------------------------------
  // Inline user-select sanitizer
  // ---------------------------------------------------------------

  const SELECT_PROPS = [
    'user-select',
    '-webkit-user-select',
    '-moz-user-select',
    '-ms-user-select',
    '-webkit-touch-callout'
  ];
  let selectObserver = null;

  function stripInlineSelect(el) {
    if (!el || el.nodeType !== 1 || !el.style) return;
    for (const prop of SELECT_PROPS) {
      if (el.style.getPropertyValue(prop)) el.style.removeProperty(prop);
    }
  }

  function cleanSubtree(node) {
    if (!node || node.nodeType !== 1) return;
    stripInlineSelect(node);
    let nodes;
    try {
      nodes = nativeQuerySelectorAll.call(node, '[style]');
    } catch (_) {
      nodes = node.querySelectorAll('[style]');
    }
    for (let i = 0; i < nodes.length; i++) stripInlineSelect(nodes[i]);
  }

  function startSelectGuard() {
    if (selectObserver) return;
    if (!document.documentElement) return;
    cleanSubtree(document.documentElement);
    selectObserver = new MutationObserver((mutations) => {
      if (!isOn('copy')) return;
      for (const m of mutations) {
        if (m.type === 'attributes') {
          const attr = m.target && m.target.getAttribute ? m.target.getAttribute('style') : '';
          if (attr && /user-select|touch-callout/i.test(attr)) stripInlineSelect(m.target);
        } else if (m.type === 'childList') {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1) cleanSubtree(node);
          }
        }
      }
    });
    selectObserver.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['style']
    });
  }

  function stopSelectGuard() {
    if (selectObserver) {
      selectObserver.disconnect();
      selectObserver = null;
    }
  }

  // ---------------------------------------------------------------
  // Event interception
  // ---------------------------------------------------------------

  const COPY_EVENTS = [
    'copy',
    'cut',
    'paste',
    'beforecopy',
    'beforecut',
    'beforepaste',
    'selectstart',
    'contextmenu',
    'dragstart'
  ];
  const VISIBILITY_EVENTS = [
    'visibilitychange',
    'webkitvisibilitychange',
    'mozvisibilitychange',
    'MSVisibilityChange'
  ];

  function isCopyShortcut(event) {
    const mod = event.ctrlKey || event.metaKey;
    if (!mod || event.altKey || event.shiftKey) return false;
    const key = (event.key || '').toLowerCase();
    return key === 'c' || key === 'x' || key === 'v' || key === 'a';
  }

  function isUnlockShortcut(event) {
    const key = (event.key || '').toLowerCase();
    if (key === 'f12' || key === 'printscreen') return true;
    const mod = event.ctrlKey || event.metaKey;
    if (!mod) return false;
    if (event.shiftKey && !event.altKey && (key === 'i' || key === 'j' || key === 'c')) return true;
    if (event.metaKey && event.altKey && (key === 'i' || key === 'j' || key === 'c')) return true;
    if (!event.shiftKey && !event.altKey && (key === 'u' || key === 's' || key === 'p')) return true;
    return false;
  }

  function swallow(event) {
    stopImmediate.call(event);
  }

  function onCapture(event) {
    const type = event.type;

    if (type === 'keydown') {
      if (!isOn('copy')) return;
      if (isCopyShortcut(event) || isUnlockShortcut(event)) swallow(event);
      return;
    }

    if (type === 'mousedown' || type === 'mouseup') {
      if (isOn('copy') && event.button === 2) swallow(event);
      return;
    }

    if (type === 'beforeinput') {
      if (isOn('copy') && event.inputType === 'insertFromPaste') swallow(event);
      return;
    }

    if (COPY_EVENTS.includes(type)) {
      if (isOn('copy')) swallow(event);
      return;
    }

    if (VISIBILITY_EVENTS.includes(type)) {
      if (isOn('alwaysActive')) swallow(event);
      return;
    }

    if (type === 'blur' || type === 'focus') {
      if (isOn('alwaysActive') && event.target === window) swallow(event);
      return;
    }

    if (type === 'mouseleave') {
      if (!isOn('alwaysActive')) return;
      const t = event.target;
      if (t === document || t === document.documentElement || t === document.body) {
        swallow(event);
      }
    }
  }

  const captureTypes = [
    ...COPY_EVENTS,
    ...VISIBILITY_EVENTS,
    'mousedown',
    'mouseup',
    'keydown',
    'beforeinput',
    'blur',
    'focus',
    'mouseleave'
  ];
  for (const type of captureTypes) addWin(type, onCapture, true);

  // ---------------------------------------------------------------
  // Live settings from the isolated content script
  // ---------------------------------------------------------------

  function applyState() {
    if (isOn('copy')) {
      startSelectGuard();
    } else {
      stopSelectGuard();
    }
    if (!isOn('fullscreen') && fakeFsElement) {
      fakeFsElement = null;
      fsEventSeq++;
    }
  }

  addWin(
    'message',
    (event) => {
      if (event.source !== window) return;
      const data = event.data;
      if (!data || data[KEY] !== 'settings' || !data.settings || typeof data.settings !== 'object') {
        return;
      }
      const incoming = data.settings;
      const next = {};
      for (const key of Object.keys(DEFAULTS)) next[key] = incoming[key] !== false;
      settings = next;
      applyState();
    },
    true
  );

  // ---------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------

  applyState();
  addWin('DOMContentLoaded', applyState, true);

  const announceReady = () => {
    try {
      postMsg({ [KEY]: 'ready' }, '*');
    } catch (_) {}
  };
  announceReady();
  nativeSetTimeout(announceReady, 0);
})();
