/*
 * LeetLens — background script (service worker in Chrome, event page in Firefox).
 * Routes AI requests to either the local Claude Code CLI (via a native
 * messaging host) or the Gemini API with the user's own key. The key is
 * read from chrome.storage.local here and never handed to web pages.
 */
// Chrome runs this as a service worker; Firefox loads prompts.js and models.js
// itself (manifest background.scripts), where importScripts does not exist.
if (typeof importScripts === 'function') importScripts('prompts.js', 'models.js');

const NATIVE_HOST = 'com.leetlens.claude';
// Firefox build only: built-in data consent before page content leaves the browser.
const DATA_CONSENT = { data_collection: ['websiteContent'] };
const NEEDS_CONSENT = (() => {
  const dc = chrome.runtime.getManifest().browser_specific_settings?.gecko?.data_collection_permissions;
  return !!(dc && dc.optional && dc.optional.includes('websiteContent'));
})();
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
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

chrome.runtime.onInstalled.addListener(async (details) => {
  const { settings } = await chrome.storage.sync.get('settings');
  await chrome.storage.sync.set({ settings: { ...DEFAULTS, ...(settings || {}) } });
  if (details.reason === 'install') chrome.tabs.create({ url: 'popup/popup.html?welcome=1' });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.__ll !== 'bg') return false;
  // Only accept messages from our own extension contexts.
  if (sender.id !== chrome.runtime.id) return false;
  handle(msg)
    .then((result) => sendResponse({ ok: true, result }))
    .catch((e) => sendResponse({ ok: false, error: String((e && e.message) || e) }));
  return true;
});

async function getSettings() {
  const { settings } = await chrome.storage.sync.get('settings');
  return { ...DEFAULTS, ...(settings || {}) };
}
async function getGeminiKey() {
  const { geminiKey } = await chrome.storage.local.get('geminiKey');
  return geminiKey || '';
}

async function ensureConsent() {
  if (!NEEDS_CONSENT || typeof browser === 'undefined' || !browser.permissions) return;
  let granted = true;
  try {
    granted = await browser.permissions.contains(DATA_CONSENT);
  } catch (_) {
    /* older Firefox without data_collection support: nothing to ask */
  }
  if (!granted) throw new Error('Firefox needs your OK first: open the LeetLens toolbar popup and click "Allow AI data sharing".');
}

async function handle(msg) {
  switch (msg.op) {
    case 'ai.request':
      return aiRequest(msg.payload || {});
    case 'claude.ping':
      return nativeCall({ type: 'ping' }, 15000);
    case 'gemini.models':
      return listGeminiModels(msg.payload && msg.payload.key);
    case 'gemini.test':
      return testGemini(msg.payload && msg.payload.key, msg.payload && msg.payload.model);
    default:
      throw new Error('Unknown op ' + msg.op);
  }
}

/* --------------------------------- AI --------------------------------- */
async function aiRequest(payload) {
  const task = payload.task;
  if (!LeetLensPrompts.build[task]) throw new Error('Unknown AI task');
  await ensureConsent();
  const { system, prompt } = LeetLensPrompts.build[task](payload);
  const s = await getSettings();
  const started = Date.now();
  let text;
  let model;
  if (s.provider === 'gemini') {
    const key = await getGeminiKey();
    if (!key) throw new Error('Add your Gemini API key in the LeetLens popup first.');
    model = s.geminiModel || LeetLensModels.GEMINI_FALLBACK[0].id;
    text = await geminiGenerate(key, model, system, prompt);
  } else {
    model = s.claudeModel;
    const res = await nativeCall({ type: 'prompt', system, prompt, model: s.claudeModel, effort: s.claudeEffort }, 240000);
    text = res.text;
    model = res.model || model;
  }
  const data = LeetLensPrompts.parseJson(text);
  return { data, provider: s.provider, model, effort: s.provider === 'claude' ? s.claudeEffort : undefined, ms: Date.now() - started };
}

/* ---------------------------- Claude Code ----------------------------- */
function nativeCall(message, timeoutMs) {
  return new Promise((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => {
      done = true;
      reject(new Error('Claude Code did not answer in time.'));
    }, timeoutMs);
    try {
      chrome.runtime.sendNativeMessage(NATIVE_HOST, message, (res) => {
        if (done) return;
        clearTimeout(timer);
        const err = chrome.runtime.lastError;
        if (err) {
          const m = err.message || String(err);
          if (/not found|Specified native messaging host|No such native application/i.test(m)) {
            reject(new Error('Claude Code bridge not installed. Run native-host/install.sh from the LeetLens folder, then restart your browser.'));
          } else if (/Access to the specified native messaging host is forbidden|not allowed for this extension|does not have permission/i.test(m)) {
            reject(new Error('The Claude Code bridge is installed for a different extension ID. Re-run native-host/install.sh.'));
          } else reject(new Error(m));
          return;
        }
        if (!res) return reject(new Error('Empty response from Claude Code bridge.'));
        if (!res.ok) return reject(new Error(res.error || 'Claude Code failed.'));
        resolve(res);
      });
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

/* ------------------------------- Gemini ------------------------------- */
async function geminiFetch(path, key, init = {}) {
  const res = await fetch(GEMINI_BASE + path, {
    ...init,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key, ...(init.headers || {}) },
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const msg = (body && body.error && body.error.message) || 'Gemini API error ' + res.status;
    if (res.status === 400 && /API key not valid/i.test(msg)) throw new Error('Gemini rejected the API key. Check it in the popup.');
    throw new Error(msg);
  }
  return body;
}
async function listGeminiModels(keyOverride) {
  const key = keyOverride || (await getGeminiKey());
  if (!key) throw new Error('No Gemini API key saved.');
  const out = [];
  let pageToken = '';
  for (let i = 0; i < 5; i++) {
    const body = await geminiFetch('/models?pageSize=1000' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : ''), key);
    out.push(...(body.models || []));
    pageToken = body.nextPageToken;
    if (!pageToken) break;
  }
  return LeetLensModels.rankGemini(out);
}
async function geminiGenerate(key, model, system, prompt) {
  const body = await geminiFetch('/models/' + encodeURIComponent(model) + ':generateContent', key, {
    method: 'POST',
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
  });
  const cand = body && body.candidates && body.candidates[0];
  if (!cand) throw new Error((body && body.promptFeedback && body.promptFeedback.blockReason) || 'Gemini returned no answer.');
  const text = ((cand.content && cand.content.parts) || [])
    .filter((p) => !p.thought)
    .map((p) => p.text || '')
    .join('');
  if (!text) throw new Error('Gemini returned an empty answer (' + (cand.finishReason || 'unknown') + ').');
  return text;
}
async function testGemini(key, model) {
  const models = await listGeminiModels(key);
  return { ok: true, models, model: model || (models[0] && models[0].id) };
}
