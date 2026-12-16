/*
 * LeetLens — bootstrap: keeps the toolbar button, autocomplete and live
 * analysis in sync with LeetCode's single-page navigation.
 */
(() => {
  'use strict';
  const LL = window.__LeetLens;
  if (!LL || LL.mainReady) return;
  LL.mainReady = true;

  let lastSlug = null;
  let watchedModel = null;
  let modelSub = null;
  const live = LL.debounce(() => {
    if (LL.state.open && LL.settings.liveAnalysis) LL.analyzeNow();
  }, 650);

  function watchEditor() {
    const ed = LL.getEditor();
    const model = ed && ed.getModel();
    if (!model || model === watchedModel) return;
    if (modelSub) modelSub.dispose();
    watchedModel = model;
    modelSub = model.onDidChangeContent(live);
    if (LL.state.open) LL.analyzeNow(); // language switch → new model
  }

  function tick() {
    if (!LL.slug()) return;
    LL.injectButton();
    if (LL.monaco()) {
      LL.syncAutocomplete();
      watchEditor();
    }
    const slug = LL.slug();
    if (slug !== lastSlug) {
      lastSlug = slug;
      if (LL.state.open) LL.refresh({ fetch: true });
    }
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (!LL.settings.shortcut || !LL.slug()) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyA') {
        e.preventDefault();
        e.stopPropagation();
        LL.togglePanel(e.shiftKey ? 'notes' : undefined);
      }
    },
    true
  );

  LL.onSettings(() => {
    if (LL.state.open) LL.render();
  });
  LL.loadSettings().finally(() => {
    tick();
    setInterval(tick, 800);
  });
})();
