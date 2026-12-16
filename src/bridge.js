/*
 * LeetLens — isolated-world bridge. Relays storage and AI requests from the
 * page-world runtime to chrome.* APIs, and pushes settings changes back.
 * Only whitelisted operations pass; API keys never leave the extension.
 */
(() => {
  'use strict';
  if (window.__leetlensBridge) return;
  window.__leetlensBridge = true;

  const DEFAULTS = {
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
  };
  const KEY_RE = /^(notes|snaps|ai):[\w:.\-]{1,200}$/;

  async function publicSettings() {
    const [{ settings }, { geminiKey }] = await Promise.all([chrome.storage.sync.get('settings'), chrome.storage.local.get('geminiKey')]);
    return { ...DEFAULTS, ...(settings || {}), hasGeminiKey: !!geminiKey };
  }
  const post = (msg) => window.postMessage(msg, window.location.origin);
  const pushSettings = async () => post({ __ll: 'settings', settings: await publicSettings() });

  const bg = (op, payload) =>
    new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ __ll: 'bg', op, payload }, (res) => {
        const err = chrome.runtime.lastError;
        if (err) return reject(new Error(err.message));
        if (!res) return reject(new Error('No response from extension'));
        res.ok ? resolve(res.result) : reject(new Error(res.error));
      });
    });

  async function handle(op, payload) {
    switch (op) {
      case 'settings.get':
        return publicSettings();
      case 'storage.get': {
        if (!KEY_RE.test(payload.key)) throw new Error('Invalid key');
        const r = await chrome.storage.local.get('ll:' + payload.key);
        return r['ll:' + payload.key];
      }
      case 'storage.set': {
        if (!KEY_RE.test(payload.key)) throw new Error('Invalid key');
        const json = JSON.stringify(payload.value === undefined ? null : payload.value);
        if (json.length > 400000) throw new Error('Value too large');
        if (payload.value === null || payload.value === undefined) await chrome.storage.local.remove('ll:' + payload.key);
        else await chrome.storage.local.set({ ['ll:' + payload.key]: payload.value });
        return true;
      }
      case 'ai.request': {
        const p = payload || {};
        if (!['optimal', 'review'].includes(p.task)) throw new Error('Invalid task');
        // pass only the expected structured fields
        const clean = {
          task: p.task,
          lang: String(p.lang || '').slice(0, 40),
          langLabel: String(p.langLabel || '').slice(0, 40),
          code: String(p.code || '').slice(0, 40000),
          heuristic: p.heuristic ? { time: String(p.heuristic.time || '').slice(0, 40), space: String(p.heuristic.space || '').slice(0, 40) } : null,
          problem: {
            id: String((p.problem && p.problem.id) || '').slice(0, 10),
            title: String((p.problem && p.problem.title) || '').slice(0, 200),
            difficulty: String((p.problem && p.problem.difficulty) || '').slice(0, 20),
            tags: ((p.problem && p.problem.tags) || []).slice(0, 15).map((t) => String(t).slice(0, 40)),
            text: String((p.problem && p.problem.text) || '').slice(0, 12000),
          },
        };
        return bg('ai.request', clean);
      }
      default:
        throw new Error('Unknown op');
    }
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== window.location.origin) return;
    const d = e.data;
    if (!d || d.__ll !== 'req' || typeof d.op !== 'string') return;
    handle(d.op, d.payload || {})
      .then((result) => post({ __ll: 'res', id: d.id, ok: true, result }))
      .catch((err) => post({ __ll: 'res', id: d.id, ok: false, error: String((err && err.message) || err) }));
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if ((area === 'sync' && changes.settings) || (area === 'local' && changes.geminiKey)) pushSettings();
  });
  pushSettings();
})();
