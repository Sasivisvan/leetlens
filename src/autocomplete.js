/*
 * LeetLens — autocomplete. Registers Monaco completion providers with DSA
 * snippets, keywords, library members and identifiers from your own code,
 * and switches on suggestions in LeetCode's editor (they ship disabled).
 */
(() => {
  'use strict';
  const LL = window.__LeetLens;
  if (!LL || LL.autocompleteReady) return;
  LL.autocompleteReady = true;

  const registered = new Map(); // monaco language id → disposable
  const originals = new WeakMap(); // editor → original options
  // LeetCode monaco language id → snippet data key
  const DATA_KEY = { cpp: 'cpp', c: 'c', java: 'java', python: 'python', python3: 'python3', javascript: 'javascript', typescript: 'typescript', golang: 'golang', go: 'golang' };
  // Languages where Monaco already ships a rich language service: only add snippets + identifiers.
  const HAS_SERVICE = new Set(['javascript', 'typescript']);

  function identifiersFrom(model, currentWord) {
    const text = model.getValue();
    if (text.length > 60000) return [];
    const words = new Set();
    const re = /[A-Za-z_][A-Za-z0-9_]{2,}/g;
    let m;
    while ((m = re.exec(text))) if (m[0] !== currentWord) words.add(m[0]);
    return [...words].slice(0, 400);
  }

  function makeProvider(dataKey) {
    return {
      triggerCharacters: ['.'],
      provideCompletionItems(model, position) {
        const s = LL.settings;
        if (!s.autocomplete) return { suggestions: [] };
        const m = LL.monaco();
        const data = LL.snippets.data[dataKey];
        if (!m || !data) return { suggestions: [] };
        const K = m.languages.CompletionItemKind;
        const SNIP = m.languages.CompletionItemInsertTextRule.InsertAsSnippet;
        const word = model.getWordUntilPosition(position);
        const range = new m.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
        const before = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
        const afterDot = /(\.|->|::)\s*[A-Za-z_]*$/.test(before);
        // no suggestions inside comments
        if (/(\/\/|#).*$/.test(before) && !/["'`]/.test(before)) {
          const ln = before.trimStart();
          if (ln.startsWith('//') || ln.startsWith('#')) return { suggestions: [] };
        }
        const out = [];
        const seen = new Set();
        const push = (it) => {
          const key = it.label + '|' + it.kind;
          if (seen.has(key)) return;
          seen.add(key);
          out.push(it);
        };
        const rich = !HAS_SERVICE.has(dataKey);
        if (!afterDot && s.snippets) {
          for (const sn of data.snippets) {
            push({
              label: sn.prefix,
              kind: K.Snippet,
              detail: sn.label + '  ·  LeetLens',
              documentation: { value: sn.doc + '\n\n```\n' + sn.body.replace(/\$\{\d+:([^}]*)\}/g, '$1').replace(/\$\d/g, '') + '\n```' },
              insertText: sn.body,
              insertTextRules: SNIP,
              range,
              sortText: '0_' + sn.prefix,
            });
          }
        }
        if (rich && !afterDot) {
          for (const k of data.keywords) push({ label: k, kind: K.Keyword, insertText: k, range, sortText: '3_' + k });
        }
        if (rich) {
          for (const mem of data.members) {
            const label = afterDot ? mem.split('.').pop() : mem;
            if (afterDot && /^[A-Z_]+$/.test(label)) continue;
            push({
              label,
              kind: /^[A-Z]/.test(label) ? K.Class : afterDot ? K.Method : K.Function,
              insertText: label,
              range,
              sortText: '2_' + label,
            });
          }
        }
        if (s.identifiers) {
          for (const w of identifiersFrom(model, word.word)) push({ label: w, kind: K.Variable, insertText: w, range, sortText: '1_' + w });
        }
        return { suggestions: out };
      },
    };
  }

  function ensureProvider(langId) {
    const m = LL.monaco();
    const key = DATA_KEY[langId];
    if (!m || !key || registered.has(langId)) return;
    try {
      registered.set(langId, m.languages.registerCompletionItemProvider(langId, makeProvider(key)));
    } catch (e) {
      console.warn('[LeetLens] could not register completions for', langId, e);
    }
  }

  function wantOptions() {
    return {
      quickSuggestions: { other: true, comments: false, strings: false },
      suggestOnTriggerCharacters: true,
      snippetSuggestions: 'top',
      tabCompletion: 'on',
      suggest: { showWords: false, preview: true, showIcons: true },
    };
  }

  function applyToEditor(ed) {
    const m = LL.monaco();
    if (!m) return;
    const O = m.editor.EditorOption;
    const enabled = LL.settings.autocomplete;
    if (!originals.has(ed)) {
      originals.set(ed, {
        quickSuggestions: ed.getOption(O.quickSuggestions),
        suggestOnTriggerCharacters: ed.getOption(O.suggestOnTriggerCharacters),
        snippetSuggestions: ed.getOption(O.snippetSuggestions),
        tabCompletion: ed.getOption(O.tabCompletion),
      });
    }
    const qs = ed.getOption(O.quickSuggestions);
    const isOn = qs && (qs.other === 'on' || qs.other === true);
    if (enabled && (!isOn || !ed.getOption(O.suggestOnTriggerCharacters))) ed.updateOptions(wantOptions());
    else if (!enabled && ed.__llApplied) ed.updateOptions(originals.get(ed));
    ed.__llApplied = enabled;
  }

  /** Called periodically by main.js — cheap and idempotent. */
  LL.syncAutocomplete = () => {
    for (const ed of LL.codeEditors()) {
      const lang = ed.getModel().getLanguageId();
      ensureProvider(lang);
      applyToEditor(ed);
    }
  };
  LL.onSettings(() => LL.syncAutocomplete());
})();
