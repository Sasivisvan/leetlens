/*
 * LeetLens — core runtime (runs in the page's MAIN world so it can reach
 * LeetCode's Monaco editor). Talks to the isolated-world bridge for
 * storage and AI requests via window.postMessage. Secrets (API keys)
 * never enter this world.
 */
(() => {
  'use strict';
  const LL = (window.__LeetLens = window.__LeetLens || {});
  if (LL.coreReady) return;
  LL.coreReady = true;
  LL.VERSION = '1.0.0';

  LL.defaults = {
    autocomplete: true,
    snippets: true,
    identifiers: true,
    liveAnalysis: true,
    showWarnings: true,
    spoilerFree: true,
    shortcut: true,
    provider: 'claude',
    claudeModel: 'sonnet',
    claudeEffort: 'high',
    geminiModel: '',
    hasGeminiKey: false,
  };
  LL.settings = { ...LL.defaults };
  const settingsListeners = new Set();
  LL.onSettings = (fn) => {
    settingsListeners.add(fn);
    return () => settingsListeners.delete(fn);
  };
  function applySettings(next) {
    LL.settings = { ...LL.defaults, ...(next || {}) };
    for (const fn of settingsListeners) {
      try {
        fn(LL.settings);
      } catch (e) {
        console.warn('[LeetLens]', e);
      }
    }
  }

  /* ------------------------------ bridge ------------------------------ */
  const pending = new Map();
  let seq = 0;
  LL.bridgeAlive = false;
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || typeof e.data !== 'object') return;
    const d = e.data;
    if (d.__ll === 'res' && pending.has(d.id)) {
      const p = pending.get(d.id);
      pending.delete(d.id);
      clearTimeout(p.timer);
      LL.bridgeAlive = true;
      d.ok ? p.resolve(d.result) : p.reject(new Error(d.error || 'Request failed'));
    } else if (d.__ll === 'settings') {
      LL.bridgeAlive = true;
      applySettings(d.settings);
    }
  });
  LL.rpc = (op, payload, timeout = 8000) =>
    new Promise((resolve, reject) => {
      const id = 'll' + ++seq + '_' + Date.now();
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(op.startsWith('ai.') ? 'The AI request timed out.' : 'LeetLens bridge did not respond.'));
      }, timeout);
      pending.set(id, { resolve, reject, timer });
      window.postMessage({ __ll: 'req', id, op, payload }, window.location.origin);
    });

  /* ------------------------------ storage ----------------------------- */
  const lsKey = (k) => 'leetlens:' + k;
  // If the bridge never answered (e.g. scripts injected without the extension), fall back to localStorage fast.
  let bridgeDown = false;
  const viaBridge = async (op, payload) => {
    if (bridgeDown && !LL.bridgeAlive) throw new Error('bridge down');
    try {
      return await LL.rpc(op, payload, 1500);
    } catch (e) {
      if (!LL.bridgeAlive) bridgeDown = true;
      throw e;
    }
  };
  LL.store = {
    async get(key, fallback = null) {
      try {
        const v = await viaBridge('storage.get', { key });
        return v === undefined || v === null ? fallback : v;
      } catch {
        try {
          const raw = localStorage.getItem(lsKey(key));
          return raw === null ? fallback : JSON.parse(raw);
        } catch {
          return fallback;
        }
      }
    },
    async set(key, value) {
      try {
        await viaBridge('storage.set', { key, value });
      } catch {
        try {
          localStorage.setItem(lsKey(key), JSON.stringify(value));
        } catch {
          /* quota */
        }
      }
    },
  };
  LL.loadSettings = async () => {
    try {
      applySettings(await LL.rpc('settings.get', {}, 1500));
    } catch {
      applySettings(LL.settings);
    }
    return LL.settings;
  };

  /* ------------------------------ editor ------------------------------ */
  LL.monaco = () => window.monaco || null;
  LL.codeEditors = () => {
    const m = LL.monaco();
    if (!m || !m.editor || !m.editor.getEditors) return [];
    return m.editor.getEditors().filter((ed) => {
      const model = ed.getModel && ed.getModel();
      if (!model) return false;
      const lang = model.getLanguageId();
      if (lang === 'plaintext') return false;
      const node = ed.getDomNode && ed.getDomNode();
      return !!node && node.isConnected;
    });
  };
  LL.getEditor = () => {
    const eds = LL.codeEditors();
    if (!eds.length) return null;
    const focused = eds.find((e) => e.hasTextFocus && e.hasTextFocus());
    if (focused) return focused;
    return eds.sort((a, b) => b.getModel().getLineCount() - a.getModel().getLineCount())[0];
  };
  LL.getCode = () => {
    const ed = LL.getEditor();
    return ed ? ed.getModel().getValue() : '';
  };
  LL.getLang = () => {
    const btn = document.querySelector('[data-e2e-locator="lang-selector-button"][data-e2e-lang]');
    if (btn) return btn.getAttribute('data-e2e-lang');
    const ed = LL.getEditor();
    return ed ? ed.getModel().getLanguageId() : '';
  };
  LL.getLangLabel = () => {
    const btn = document.querySelector('[data-e2e-locator="lang-selector-button"]');
    return btn ? btn.textContent.trim() : LL.getLang();
  };
  LL.setCode = (text) => {
    const ed = LL.getEditor();
    if (!ed) return false;
    const model = ed.getModel();
    ed.pushUndoStop();
    ed.executeEdits('leetlens', [{ range: model.getFullModelRange(), text }]);
    ed.pushUndoStop();
    return true;
  };
  LL.revealLine = (line) => {
    const ed = LL.getEditor();
    const m = LL.monaco();
    if (!ed || !m || !line) return;
    const model = ed.getModel();
    line = Math.max(1, Math.min(model.getLineCount(), line));
    ed.revealLineInCenter(line);
    ed.setSelection(new m.Selection(line, model.getLineFirstNonWhitespaceColumn(line) || 1, line, model.getLineMaxColumn(line)));
    const ids = ed.deltaDecorations([], [{ range: new m.Range(line, 1, line, 1), options: { isWholeLine: true, className: 'll-line-flash' } }]);
    setTimeout(() => ed.deltaDecorations(ids, []), 1600);
    ed.focus();
  };

  /* ------------------------------ problem ----------------------------- */
  LL.slug = () => {
    const m = /^\/problems\/([^/]+)/.exec(location.pathname);
    return m ? m[1] : null;
  };
  const problemCache = new Map();
  LL.fetchProblem = (slug = LL.slug()) => {
    if (!slug) return Promise.resolve(null);
    if (problemCache.has(slug)) return problemCache.get(slug);
    const query = `query leetlensQuestion($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        questionFrontendId title titleSlug difficulty likes dislikes isPaidOnly
        stats hints content
        topicTags { name slug }
        similarQuestions
        codeSnippets { langSlug code }
      }
    }`;
    const csrf = (document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/) || [])[1] || '';
    const p = fetch('/graphql/', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-csrftoken': csrf },
      body: JSON.stringify({ query, variables: { titleSlug: slug } }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((j) => {
        const q = j && j.data && j.data.question;
        if (!q) throw new Error('Problem not found');
        const safeParse = (s, d) => {
          try {
            return JSON.parse(s);
          } catch {
            return d;
          }
        };
        q.statsObj = safeParse(q.stats, {});
        q.similar = safeParse(q.similarQuestions, []);
        q.constraints = LL.analyzer.parseConstraints(q.content || '');
        q.text = LL.analyzer.htmlToText(q.content || '').replace(/\n{3,}/g, '\n\n').trim();
        return q;
      })
      .catch((e) => {
        problemCache.delete(slug);
        throw e;
      });
    problemCache.set(slug, p);
    return p;
  };

  /* ------------------------------ helpers ----------------------------- */
  LL.h = (tag, props, ...children) => {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'svg' && v) {
          // Static icon markup from LL.icons, parsed as SVG (no innerHTML).
          const doc = new DOMParser().parseFromString(v, 'image/svg+xml');
          el.appendChild(document.importNode(doc.documentElement, true));
        }
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  };
  /** Renders untrusted text with `inline code` support, safely. */
  LL.richText = (text) => {
    const frag = document.createDocumentFragment();
    String(text || '')
      .split(/(`[^`\n]+`)/g)
      .forEach((part) => {
        if (/^`[^`]+`$/.test(part)) frag.appendChild(LL.h('code', { class: 'll-code' }, part.slice(1, -1)));
        else if (part) frag.appendChild(document.createTextNode(part));
      });
    return frag;
  };
  LL.debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };
  LL.timeAgo = (ts) => {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return Math.round(s / 86400) + 'd ago';
  };
  LL.copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = LL.h('textarea', { style: { position: 'fixed', opacity: '0' } });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  };
  LL.hash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  };
  LL.toast = (msg, kind = 'ok') => {
    let host = document.querySelector('.ll-toasts');
    if (!host) {
      host = LL.h('div', { class: 'll-toasts' });
      document.body.appendChild(host);
    }
    const t = LL.h('div', { class: 'll-toast ll-toast--' + kind }, msg);
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('ll-toast--in'));
    setTimeout(() => {
      t.classList.remove('ll-toast--in');
      setTimeout(() => t.remove(), 250);
    }, 2200);
  };
  LL.providerLabel = (s = LL.settings) => {
    if (s.provider === 'gemini') return (s.geminiModel || 'Gemini').replace(/^models\//, '');
    const names = { opus: 'Claude Opus', sonnet: 'Claude Sonnet', haiku: 'Claude Haiku' };
    return (names[s.claudeModel] || s.claudeModel) + ' · ' + s.claudeEffort;
  };

  /* ------------------------------ icons ------------------------------- */
  const svg = (path, vb = '0 0 24 24') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  LL.icons = {
    analyze: svg('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),
    sparkle: svg('<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
    close: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
    refresh: svg('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>'),
    note: svg('<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4"/><path d="M8 9h8M8 13h5"/>'),
    camera: svg('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>'),
    warn: svg('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 18h.01"/>'),
    error: svg('<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>'),
    check: svg('<path d="M5 12l5 5L20 7"/>'),
    copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
    trash: svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
    restore: svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/>'),
    eye: svg('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>'),
    bulb: svg('<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    memory: svg('<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 6V3M12 6V3M16 6V3M8 21v-3M12 21v-3M16 21v-3"/>'),
    target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    link: svg('<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  };
  LL.icon = (name, cls = '') => LL.h('span', { class: 'll-ico ' + cls, svg: LL.icons[name] || '' });
})();
