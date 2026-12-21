/* LeetLens — popup / options page. */
(() => {
  'use strict';
  const M = window.LeetLensModels;
  const $ = (id) => document.getElementById(id);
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
    geminiModels: null,
  };
  let settings = { ...DEFAULTS };

  const params = new URLSearchParams(location.search);
  if (params.has('welcome')) $('welcome').hidden = false;
  $('finishSetup').addEventListener('click', async () => {
    await chrome.storage.sync.set({ settings: { ...settings, setupDone: true } });
    location.href = 'https://leetcode.com/problems/two-sum/';
  });
  if (!chrome.extension.getViews || window.innerWidth > 500) document.body.classList.add('page');
  $('ver').textContent = 'v' + chrome.runtime.getManifest().version;

  const save = async (patch) => {
    settings = { ...settings, ...patch };
    await chrome.storage.sync.set({ settings });
  };
  const bg = (op, payload) =>
    new Promise((resolve, reject) =>
      chrome.runtime.sendMessage({ __ll: 'bg', op, payload }, (res) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        res && res.ok ? resolve(res.result) : reject(new Error((res && res.error) || 'Failed'));
      })
    );
  const setStatus = (el, text, kind) => {
    el.textContent = text;
    el.className = 'status' + (kind ? ' ' + kind : '');
  };
  const fill = (select, items, value) => {
    select.replaceChildren(
      ...items.map((m) => {
        const o = document.createElement('option');
        o.value = m.id;
        o.textContent = m.note ? `${m.label} — ${m.note}` : m.label;
        return o;
      })
    );
    if (value && items.some((m) => m.id === value)) select.value = value;
  };

  /* ---------------- Firefox data consent ---------------- */
  // Only the Firefox build declares optional data collection in its manifest.
  const dataCollection = chrome.runtime.getManifest().browser_specific_settings?.gecko?.data_collection_permissions;
  const consentApi = typeof browser !== 'undefined' && browser.permissions;
  const WANT = { data_collection: ['websiteContent'] };
  async function refreshConsent() {
    if (!consentApi || !dataCollection?.optional?.includes('websiteContent')) return;
    let granted = true;
    try {
      granted = await consentApi.contains(WANT);
    } catch (_) {
      /* Firefox without data_collection support */
    }
    $('consent').hidden = granted;
  }
  $('consentBtn').addEventListener('click', () => {
    // Firefox closes toolbar popups when its permission prompt opens, so ask from a tab.
    if (!document.body.classList.contains('page')) {
      chrome.runtime.openOptionsPage();
      window.close();
      return;
    }
    consentApi.request(WANT).then(refreshConsent, refreshConsent); // must run inside the click
  });
  refreshConsent();

  /* ---------------- provider ---------------- */
  function showProvider(p) {
    for (const b of document.querySelectorAll('[data-provider]')) b.setAttribute('aria-selected', String(b.dataset.provider === p));
    $('claudePane').hidden = p !== 'claude';
    $('geminiPane').hidden = p !== 'gemini';
  }
  for (const b of document.querySelectorAll('[data-provider]')) {
    b.addEventListener('click', async () => {
      await save({ provider: b.dataset.provider });
      showProvider(b.dataset.provider);
    });
  }

  /* ---------------- claude ---------------- */
  fill($('claudeModel'), M.CLAUDE_MODELS);
  fill($('claudeEffort'), M.EFFORTS);
  $('claudeModel').addEventListener('change', (e) => save({ claudeModel: e.target.value }));
  $('claudeEffort').addEventListener('change', (e) => save({ claudeEffort: e.target.value }));
  async function testClaude(auto = false) {
    setStatus($('claudeStatus'), 'Checking…', 'busy');
    $('claudeTest').disabled = true;
    try {
      const r = await bg('claude.ping');
      setStatus($('claudeStatus'), 'Connected · ' + r.claude, 'ok');
      $('claudeHelp').open = false;
    } catch (e) {
      if (auto) {
        setStatus($('claudeStatus'), 'Not set up (optional)');
      } else {
        setStatus($('claudeStatus'), /not installed|not found/i.test(e.message) ? 'Bridge not installed' : e.message, 'bad');
        $('claudeHelp').open = true;
      }
    } finally {
      $('claudeTest').disabled = false;
    }
  }
  $('claudeTest').addEventListener('click', () => testClaude(false));

  /* ---------------- gemini ---------------- */
  $('toggleKey').addEventListener('click', () => {
    const i = $('geminiKey');
    i.type = i.type === 'password' ? 'text' : 'password';
  });
  $('geminiModel').addEventListener('change', (e) => save({ geminiModel: e.target.value }));
  async function verifyGemini(key) {
    setStatus($('geminiStatus'), 'Verifying…', 'busy');
    try {
      const r = await bg('gemini.test', { key });
      const models = r.models && r.models.length ? r.models : M.GEMINI_FALLBACK;
      const keep = models.some((m) => m.id === settings.geminiModel) ? settings.geminiModel : models[0].id;
      fill($('geminiModel'), models, keep);
      await save({ geminiModel: keep, geminiModels: models.slice(0, 40) });
      setStatus($('geminiStatus'), 'Key verified · ' + models.length + ' models', 'ok');
      return true;
    } catch (e) {
      setStatus($('geminiStatus'), e.message, 'bad');
      return false;
    }
  }
  $('geminiSave').addEventListener('click', async () => {
    const key = $('geminiKey').value.trim();
    if (!key) return setStatus($('geminiStatus'), 'Paste a key first', 'bad');
    if (await verifyGemini(key)) {
      await chrome.storage.local.set({ geminiKey: key });
      $('geminiKey').value = '';
      $('geminiKey').placeholder = '•••••••• saved (paste to replace)';
      await save({ provider: 'gemini' });
      showProvider('gemini');
    }
  });
  $('geminiClear').addEventListener('click', async () => {
    await chrome.storage.local.remove('geminiKey');
    $('geminiKey').placeholder = 'Paste your Gemini API key';
    setStatus($('geminiStatus'), 'No key saved');
  });

  /* ---------------- toggles ---------------- */
  for (const input of document.querySelectorAll('[data-key]')) {
    input.addEventListener('change', () => save({ [input.dataset.key]: input.checked }));
  }

  /* ---------------- init ---------------- */
  (async () => {
    const [{ settings: stored }, { geminiKey }] = await Promise.all([chrome.storage.sync.get('settings'), chrome.storage.local.get('geminiKey')]);
    settings = { ...DEFAULTS, ...(stored || {}) };
    showProvider(settings.provider);
    $('claudeModel').value = settings.claudeModel;
    $('claudeEffort').value = settings.claudeEffort;
    fill($('geminiModel'), settings.geminiModels || M.GEMINI_FALLBACK, settings.geminiModel);
    for (const input of document.querySelectorAll('[data-key]')) input.checked = !!settings[input.dataset.key];
    if (geminiKey) {
      $('geminiKey').placeholder = '•••••••• saved (paste to replace)';
      setStatus($('geminiStatus'), 'Key saved', 'ok');
    }
    if (settings.provider === 'claude') testClaude(true);
  })();
})();
