/*
 * LeetLens — model catalogues. Ordered most capable → fastest so the most
 * powerful option is always at the top of the picker.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LeetLensModels = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CLAUDE_MODELS = [
    { id: 'opus', label: 'Claude Opus', note: 'Most capable · slower' },
    { id: 'sonnet', label: 'Claude Sonnet', note: 'Recommended · fast & accurate' },
    { id: 'haiku', label: 'Claude Haiku', note: 'Fastest · lightest' },
  ];
  const EFFORTS = [
    { id: 'max', label: 'Max' },
    { id: 'xhigh', label: 'Extra high' },
    { id: 'high', label: 'High (recommended)' },
    { id: 'medium', label: 'Medium' },
    { id: 'low', label: 'Low' },
  ];
  // Used until the live list is fetched with the user's key.
  const GEMINI_FALLBACK = [
    { id: 'gemini-3-pro-preview', label: 'Gemini 3 Pro (preview)' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite' },
  ];

  const EXCLUDE = /embedding|aqa|imagen|veo|tts|image|audio|live|robotics|computer-use|learnlm|gemma|nano|vision|thinking-exp|-exp-\d|banana|lyria|native/i;

  function tierOf(id) {
    if (/ultra/i.test(id)) return 5;
    if (/pro/i.test(id)) return 4;
    if (/flash-lite|lite/i.test(id)) return 2;
    if (/flash/i.test(id)) return 3;
    return 1;
  }
  function versionOf(id) {
    const m = /gemini-(\d+(?:\.\d+)?)/i.exec(id);
    return m ? parseFloat(m[1]) : 0;
  }
  /** Normalise + rank the raw `models.list` response. */
  function rankGemini(raw) {
    const list = (raw || [])
      .filter((m) => m && m.name && /gemini/i.test(m.name))
      .filter((m) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => ({ id: m.name.replace(/^models\//, ''), label: m.displayName || m.name.replace(/^models\//, ''), raw: m }))
      .filter((m) => !EXCLUDE.test(m.id));
    // drop dated snapshots when the undated alias exists (e.g. -preview-05-20, -001)
    const ids = new Set(list.map((m) => m.id));
    const dedup = list.filter((m) => {
      const bases = [
        m.id.replace(/-(\d{2}-\d{2}|\d{3}|\d{4}-\d{2}-\d{2})$/, ''),
        m.id.replace(/-preview-\d{2}-\d{2}$/, '-preview'),
        m.id.replace(/-preview-\d{2}-\d{2}$/, ''),
      ];
      return !bases.some((b) => b !== m.id && ids.has(b));
    });
    dedup.sort((a, b) => {
      const v = versionOf(b.id) - versionOf(a.id);
      if (v) return v;
      const t = tierOf(b.id) - tierOf(a.id);
      if (t) return t;
      const latestA = /latest/.test(a.id) ? 1 : 0;
      const latestB = /latest/.test(b.id) ? 1 : 0;
      if (latestA !== latestB) return latestA - latestB;
      const prevA = /preview|exp/.test(a.id) ? 1 : 0;
      const prevB = /preview|exp/.test(b.id) ? 1 : 0;
      if (prevA !== prevB) return prevA - prevB;
      return a.id.length - b.id.length;
    });
    return dedup.map(({ id, label }) => ({ id, label }));
  }

  return { CLAUDE_MODELS, EFFORTS, GEMINI_FALLBACK, rankGemini };
});
