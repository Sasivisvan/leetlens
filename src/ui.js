/*
 * LeetLens — UI: toolbar button + analysis panel that sits over the
 * description pane and follows LeetCode's own theme tokens.
 */
(() => {
  'use strict';
  const LL = window.__LeetLens;
  if (!LL || LL.uiReady) return;
  LL.uiReady = true;
  const h = LL.h;
  const A = () => LL.analyzer;

  const state = {
    open: false,
    tab: 'analysis',
    slug: null,
    result: null,
    codeHash: '',
    isStarter: false,
    problem: null,
    problemErr: null,
    ai: { optimal: { status: 'idle' }, review: { status: 'idle' } },
    revealed: new Set(),
  };
  LL.state = state;
  let panel = null;
  let bodyEl = null;
  const tabEls = {};
  let placeTimer = null;

  /* ============================ toolbar ============================ */
  function injectButton() {
    if (document.querySelector('.ll-toolbar-group')) return true;
    const submit = document.querySelector('[data-e2e-locator="console-submit-button"]');
    const group = submit && submit.closest('.group');
    const row = group && group.parentElement;
    if (!row) return false;
    const sep = h('div', { class: 'll-toolbar-sep w-[1px] flex-none bg-layer-bg-gray dark:bg-layer-bg-gray' });
    const btn = h(
      'button',
      {
        class: 'll-toolbar-btn font-medium items-center whitespace-nowrap focus:outline-none inline-flex rounded-none bg-transparent dark:bg-transparent text-text-primary dark:text-text-primary p-1.5',
        title: 'LeetLens — analyze complexity (⌥A / Alt+A)',
        'aria-label': 'Analyze',
        type: 'button',
        onclick: () => LL.togglePanel(),
      },
      LL.icon('analyze', 'll-toolbar-ico'),
      h('span', { class: 'll-toolbar-label' }, 'Analyze')
    );
    const wrap = h('div', { class: 'll-toolbar-group group flex flex-none items-center justify-center hover:bg-fill-quaternary dark:hover:bg-fill-quaternary' }, btn);
    row.appendChild(sep);
    row.appendChild(wrap);
    return true;
  }
  LL.injectButton = injectButton;

  /* ============================= panel ============================= */
  const TABS = [
    ['analysis', 'Analysis', 'analyze'],
    ['problem', 'Problem', 'info'],
    ['notes', 'Notes', 'note'],
    ['snapshots', 'Snapshots', 'camera'],
  ];
  function buildPanel() {
    if (panel && panel.isConnected) return;
    panel = h('div', { class: 'll-panel', role: 'dialog', 'aria-label': 'LeetLens', tabindex: '-1' });
    const bar = h(
      'div',
      { class: 'll-tabbar' },
      TABS.map(([id, label, icon]) => (tabEls[id] = h('button', { class: 'll-tab', type: 'button', onclick: () => setTab(id) }, LL.icon(icon), h('span', null, label)))),
      h('div', { class: 'll-spacer' }),
      h('span', { class: 'll-brand', title: 'LeetLens ' + LL.VERSION }, LL.icon('sparkle'), 'LeetLens'),
      h('button', { class: 'll-icon-btn', type: 'button', title: 'Close (Esc)', 'aria-label': 'Close', onclick: () => LL.closePanel() }, LL.icon('close'))
    );
    bodyEl = h('div', { class: 'll-body' });
    panel.append(bar, bodyEl);
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        LL.closePanel();
      }
    });
    document.body.appendChild(panel);
  }
  function anchorEl() {
    const sets = [...document.querySelectorAll('.flexlayout__tabset')];
    const byLabel = sets.find((s) => [...s.querySelectorAll('.flexlayout__tab_button_content, .flexlayout__tab_button')].some((b) => /^\s*Description\s*$/i.test(b.textContent)));
    if (byLabel) return byLabel;
    const ed = LL.getEditor();
    const er = ed && ed.getDomNode() && ed.getDomNode().getBoundingClientRect();
    const candidates = sets
      .map((s) => ({ s, r: s.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 260 && r.height > 240)
      .filter(({ r }) => !er || r.right <= er.left + 4 || r.left >= er.right - 4);
    candidates.sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height);
    return candidates.length ? candidates[0].s : null;
  }
  function place() {
    if (!panel || !state.open) return;
    const el = anchorEl();
    const r = el && el.getBoundingClientRect();
    if (r && r.width > 260 && r.height > 240) {
      panel.classList.remove('ll-panel--drawer');
      panel.style.left = r.left + 'px';
      panel.style.top = r.top + 'px';
      panel.style.width = r.width + 'px';
      panel.style.height = r.height + 'px';
    } else {
      panel.classList.add('ll-panel--drawer');
      panel.style.left = panel.style.top = panel.style.width = panel.style.height = '';
    }
  }
  LL.openPanel = (tab) => {
    buildPanel();
    state.open = true;
    if (tab) state.tab = tab;
    panel.classList.add('ll-panel--open');
    document.querySelector('.ll-toolbar-btn')?.classList.add('ll-toolbar-btn--active');
    place();
    clearInterval(placeTimer);
    placeTimer = setInterval(place, 350);
    setTab(state.tab);
    LL.refresh({ fetch: true });
    panel.focus({ preventScroll: true });
  };
  LL.closePanel = () => {
    state.open = false;
    clearInterval(placeTimer);
    if (panel) panel.classList.remove('ll-panel--open');
    document.querySelector('.ll-toolbar-btn')?.classList.remove('ll-toolbar-btn--active');
  };
  LL.togglePanel = (tab) => (state.open && (!tab || tab === state.tab) ? LL.closePanel() : LL.openPanel(tab));
  window.addEventListener('resize', () => place());

  function setTab(id) {
    if (state.tab !== id && bodyEl) bodyEl.scrollTop = 0;
    state.tab = id;
    for (const [k, el] of Object.entries(tabEls)) el.classList.toggle('ll-tab--active', k === id);
    render();
  }
  function render() {
    if (!panel || !state.open) return;
    const keep = bodyEl.scrollTop;
    const renderers = { analysis: renderAnalysis, problem: renderProblem, notes: renderNotes, snapshots: renderSnapshots };
    bodyEl.replaceChildren(renderers[state.tab]());
    bodyEl.scrollTop = keep;
  }
  LL.render = render;

  /* ========================= data refresh ========================== */
  function resetForSlug(slug) {
    state.slug = slug;
    state.problem = null;
    state.problemErr = null;
    state.result = null;
    state.ai = { optimal: { status: 'idle' }, review: { status: 'idle' } };
    state.revealed = new Set();
  }
  LL.refresh = async ({ fetch } = {}) => {
    const slug = LL.slug();
    if (slug !== state.slug) resetForSlug(slug);
    analyzeNow();
    if (fetch && !state.problem && slug) {
      try {
        const p = await LL.fetchProblem(slug);
        if (state.slug !== slug) return;
        state.problem = p;
        analyzeNow();
        const cached = await LL.store.get('ai:optimal:' + slug);
        if (cached && cached.res && state.ai.optimal.status === 'idle') state.ai.optimal = { status: 'done', res: cached.res, at: cached.at, cached: true };
        analyzeNow();
      } catch (e) {
        state.problemErr = e.message;
        render();
      }
    }
  };
  function isStarter(code, lang) {
    const p = state.problem;
    const norm = (s) => String(s || '').replace(/\s+/g, '');
    if (!norm(code)) return true;
    if (!p || !p.codeSnippets) return false;
    const snip = p.codeSnippets.find((s) => s.langSlug === lang);
    return !!snip && norm(snip.code) === norm(code);
  }
  function analyzeNow() {
    const code = LL.getCode();
    const lang = LL.getLang();
    try {
      state.result = A().analyze(code, lang, { constraints: state.problem && state.problem.constraints });
    } catch (e) {
      console.warn('[LeetLens] analyzer error', e);
      state.result = null;
    }
    state.codeHash = LL.hash(code + '\u0000' + lang);
    state.isStarter = isStarter(code, lang);
    if (state.tab === 'analysis') render();
  }
  LL.analyzeNow = analyzeNow;

  /* ========================== components =========================== */
  const card = (title, icon, right, ...content) => h('section', { class: 'll-card' }, h('header', { class: 'll-card-head' }, h('div', { class: 'll-card-title' }, icon ? LL.icon(icon) : null, title), right ? h('div', { class: 'll-card-right' }, right) : null), ...content);
  const pill = (text, kind = '') => h('span', { class: 'll-pill ' + (kind ? 'll-pill--' + kind : '') }, text);
  const lineLink = (line) => (line ? h('button', { class: 'll-line', type: 'button', title: 'Jump to line ' + line, onclick: () => LL.revealLine(line) }, 'L' + line) : null);
  const btn = (label, onclick, opts = {}) => h('button', { class: 'll-btn ' + (opts.primary ? 'll-btn--primary' : '') + (opts.small ? ' ll-btn--sm' : ''), type: 'button', onclick, disabled: opts.disabled, title: opts.title }, opts.icon ? LL.icon(opts.icon) : null, label);
  const iconBtn = (icon, title, onclick) => h('button', { class: 'll-icon-btn', type: 'button', title, 'aria-label': title, onclick }, LL.icon(icon));
  function spoiler(text, key) {
    if (!LL.settings.spoilerFree || state.revealed.has(key)) return h('span', { class: 'll-spoiler ll-spoiler--shown' }, text);
    return h(
      'button',
      {
        class: 'll-spoiler',
        type: 'button',
        title: 'Click to reveal',
        onclick: (e) => {
          state.revealed.add(key);
          e.currentTarget.replaceWith(h('span', { class: 'll-spoiler ll-spoiler--shown' }, text));
        },
      },
      text
    );
  }
  function withLineLinks(text) {
    const frag = document.createDocumentFragment();
    String(text || '')
      .split(/(\bL\d{1,4}\b|\blines? \d{1,4}\b)/g)
      .forEach((part) => {
        const m = /(\d{1,4})/.exec(part);
        if (m && /^(L\d|lines? \d)/.test(part)) frag.appendChild(lineLink(+m[1]));
        else if (part) frag.appendChild(LL.richText(part));
      });
    return frag;
  }

  /* ---------------- Big-O parsing for AI vs heuristic -------------- */
  function parseBigO(s) {
    if (!s) return null;
    let t = String(s).trim();
    const m = /[OΘΩ]\s*\((.*)\)/.exec(t);
    if (m) t = m[1];
    t = t
      .toLowerCase()
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/⁴/g, '^4')
      .replace(/ⁿ/g, '^n')
      .replace(/√\s*\(?([a-z])\)?|sqrt\s*\(\s*([a-z])\s*\)/g, (_, a, b) => (a || b) + '^0.5')
      .replace(/\s+/g, '');
    const parts = t.split('+');
    let best = null;
    for (const part of parts) {
      const c = { e: 0, l: 0, x: 0, f: false };
      let p = part;
      if (/!/.test(p)) {
        c.f = true;
        p = p.replace(/[a-z]!/g, '');
      }
      const ex = /(\d+)\^\(?[a-z]/.exec(p);
      if (ex) {
        c.x = +ex[1];
        p = p.replace(/\d+\^\(?[a-z]+\)?/g, '');
      }
      // min(a, b) ≤ a ; max(a, b) ~ a + b
      p = p.replace(/min\(([^,()]+),[^()]*\)/g, '$1').replace(/max\(([^,()]+),([^()]*)\)/g, '$1');
      const logs = p.match(/log(\^?\d)?/g) || [];
      for (const lg of logs) c.l += /\d/.test(lg) ? +lg.replace(/\D/g, '') : 1;
      p = p.replace(/log(\^?\d)?(\(?[a-z0-9]*\)?)?/g, '');
      // single-letter variables only (ignore words such as "alphabet")
      const vars = p.match(/(?<![a-z])[a-z](?![a-z])(\^\d+(\.\d+)?)?/g) || [];
      for (const v of vars) c.e += v.includes('^') ? parseFloat(v.split('^')[1]) : 1;
      if (!best || cmpC(c, best) > 0) best = c;
    }
    return best;
  }
  function cmpC(a, b) {
    if (a.f !== b.f) return a.f ? 1 : -1;
    if (a.x !== b.x) return a.x - b.x;
    if (a.e !== b.e) return a.e - b.e;
    return a.l - b.l;
  }
  LL.parseBigO = parseBigO;
  function compareBadge(yours, optimal) {
    const a = parseBigO(yours);
    const b = parseBigO(optimal);
    if (!a || !b) return null;
    const d = cmpC(a, b);
    if (d === 0) return pill('Optimal', 'ok');
    if (d > 0) return pill('Can improve', 'warn');
    return pill('Below target?', 'info');
  }

  /* =========================== analysis ============================ */
  function renderAnalysis() {
    const root = h('div', { class: 'll-stack' });
    const r = state.result;
    const s = LL.settings;
    const lang = LL.getLangLabel();

    // ---- your solution ----
    const head = h(
      'div',
      { class: 'll-hero' },
      h('div', { class: 'll-hero-top' }, h('div', { class: 'll-hero-title' }, 'Your solution'), h('div', { class: 'll-hero-meta' }, pill(lang || '—'), r ? pill(r.confidence + ' confidence', r.confidence === 'high' ? 'ok' : r.confidence === 'medium' ? 'info' : 'warn') : null, s.liveAnalysis ? h('span', { class: 'll-live', title: 'Re-analyzes as you type' }, h('i'), 'Live') : null, iconBtn('refresh', 'Re-analyze', () => analyzeNow())))
    );
    root.appendChild(head);
    if (!r) {
      head.appendChild(h('div', { class: 'll-empty' }, 'Open a problem with the code editor to analyze.'));
      return root;
    }
    if (state.isStarter) {
      head.appendChild(h('div', { class: 'll-empty' }, LL.icon('bulb'), h('div', null, h('b', null, 'Starter code detected. '), 'Write your solution and the analysis updates live. You can already ask AI for the optimal target below.')));
    } else {
      const v = r.verdict;
      head.appendChild(
        h(
          'div',
          { class: 'll-stats' },
          stat('Time', r.time.label, 'clock', state.ai.optimal.res ? compareBadge(r.time.label, state.ai.optimal.res.data.optimal_time) : null),
          stat('Space', r.space.label, 'memory', state.ai.optimal.res ? compareBadge(r.space.label, state.ai.optimal.res.data.optimal_space) : null),
          v
            ? h(
                'div',
                { class: 'll-stat ll-stat--verdict ll-verdict--' + v.level },
                h('div', { class: 'll-stat-label' }, LL.icon(v.level === 'ok' ? 'check' : v.level === 'warn' ? 'warn' : 'error'), 'Time limit'),
                h('div', { class: 'll-stat-value ll-stat-value--sm' }, v.text),
                h('div', { class: 'll-stat-sub' }, '≈ ' + A().fmtBig(Math.pow(10, Math.max(0, Math.min(v.opsLog10, 99)))) + ' ops at n = ' + A().fmtBig(v.N))
              )
            : h('div', { class: 'll-stat ll-stat--verdict' }, h('div', { class: 'll-stat-label' }, LL.icon('target'), 'Time limit'), h('div', { class: 'll-stat-value ll-stat-value--sm ll-muted' }, state.problem ? 'No size constraint found' : 'Loading constraints…'))
        )
      );
    }

    // ---- optimal (AI) ----
    root.appendChild(renderOptimalCard());
    if (!state.isStarter) root.appendChild(renderReviewCard());

    if (!state.isStarter) {
      // ---- breakdown ----
      const rows = r.time.items.map((it) => h('div', { class: 'll-row' + (it.dominant ? ' ll-row--dom' : '') }, h('span', { class: 'll-cx' }, it.cLabel), h('div', { class: 'll-row-main' }, h('div', { class: 'll-row-title' }, it.label), h('div', { class: 'll-row-sub' }, it.detail)), lineLink(it.line)));
      const srows = r.space.items.map((it) => h('div', { class: 'll-row' }, h('span', { class: 'll-cx ll-cx--space' }, it.cLabel), h('div', { class: 'll-row-main' }, h('div', { class: 'll-row-title' }, it.label)), lineLink(it.line)));
      root.appendChild(
        card(
          'Complexity breakdown',
          'analyze',
          null,
          h('div', { class: 'll-sub' }, 'Time'),
          rows.length ? rows : h('div', { class: 'll-muted ll-pad' }, 'No loops or recursion — constant time.'),
          h('div', { class: 'll-sub' }, 'Space'),
          srows.length ? srows : h('div', { class: 'll-muted ll-pad' }, 'No auxiliary allocations detected — O(1) extra space.')
        )
      );

      // ---- warnings ----
      if (s.showWarnings) {
        const ws = r.warnings;
        root.appendChild(
          card(
            'Checks',
            'warn',
            ws.length ? pill(ws.length + (ws.length === 1 ? ' finding' : ' findings'), ws.some((w) => w.level === 'error') ? 'bad' : 'warn') : pill('All clear', 'ok'),
            ws.length
              ? ws.map((w) => h('div', { class: 'll-warn ll-warn--' + w.level }, LL.icon(w.level === 'error' ? 'error' : w.level === 'warn' ? 'warn' : 'info'), h('div', { class: 'll-row-main' }, h('div', { class: 'll-row-title' }, w.title), h('div', { class: 'll-row-sub' }, w.detail)), lineLink(w.line)))
              : h('div', { class: 'll-muted ll-pad' }, 'No common pitfalls found.')
          )
        );
      }

      // ---- insights ----
      const m = r.metrics;
      root.appendChild(
        card(
          'Code insights',
          'info',
          null,
          h('div', { class: 'll-metrics' }, metric('Lines', m.codeLines), metric('Functions', m.functions), metric('Loops', m.loops), metric('Max nesting', m.maxLoopDepth), metric('Cyclomatic', m.cyclomatic, 'Number of independent paths; > 10 is hard to test')),
          r.structures.length ? h('div', { class: 'll-chips' }, h('span', { class: 'll-chips-label' }, 'Structures'), r.structures.map((x) => pill(x))) : null,
          r.patterns.length ? h('div', { class: 'll-chips' }, h('span', { class: 'll-chips-label' }, 'Patterns'), r.patterns.map((x) => pill(x, 'accent'))) : null
        )
      );
    }
    root.appendChild(h('p', { class: 'll-foot' }, 'Static estimates use heuristics and can be wrong for unusual code — ask AI for a second opinion.'));
    return root;
  }
  function stat(label, value, icon, badge) {
    return h('div', { class: 'll-stat' }, h('div', { class: 'll-stat-label' }, LL.icon(icon), label), h('div', { class: 'll-stat-value' }, value), badge ? h('div', { class: 'll-stat-sub' }, badge) : null);
  }
  function metric(label, value, title) {
    return h('div', { class: 'll-metric', title }, h('div', { class: 'll-metric-value' }, String(value)), h('div', { class: 'll-metric-label' }, label));
  }

  /* --------------------------- AI cards ---------------------------- */
  function aiMeta(slot, onRefresh) {
    const res = slot.res;
    const name = res.provider === 'gemini' ? res.model : { opus: 'Claude Opus', sonnet: 'Claude Sonnet', haiku: 'Claude Haiku' }[res.model] || res.model;
    return h('div', { class: 'll-ai-meta' }, LL.icon('sparkle'), name + (res.effort ? ' · ' + res.effort : ''), ' · ', slot.cached ? 'saved ' + LL.timeAgo(slot.at) : (res.ms / 1000).toFixed(1) + 's', iconBtn('refresh', 'Ask again', onRefresh));
  }
  function aiLoading(slot) {
    const el = h('span', { class: 'll-elapsed' }, '0s');
    el.textContent = Math.round((Date.now() - slot.started) / 1000) + 's';
    const iv = setInterval(() => {
      if (!el.isConnected) return clearInterval(iv);
      el.textContent = Math.round((Date.now() - slot.started) / 1000) + 's';
    }, 1000);
    return h('div', { class: 'll-ai-loading' }, h('span', { class: 'll-spinner' }), h('span', null, 'Asking ' + LL.providerLabel() + '… '), el);
  }
  function aiError(slot, retry) {
    const needsInstall = /bridge not installed|install\.sh|different extension ID/i.test(slot.error || '');
    const needsKey = /Gemini API key|API key/i.test(slot.error || '');
    return h(
      'div',
      { class: 'll-ai-error' },
      LL.icon('error'),
      h(
        'div',
        { class: 'll-row-main' },
        h('div', null, slot.error),
        needsInstall ? h('code', { class: 'll-code ll-code--block' }, 'cd leetlens && ./native-host/install.sh') : null,
        needsInstall || needsKey ? h('div', { class: 'll-row-sub' }, 'Or switch provider in the LeetLens popup (toolbar icon).') : null
      ),
      btn('Retry', retry, { small: true })
    );
  }
  function renderOptimalCard() {
    const slot = state.ai.optimal;
    const ask = () => askAI('optimal');
    let content;
    if (slot.status === 'loading') content = aiLoading(slot);
    else if (slot.status === 'error') content = aiError(slot, ask);
    else if (slot.status === 'done') {
      const d = slot.res.data || {};
      content = h(
        'div',
        { class: 'll-ai' },
        h(
          'div',
          { class: 'll-stats ll-stats--2' },
          h('div', { class: 'll-stat ll-stat--target' }, h('div', { class: 'll-stat-label' }, LL.icon('clock'), 'Optimal time'), h('div', { class: 'll-stat-value' }, d.optimal_time || '—'), d.time_why ? h('div', { class: 'll-stat-why' }, LL.richText(d.time_why)) : null),
          h('div', { class: 'll-stat ll-stat--target' }, h('div', { class: 'll-stat-label' }, LL.icon('memory'), 'Optimal memory'), h('div', { class: 'll-stat-value' }, d.optimal_space || '—'), d.space_why ? h('div', { class: 'll-stat-why' }, LL.richText(d.space_why)) : null)
        ),
        d.variables ? h('div', { class: 'll-kv' }, h('span', null, 'Where'), h('div', null, LL.richText(d.variables))) : null,
        d.max_allowed_by_constraints ? h('div', { class: 'll-kv' }, h('span', null, 'Constraints allow'), h('div', null, String(d.max_allowed_by_constraints).length <= 28 ? ['up to ', h('b', null, d.max_allowed_by_constraints)] : LL.richText(d.max_allowed_by_constraints))) : null,
        d.tradeoff ? h('div', { class: 'll-kv' }, h('span', null, 'Trade-off'), h('div', null, LL.richText(d.tradeoff))) : null,
        d.technique ? h('div', { class: 'll-kv' }, h('span', null, 'Technique'), h('div', null, spoiler(d.technique, 'technique'))) : null,
        d.difficulty_note ? h('div', { class: 'll-tip' }, LL.icon('bulb'), h('span', null, LL.richText(d.difficulty_note))) : null,
        aiMeta(slot, ask)
      );
    } else {
      content = h('div', { class: 'll-ai-idle' }, h('p', null, 'Get the best achievable ', h('b', null, 'time'), ' and ', h('b', null, 'memory'), ' complexity for this problem, with the reasoning. No solution or code is given.'), h('div', { class: 'll-ai-actions' }, btn('Get optimal complexity', ask, { primary: true, icon: 'sparkle' }), h('span', { class: 'll-muted' }, 'via ' + LL.providerLabel())));
    }
    return card('Optimal for this problem', 'target', pill('AI', 'accent'), content);
  }
  function renderReviewCard() {
    const slot = state.ai.review;
    const ask = () => askAI('review');
    let content;
    if (slot.status === 'loading') content = aiLoading(slot);
    else if (slot.status === 'error') content = aiError(slot, ask);
    else if (slot.status === 'done') {
      const d = slot.res.data || {};
      const stale = slot.codeHash !== state.codeHash;
      const flag = (ok) => (ok === true ? pill('Optimal', 'ok') : ok === false ? pill('Can improve', 'warn') : null);
      const nudges = (d.nudges || []).slice(0, 3);
      content = h(
        'div',
        { class: 'll-ai' },
        stale ? h('div', { class: 'll-stale' }, LL.icon('info'), 'Code changed since this review.', btn('Review again', ask, { small: true })) : null,
        h(
          'div',
          { class: 'll-stats ll-stats--2' },
          h('div', { class: 'll-stat' }, h('div', { class: 'll-stat-label' }, LL.icon('clock'), 'Your time'), h('div', { class: 'll-stat-value' }, d.time || '—'), h('div', { class: 'll-stat-sub' }, flag(d.time_is_optimal), d.optimal_time ? h('span', { class: 'll-muted' }, ' best ' + d.optimal_time) : null)),
          h('div', { class: 'll-stat' }, h('div', { class: 'll-stat-label' }, LL.icon('memory'), 'Your memory'), h('div', { class: 'll-stat-value' }, d.space || '—'), h('div', { class: 'll-stat-sub' }, flag(d.space_is_optimal), d.optimal_space ? h('span', { class: 'll-muted' }, ' best ' + d.optimal_space) : null))
        ),
        d.verdict ? h('div', { class: 'll-verdict-line' }, LL.richText(d.verdict)) : null,
        d.explanation ? h('p', { class: 'll-ai-text' }, withLineLinks(d.explanation)) : null,
        d.bottleneck_lines && d.bottleneck_lines.length ? h('div', { class: 'll-chips' }, h('span', { class: 'll-chips-label' }, 'Bottlenecks'), d.bottleneck_lines.slice(0, 8).map((n) => lineLink(+n))) : null,
        nudges.length ? h('div', { class: 'll-sub' }, 'Nudges') : null,
        nudges.map((n, i) => h('div', { class: 'll-nudge' }, h('span', { class: 'll-nudge-n' }, String(i + 1)), spoiler(n, 'nudge' + i + slot.at))),
        listBlock('Edge cases to test', d.edge_cases),
        listBlock('Risks', d.risks),
        aiMeta(slot, ask)
      );
    } else {
      content = h('div', { class: 'll-ai-idle' }, h('p', null, 'A second opinion on ', h('b', null, 'your code'), ': its real complexity, bottleneck lines, edge cases and hints toward the optimal bound. It never rewrites your code.'), h('div', { class: 'll-ai-actions' }, btn('Review my code', ask, { primary: true, icon: 'sparkle' }), h('span', { class: 'll-muted' }, 'via ' + LL.providerLabel())));
    }
    return card('AI code review', 'sparkle', null, content);
  }
  function listBlock(title, items) {
    if (!items || !items.length) return null;
    return h('div', null, h('div', { class: 'll-sub' }, title), h('ul', { class: 'll-list' }, items.slice(0, 5).map((x) => h('li', null, LL.richText(x)))));
  }
  async function askAI(task) {
    const slug = state.slug;
    const slot = (state.ai[task] = { status: 'loading', started: Date.now() });
    render();
    try {
      const p = state.problem || (state.problem = await LL.fetchProblem(slug));
      const payload = {
        task,
        lang: LL.getLang(),
        langLabel: LL.getLangLabel(),
        problem: { id: p.questionFrontendId, title: p.title, difficulty: p.difficulty, tags: (p.topicTags || []).map((t) => t.name), text: p.text },
      };
      if (task === 'review') {
        payload.code = LL.getCode();
        payload.heuristic = state.result && !state.isStarter ? { time: state.result.time.label, space: state.result.space.label } : null;
        slot.codeHash = LL.hash(payload.code + '\u0000' + payload.lang);
      }
      const res = await LL.rpc('ai.request', payload, 260000);
      if (state.slug !== slug) return;
      Object.assign(slot, { status: 'done', res, at: Date.now(), cached: false });
      if (task === 'optimal') LL.store.set('ai:optimal:' + slug, { res, at: slot.at });
    } catch (e) {
      if (state.slug !== slug) return;
      Object.assign(slot, { status: 'error', error: e.message });
    }
    if (state.ai[task] === slot) render();
  }
  LL.askAI = askAI;

  /* ============================ problem ============================ */
  function renderProblem() {
    const root = h('div', { class: 'll-stack' });
    const p = state.problem;
    if (!p) {
      root.appendChild(h('div', { class: 'll-card ll-pad' }, state.problemErr ? 'Could not load problem: ' + state.problemErr : h('span', null, h('span', { class: 'll-spinner' }), ' Loading problem…')));
      return root;
    }
    const st = p.statsObj || {};
    const likeRatio = p.likes + p.dislikes ? Math.round((p.likes / (p.likes + p.dislikes)) * 100) : 0;
    const diff = (p.difficulty || '').toLowerCase();
    root.appendChild(
      h(
        'div',
        { class: 'll-hero' },
        h('div', { class: 'll-hero-top' }, h('div', { class: 'll-hero-title' }, p.questionFrontendId + '. ' + p.title), h('span', { class: 'll-diff ll-diff--' + diff }, p.difficulty)),
        h('div', { class: 'll-stats' }, h('div', { class: 'll-stat' }, h('div', { class: 'll-stat-label' }, 'Acceptance'), h('div', { class: 'll-stat-value' }, st.acRate || '—'), h('div', { class: 'll-stat-sub' }, (st.totalAccepted || '?') + ' / ' + (st.totalSubmission || '?'))), h('div', { class: 'll-stat' }, h('div', { class: 'll-stat-label' }, 'Liked by'), h('div', { class: 'll-stat-value' }, likeRatio + '%'), h('div', { class: 'll-bar' }, h('i', { style: { width: likeRatio + '%' } }))), h('div', { class: 'll-stat' }, h('div', { class: 'll-stat-label' }, 'Max acceptable'), h('div', { class: 'll-stat-value' }, p.constraints && p.constraints.N ? A().targetFor(p.constraints.N) : '—'), h('div', { class: 'll-stat-sub' }, p.constraints && p.constraints.N ? 'n ≤ ' + A().fmtBig(p.constraints.N) : 'from constraints')))
      )
    );
    if (p.constraints) {
      const c = p.constraints;
      root.appendChild(
        card(
          'Constraints',
          'target',
          null,
          h('div', { class: 'll-chips' }, c.N ? pill('size ≤ ' + A().fmtBig(c.N)) : null, c.valueBound ? pill('|values| ≤ ' + A().fmtBig(c.valueBound)) : null, c.isGrid ? pill('grid input', 'accent') : null, c.valueBound >= 2e9 ? pill('use 64-bit ints', 'warn') : null),
          h('ul', { class: 'll-list ll-list--mono' }, c.raw.slice(0, 10).map((l) => h('li', null, l)))
        )
      );
    }
    const tags = p.topicTags || [];
    if (tags.length) root.appendChild(card('Topics', 'info', LL.settings.spoilerFree ? h('span', { class: 'll-muted' }, 'click to reveal') : null, h('div', { class: 'll-chips' }, tags.map((t) => spoiler(t.name, 'tag:' + t.slug)))));
    const hints = p.hints || [];
    if (hints.length) {
      root.appendChild(
        card(
          'Hints',
          'bulb',
          pill(String(hints.length)),
          hints.map((hint, i) => h('div', { class: 'll-nudge' }, h('span', { class: 'll-nudge-n' }, String(i + 1)), spoiler(A().htmlToText(hint).trim(), 'hint' + i)))
        )
      );
    }
    const sim = (p.similar || []).slice(0, 8);
    if (sim.length) {
      root.appendChild(
        card(
          'Similar questions',
          'link',
          null,
          sim.map((q) => h('a', { class: 'll-row ll-row--link', href: '/problems/' + encodeURIComponent(q.titleSlug) + '/' }, h('div', { class: 'll-row-main' }, h('div', { class: 'll-row-title' }, q.title)), h('span', { class: 'll-diff ll-diff--' + String(q.difficulty).toLowerCase() }, q.difficulty)))
        )
      );
    }
    root.appendChild(
      h(
        'div',
        { class: 'll-actions' },
        btn('Copy as Markdown', async () => (await LL.copy(problemMarkdown(p))) && LL.toast('Problem copied as Markdown'), { icon: 'copy' }),
        btn('Copy link', async () => (await LL.copy(location.origin + '/problems/' + p.titleSlug + '/')) && LL.toast('Link copied'), { icon: 'link' })
      )
    );
    return root;
  }
  function problemMarkdown(p) {
    return [`# ${p.questionFrontendId}. ${p.title}`, '', `**Difficulty:** ${p.difficulty}  `, `**Link:** ${location.origin}/problems/${p.titleSlug}/`, '', p.text, ''].join('\n');
  }

  /* ============================= notes ============================= */
  function renderNotes() {
    const slug = state.slug;
    const status = h('span', { class: 'll-muted' }, 'Loading…');
    const ta = h('textarea', { class: 'll-textarea', placeholder: 'Your notes for this problem — approach ideas, edge cases, mistakes to remember…  (saved automatically)', spellcheck: 'true' });
    const counter = h('span', { class: 'll-muted' }, '');
    const save = LL.debounce(async () => {
      await LL.store.set('notes:' + slug, ta.value ? { text: ta.value, at: Date.now() } : null);
      status.textContent = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }, 400);
    let dirty = false;
    ta.addEventListener('input', () => {
      dirty = true;
      status.textContent = 'Saving…';
      counter.textContent = ta.value.length + ' chars';
      save();
    });
    ta.addEventListener('keydown', (e) => e.stopPropagation()); // keep LeetCode shortcuts out
    LL.store.get('notes:' + slug).then((v) => {
      if (dirty) return;
      ta.value = (v && v.text) || '';
      counter.textContent = ta.value.length + ' chars';
      status.textContent = v && v.at ? 'Saved ' + LL.timeAgo(v.at) : 'Not saved yet';
    });
    return h('div', { class: 'll-stack ll-stack--fill' }, card('Notes', 'note', h('div', { class: 'll-card-right' }, status, iconBtn('copy', 'Copy notes', async () => (await LL.copy(ta.value)) && LL.toast('Notes copied'))), ta, h('div', { class: 'll-row-sub ll-between' }, h('span', null, 'Stored locally in your browser, per problem.'), counter)));
  }

  /* =========================== snapshots =========================== */
  function renderSnapshots() {
    const slug = state.slug;
    const list = h('div', null, h('div', { class: 'll-muted ll-pad' }, 'Loading…'));
    const name = h('input', { class: 'll-input', placeholder: 'Snapshot name (optional), e.g. "brute force"', maxlength: '60' });
    name.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') saveSnap();
    });
    async function load() {
      return (await LL.store.get('snaps:' + slug, [])) || [];
    }
    async function saveSnap() {
      const code = LL.getCode();
      if (!code.trim()) return LL.toast('Nothing to save', 'warn');
      const snaps = await load();
      const r = state.result;
      snaps.unshift({ id: Date.now().toString(36), name: name.value.trim() || 'Snapshot ' + (snaps.length + 1), lang: LL.getLang(), langLabel: LL.getLangLabel(), code, at: Date.now(), time: r && !state.isStarter ? r.time.label : null, space: r && !state.isStarter ? r.space.label : null });
      await LL.store.set('snaps:' + slug, snaps.slice(0, 25));
      name.value = '';
      LL.toast('Snapshot saved');
      draw();
    }
    async function draw() {
      const snaps = await load();
      list.replaceChildren(
        ...(snaps.length
          ? snaps.map((sn) =>
              h(
                'div',
                { class: 'll-row ll-snap' },
                h('div', { class: 'll-row-main' }, h('div', { class: 'll-row-title' }, sn.name), h('div', { class: 'll-row-sub' }, [sn.langLabel || sn.lang, sn.code.split('\n').length + ' lines', LL.timeAgo(sn.at)].join(' · '))),
                sn.time ? h('span', { class: 'll-cx' }, sn.time) : null,
                iconBtn('restore', 'Restore into editor (undo with ⌘Z)', () => {
                  if (sn.lang !== LL.getLang()) return LL.toast('Switch the editor to ' + (sn.langLabel || sn.lang) + ' first', 'warn');
                  LL.setCode(sn.code) && LL.toast('Restored “' + sn.name + '” — ⌘Z to undo');
                }),
                iconBtn('copy', 'Copy code', async () => (await LL.copy(sn.code)) && LL.toast('Code copied')),
                iconBtn('trash', 'Delete', async () => {
                  await LL.store.set('snaps:' + slug, (await load()).filter((x) => x.id !== sn.id));
                  draw();
                })
              )
            )
          : [h('div', { class: 'll-muted ll-pad' }, 'No snapshots yet. Save versions of your code (brute force, optimised…) and restore them any time.')])
      );
    }
    draw();
    return h('div', { class: 'll-stack' }, card('Code snapshots', 'camera', null, h('div', { class: 'll-inline' }, name, btn('Save current code', saveSnap, { primary: true, icon: 'camera' })), list));
  }
})();
