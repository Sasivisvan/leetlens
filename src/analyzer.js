/*
 * LeetLens — static complexity analyzer.
 *
 * A heuristic, dependency-free analyzer that estimates the time and space
 * complexity of a LeetCode solution, detects common patterns and flags
 * typical pitfalls. Pure functions only (no DOM), so it runs in the page,
 * in a worker, or under Node for tests.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.__LeetLens = root.__LeetLens || {};
    root.__LeetLens.analyzer = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Complexity algebra: { e: poly exponent, l: log exponent,
   *                       x: exponential base (0 = none), f: factorial }
   * ------------------------------------------------------------------ */
  const C = (e = 0, l = 0, x = 0, f = false) => ({ e, l, x, f });
  const ONE = C();
  const mul = (a, b) => ({
    e: a.e + b.e,
    l: a.l + b.l,
    x: Math.max(a.x, b.x),
    f: a.f || b.f,
  });
  function cmp(a, b) {
    if (a.f !== b.f) return a.f ? 1 : -1;
    if (a.x !== b.x) return a.x - b.x;
    if (a.e !== b.e) return a.e - b.e;
    return a.l - b.l;
  }
  const maxC = (a, b) => (cmp(a, b) >= 0 ? a : b);
  const capC = (c, maxE = 4) => ({ ...c, e: Math.min(c.e, maxE), l: Math.min(c.l, 2) });

  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = (k) => String(k).split('').map((d) => SUP[d] || d).join('');
  function polyStr(e) {
    if (e <= 0) return '';
    const whole = Math.floor(e);
    const half = e - whole >= 0.5;
    let s = whole === 0 ? '' : whole === 1 ? 'n' : 'n' + sup(whole);
    if (half) s += '√n';
    return s;
  }
  function termStr(c) {
    const p = polyStr(c.e);
    const lg = c.l <= 0 ? '' : c.l === 1 ? 'log n' : 'log' + sup(c.l) + ' n';
    return [p, lg].filter(Boolean).join(' ');
  }
  function fmt(c) {
    if (!c) return 'O(?)';
    const t = termStr(c);
    if (c.f) return 'O(' + (t ? t + ' · ' : '') + 'n!)';
    if (c.x) return 'O(' + (t ? t + ' · ' : '') + c.x + 'ⁿ)';
    return 'O(' + (t || '1') + ')';
  }
  function log10Fact(n) {
    let s = 0;
    for (let i = 2; i <= Math.min(n, 200); i++) s += Math.log10(i);
    if (n > 200) s = n * Math.log10(n / Math.E); // Stirling, good enough
    return s;
  }
  function opsLog10(c, N) {
    if (!N || N < 1) return 0;
    let s = c.e * Math.log10(N) + c.l * Math.log10(Math.max(1, Math.log2(N)));
    if (c.x) s += N * Math.log10(c.x);
    if (c.f) s += log10Fact(N);
    return s;
  }

  /* ------------------------------------------------------------------ *
   * Language helpers
   * ------------------------------------------------------------------ */
  const PY = new Set(['python', 'python3']);
  function normLang(lang) {
    lang = String(lang || '').toLowerCase().trim();
    const alias = { go: 'golang', 'c++': 'cpp', js: 'javascript', ts: 'typescript', py: 'python3', 'c#': 'csharp', kt: 'kotlin', rs: 'rust' };
    return alias[lang] || lang;
  }
  function family(lang) {
    if (PY.has(lang)) return 'python';
    if (['ruby', 'elixir', 'erlang', 'racket'].includes(lang)) return 'other';
    return 'brace';
  }
  const usesHashComments = (l) => PY.has(l) || ['ruby', 'elixir', 'bash'].includes(l);
  const usesSlashComments = (l) => !PY.has(l) && !['ruby', 'elixir', 'erlang', 'racket'].includes(l);

  /* ------------------------------------------------------------------ *
   * Strip comments and string contents (keeps length + line breaks so
   * line numbers survive).
   * ------------------------------------------------------------------ */
  function stripCode(src, lang) {
    const out = src.split('');
    const comments = [];
    const n = src.length;
    const hashC = usesHashComments(lang);
    const slashC = usesSlashComments(lang);
    const blank = (a, b) => {
      for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' ';
    };
    let i = 0;
    let line = 1;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '\n') {
        line++;
        i++;
        continue;
      }
      if ((slashC && c === '/' && d === '/') || (hashC && c === '#')) {
        let j = src.indexOf('\n', i);
        if (j < 0) j = n;
        comments.push({ line, text: src.slice(i, j) });
        blank(i, j);
        i = j;
        continue;
      }
      if (slashC && c === '/' && d === '*') {
        let j = src.indexOf('*/', i + 2);
        j = j < 0 ? n : j + 2;
        comments.push({ line, text: src.slice(i, j) });
        for (let k = i; k < j; k++) if (src[k] === '\n') line++;
        blank(i, j);
        i = j;
        continue;
      }
      if (PY.has(lang) && (src.startsWith('"""', i) || src.startsWith("'''", i))) {
        const q = src.slice(i, i + 3);
        let j = src.indexOf(q, i + 3);
        j = j < 0 ? n : j + 3;
        for (let k = i; k < j; k++) if (src[k] === '\n') line++;
        blank(i + 1, Math.max(i + 1, j - 1));
        i = j;
        continue;
      }
      const isQuote =
        c === '"' ||
        (c === '`' && !PY.has(lang)) ||
        (c === "'" && (lang !== 'rust' || src[i + 2] === "'" || src[i + 1] === '\\'));
      if (isQuote) {
        let j = i + 1;
        let closed = false;
        while (j < n) {
          const ch = src[j];
          if (ch === '\\') {
            j += 2;
            continue;
          }
          if (ch === c) {
            closed = true;
            break;
          }
          if (ch === '\n' && c !== '`') break;
          j++;
        }
        const end = Math.min(j, n);
        for (let k = i + 1; k < end; k++) if (src[k] === '\n') line++;
        blank(i + 1, end);
        i = closed ? end + 1 : end;
        continue;
      }
      i++;
    }
    return { clean: out.join(''), comments };
  }

  /* ------------------------------------------------------------------ *
   * Tokenizer for brace languages
   * ------------------------------------------------------------------ */
  const MULTI = ['>>>=', '<<=', '>>=', '...', '->', '=>', '::', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '**', ':='];
  function tokenize(clean) {
    const toks = [];
    const n = clean.length;
    let i = 0;
    let line = 1;
    while (i < n) {
      const c = clean[i];
      if (c === '\n') {
        line++;
        i++;
        continue;
      }
      if (c === ' ' || c === '\t' || c === '\r') {
        i++;
        continue;
      }
      if (c >= '0' && c <= '9') {
        let j = i + 1;
        while (j < n && /[\w.]/.test(clean[j])) j++;
        toks.push({ t: 'num', v: clean.slice(i, j), line });
        i = j;
        continue;
      }
      if (/[A-Za-z_$]/.test(c)) {
        let j = i + 1;
        while (j < n && /[\w$]/.test(clean[j])) j++;
        toks.push({ t: 'id', v: clean.slice(i, j), line });
        i = j;
        continue;
      }
      let m = null;
      for (const op of MULTI) {
        if (clean.startsWith(op, i)) {
          m = op;
          break;
        }
      }
      const v = m || c;
      toks.push({ t: 'p', v, line });
      i += v.length;
    }
    return toks;
  }
  const joinToks = (ts) => ts.map((t) => t.v).join(' ');
  function splitArgs(ts) {
    const out = [];
    let cur = [];
    let d = 0;
    for (const t of ts) {
      if (t.t === 'p' && '([{'.includes(t.v)) d++;
      if (t.t === 'p' && ')]}'.includes(t.v)) d--;
      if (t.t === 'p' && t.v === ',' && d === 0) {
        out.push(joinToks(cur));
        cur = [];
        continue;
      }
      cur.push(t);
    }
    if (cur.length) out.push(joinToks(cur));
    return out;
  }

  const FUNCTIONAL = {
    javascript: ['forEach', 'map', 'filter', 'reduce', 'reduceRight', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap'],
    typescript: ['forEach', 'map', 'filter', 'reduce', 'reduceRight', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap'],
    java: ['forEach', 'map', 'filter', 'reduce', 'anyMatch', 'allMatch', 'noneMatch', 'mapToInt', 'mapToObj', 'mapToLong', 'flatMap'],
    kotlin: ['forEach', 'map', 'filter', 'reduce', 'fold', 'any', 'all', 'none', 'sumOf', 'forEachIndexed', 'mapIndexed', 'flatMap', 'maxOf', 'minOf', 'count'],
    swift: ['map', 'filter', 'reduce', 'forEach', 'compactMap', 'flatMap', 'contains', 'allSatisfy'],
    rust: ['map', 'filter', 'for_each', 'fold', 'any', 'all', 'filter_map', 'flat_map', 'position', 'find', 'sum', 'count', 'max', 'min'],
    csharp: ['Select', 'Where', 'Any', 'All', 'ForEach', 'Sum', 'Max', 'Min', 'Aggregate', 'Count'],
    scala: ['map', 'filter', 'foreach', 'foldLeft', 'exists', 'forall', 'flatMap', 'count'],
  };
  const STMT_START = new Set(['for', 'while', 'if', 'do', 'return', 'switch', 'loop', 'let', 'const', 'var', 'val', 'func', 'fn', 'fun', 'try', 'break', 'continue', 'throw', 'function']);
  const NOT_FN = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'sizeof', 'new', 'delete', 'throw', 'typeof', 'await', 'yield', 'synchronized', 'using', 'foreach', 'lock', 'when', 'match', 'assert', 'elif', 'print', 'else']);
  const CLASSY = /^(class|struct|interface|enum|namespace|object|impl|trait|union|record|extension|protocol)$/;

  /* ------------------------------------------------------------------ *
   * Brace-language parser → model { loops, fns, calls }
   * ------------------------------------------------------------------ */
  function parseBrace(toks, lang) {
    const N = toks.length;
    const model = { loops: [], fns: [], calls: [] };
    const functional = new Set(FUNCTIONAL[lang] || []);
    let i = 0;
    let stmtSeq = 0;
    const isP = (t, v) => !!t && t.t === 'p' && t.v === v;
    const isId = (t, v) => !!t && t.t === 'id' && (v === undefined || t.v === v);

    function balanced(open, close) {
      const s = i + 1;
      let d = 0;
      for (; i < N; i++) {
        if (isP(toks[i], open)) d++;
        else if (isP(toks[i], close)) {
          d--;
          if (d === 0) {
            i++;
            return [s, i - 1];
          }
        }
      }
      return [s, N];
    }
    function newLoop(kwTok, hs, he, ctx, kind) {
      const loop = {
        id: model.loops.length,
        kw: kwTok.v,
        line: kwTok.line,
        endLine: kwTok.line,
        header: joinToks(toks.slice(hs, he)),
        parent: ctx.loop,
        fn: ctx.fn,
        body: '',
        kind: kind || null,
      };
      model.loops.push(loop);
      return loop;
    }
    function recordCall(k, ctx, stmt) {
      const t = toks[k];
      const prev = toks[k - 1];
      const dot = !!prev && prev.t === 'p' && (prev.v === '.' || prev.v === '->' || prev.v === '::');
      const obj = dot && toks[k - 2] && toks[k - 2].t === 'id' ? toks[k - 2].v : null;
      let d = 0;
      let j = k + 1;
      for (; j < N; j++) {
        if (isP(toks[j], '(')) d++;
        else if (isP(toks[j], ')')) {
          d--;
          if (d === 0) break;
        }
      }
      const argToks = toks.slice(k + 2, j);
      const call = {
        name: t.v,
        line: t.line,
        dot,
        obj,
        args: joinToks(argToks),
        argList: splitArgs(argToks),
        loop: ctx.loop,
        fn: ctx.fn,
        stmt: stmt ? stmt.id : ++stmtSeq,
        ret: stmt ? stmt.ret : false,
        spread: argToks.some((x) => x.v === '...'),
      };
      model.calls.push(call);
      return call;
    }
    // Called with toks[i] an identifier followed by '('.
    function handleCall(ctx, stmt) {
      const call = recordCall(i, ctx, stmt);
      if (call.dot && functional.has(call.name)) {
        const loop = newLoop({ v: '.' + call.name, line: call.line }, i, i, ctx, 'functional');
        i++; // now at '('
        const bodyStart = i;
        parseParen({ ...ctx, loop }, stmt);
        loop.body = joinToks(toks.slice(bodyStart, i));
        loop.endLine = toks[i - 1] ? toks[i - 1].line : loop.line;
        return;
      }
      i++;
    }
    function scanRange(s, e, ctx) {
      const stmt = { id: ++stmtSeq, ret: false };
      for (let k = s; k < e; k++) {
        if (isId(toks[k]) && isP(toks[k + 1], '(')) recordCall(k, ctx, stmt);
      }
    }
    function parseParen(ctx, stmt) {
      let depth = 0;
      while (i < N) {
        const t = toks[i];
        if (t.t === 'p') {
          if (t.v === '(' || t.v === '[') {
            depth++;
            i++;
            continue;
          }
          if (t.v === ')' || t.v === ']') {
            depth--;
            i++;
            if (depth <= 0) return;
            continue;
          }
          if (t.v === '{') {
            parseBlock(ctx);
            continue;
          }
          if (t.v === '}') return;
          i++;
          continue;
        }
        if (t.t === 'id' && isP(toks[i + 1], '(')) {
          handleCall(ctx, stmt);
          continue;
        }
        i++;
      }
    }
    function parseBlock(ctx) {
      i++; // '{'
      while (i < N && !isP(toks[i], '}')) {
        const before = i;
        parseStatement(ctx);
        if (i === before) i++;
      }
      if (i < N) i++;
    }
    function detectFn(s, e) {
      const seg = toks.slice(s, e);
      if (!seg.length) return null;
      const hasArrow = seg.some((t) => isP(t, '=>') || isP(t, '->'));
      if (seg.some((t) => isId(t) && CLASSY.test(t.v)) && !seg.some((t) => isId(t) && /^(fun|func|fn|function|def)$/.test(t.v))) return null;
      // fn / func / fun / function keyword
      for (let k = 0; k < seg.length; k++) {
        const t = seg[k];
        if (isId(t) && /^(fun|func|fn|function)$/.test(t.v)) {
          let m = k + 1;
          if (isP(seg[m], '(')) {
            // Go method receiver: func (s *T) name(
            let d = 0;
            for (; m < seg.length; m++) {
              if (isP(seg[m], '(')) d++;
              else if (isP(seg[m], ')')) {
                d--;
                if (d === 0) {
                  m++;
                  break;
                }
              }
            }
          }
          if (isId(seg[m]) && isP(seg[m + 1], '(')) return { name: seg[m].v, params: paramsAfter(seg, m + 1) };
          // `const f = function(` / anonymous
          break;
        }
      }
      // assignment of a lambda / function expression
      let depth = 0;
      for (let k = 0; k < seg.length; k++) {
        const t = seg[k];
        if (isP(t, '(') || isP(t, '[') || isP(t, '<')) depth++;
        else if (isP(t, ')') || isP(t, ']') || isP(t, '>')) depth = Math.max(0, depth - 1);
        else if (isP(t, '>>')) depth = Math.max(0, depth - 2);
        else if (depth === 0 && (isP(t, '=') || isP(t, ':='))) {
          const rhs = seg.slice(k + 1);
          const nameTok = seg[k - 1];
          const isLambda =
            rhs.some((x) => isP(x, '=>') || isP(x, '->')) ||
            rhs.some((x) => isId(x) && /^(function|func|fun)$/.test(x.v)) ||
            (isP(rhs[0], '[') && rhs.some((x) => isP(x, '(')));
          if (isLambda && isId(nameTok)) {
            const pi = rhs.findIndex((x) => isP(x, '('));
            return { name: nameTok.v, params: pi >= 0 ? paramsAfter(rhs, pi) : '' };
          }
          return null;
        }
      }
      // plain definition: Type name(params) [modifiers] {
      if (!seg.some((t) => isP(t, '('))) return null;
      depth = 0;
      for (let k = 0; k < seg.length; k++) {
        const t = seg[k];
        if (isP(t, '(') && depth === 0) {
          const nameTok = seg[k - 1];
          if (!isId(nameTok) || NOT_FN.has(nameTok.v)) return null;
          // reject plain calls followed by a block (e.g. Kotlin `repeat(n) {`)
          if (k === 1 && !hasArrow && seg.length > 1 && /^[a-z]/.test(nameTok.v) && ['repeat', 'run', 'apply', 'also', 'let', 'with'].includes(nameTok.v)) return null;
          return { name: nameTok.v, params: paramsAfter(seg, k) };
        }
        if (isP(t, '<')) depth++;
        else if (isP(t, '>')) depth = Math.max(0, depth - 1);
        else if (isP(t, '>>')) depth = Math.max(0, depth - 2);
      }
      return null;
    }
    function paramsAfter(seg, openIdx) {
      let d = 0;
      for (let k = openIdx; k < seg.length; k++) {
        if (isP(seg[k], '(')) d++;
        else if (isP(seg[k], ')')) {
          d--;
          if (d === 0) return joinToks(seg.slice(openIdx + 1, k));
        }
      }
      return joinToks(seg.slice(openIdx + 1));
    }
    function parseStatement(ctx) {
      const t = toks[i];
      if (!t) return;
      if (isP(t, '{')) return parseBlock(ctx);
      if (isP(t, ';')) {
        i++;
        return;
      }
      if (t.t === 'id') {
        const v = t.v;
        if (v === 'for' || v === 'while' || v === 'foreach' || v === 'loop') {
          i++;
          let hs, he;
          if (v !== 'loop' && isP(toks[i], '(')) [hs, he] = balanced('(', ')');
          else {
            hs = i;
            let d = 0;
            while (i < N && toks[i].line === t.line) {
              if (isP(toks[i], '(') || isP(toks[i], '[')) d++;
              else if (isP(toks[i], ')') || isP(toks[i], ']')) d--;
              else if (d <= 0 && isP(toks[i], '{')) break;
              i++;
            }
            he = i;
          }
          const loop = newLoop(t, hs, he, ctx);
          const lctx = { ...ctx, loop };
          scanRange(hs, he, lctx);
          const bodyStart = i;
          parseStatement(lctx);
          loop.body = joinToks(toks.slice(bodyStart, i));
          loop.endLine = toks[i - 1] ? toks[i - 1].line : t.line;
          return;
        }
        if ((v === 'do' || v === 'repeat') && isP(toks[i + 1], '{')) {
          i++;
          const loop = newLoop(t, i, i, ctx);
          const lctx = { ...ctx, loop };
          const bodyStart = i;
          parseStatement(lctx);
          loop.body = joinToks(toks.slice(bodyStart, i));
          if (isId(toks[i], 'while')) {
            i++;
            if (isP(toks[i], '(')) {
              const [hs, he] = balanced('(', ')');
              loop.header = joinToks(toks.slice(hs, he));
              scanRange(hs, he, lctx);
            } else {
              const hs = i;
              while (i < N && !isP(toks[i], ';') && toks[i].line === toks[hs].line) i++;
              loop.header = joinToks(toks.slice(hs, i));
            }
            if (isP(toks[i], ';')) i++;
          }
          loop.endLine = toks[i - 1] ? toks[i - 1].line : t.line;
          return;
        }
        if (['if', 'switch', 'catch', 'synchronized', 'when', 'match', 'guard', 'using', 'lock', 'elif'].includes(v)) {
          i++;
          if (isP(toks[i], '(')) {
            const [hs, he] = balanced('(', ')');
            scanRange(hs, he, ctx);
          } else {
            const hs = i;
            while (i < N && !isP(toks[i], '{') && !isP(toks[i], ';')) i++;
            scanRange(hs, i, ctx);
          }
          parseStatement(ctx);
          return;
        }
        if (v === 'else' || v === 'try' || v === 'finally' || v === 'do' || v === 'defer') {
          i++;
          parseStatement(ctx);
          return;
        }
      }
      parseSimple(ctx);
    }
    function parseSimple(ctx) {
      const start = i;
      const stmt = { id: ++stmtSeq, ret: isId(toks[i], 'return') };
      let depth = 0;
      while (i < N) {
        const t = toks[i];
        if (i > start && depth === 0 && t.t === 'id' && STMT_START.has(t.v) && toks[i - 1].line < t.line && !isP(toks[i - 1], '.')) return;
        if (t.t === 'p') {
          const v = t.v;
          if (v === '(' || v === '[') {
            depth++;
            i++;
            continue;
          }
          if (v === ')' || v === ']') {
            depth = Math.max(0, depth - 1);
            i++;
            continue;
          }
          if (v === ';' && depth === 0) {
            i++;
            return;
          }
          if (v === '}') {
            if (depth === 0) return;
            i++;
            continue;
          }
          if (v === '{') {
            if (depth === 0) {
              const fnInfo = detectFn(start, i);
              if (fnInfo) {
                for (let k = model.calls.length - 1; k >= 0 && model.calls[k].stmt === stmt.id; k--) {
                  if (model.calls[k].name === fnInfo.name) model.calls.splice(k, 1);
                }
                const fn = {
                  name: fnInfo.name,
                  params: fnInfo.params,
                  line: toks[start].line,
                  endLine: t.line,
                  parent: ctx.fn,
                  body: '',
                };
                model.fns.push(fn);
                const bodyStart = i;
                parseBlock({ loop: null, fn });
                fn.body = joinToks(toks.slice(bodyStart, i));
                fn.endLine = toks[i - 1] ? toks[i - 1].line : fn.line;
              } else parseBlock(ctx);
              const nx = toks[i];
              if (!nx) return;
              if (isP(nx, ';')) {
                i++;
                return;
              }
              if (nx.t === 'p' && [')', ',', '.', '(', '?', ':', '[', '+', '-', '*', '/', '&&', '||', '->', '=>', '=', '?.'].includes(nx.v)) continue;
              return;
            }
            parseBlock(ctx); // lambda / initializer inside parens
            continue;
          }
          i++;
          continue;
        }
        if (t.t === 'id' && isP(toks[i + 1], '(')) {
          handleCall(ctx, stmt);
          continue;
        }
        i++;
      }
    }

    const top = { loop: null, fn: null };
    while (i < N) {
      const before = i;
      parseStatement(top);
      if (i === before) i++;
    }
    return model;
  }

  /* ------------------------------------------------------------------ *
   * Python parser (indentation based) → same model shape
   * ------------------------------------------------------------------ */
  const PY_KW = new Set(['if', 'elif', 'while', 'for', 'return', 'in', 'not', 'and', 'or', 'is', 'lambda', 'def', 'class', 'with', 'assert', 'del', 'yield', 'print', 'except', 'raise', 'await', 'async', 'global', 'nonlocal', 'import', 'from', 'as', 'pass', 'else', 'try', 'finally', 'True', 'False', 'None']);
  function findClose(text, openIdx) {
    let d = 0;
    for (let k = openIdx; k < text.length; k++) {
      const ch = text[k];
      if ('([{'.includes(ch)) d++;
      else if (')]}'.includes(ch)) {
        d--;
        if (d === 0) return k;
      }
    }
    return text.length;
  }
  function splitTop(s) {
    const out = [];
    let d = 0;
    let cur = '';
    for (const ch of s) {
      if ('([{'.includes(ch)) d++;
      if (')]}'.includes(ch)) d--;
      if (ch === ',' && d === 0) {
        out.push(cur.trim());
        cur = '';
        continue;
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function parsePython(clean) {
    const raw = clean.split('\n');
    const logical = [];
    let buf = null;
    let depth = 0;
    for (let k = 0; k < raw.length; k++) {
      const l = raw[k];
      if (buf === null) {
        if (!l.trim()) continue;
        buf = { line: k + 1, endLine: k + 1, raw: l };
      } else {
        buf.raw += ' ' + l.trim();
        buf.endLine = k + 1;
      }
      for (const ch of l) {
        if ('([{'.includes(ch)) depth++;
        else if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
      }
      if (depth > 0 || /\\\s*$/.test(l)) continue;
      const m = /^[ \t]*/.exec(buf.raw)[0];
      buf.indent = m.replace(/\t/g, '    ').length;
      buf.text = buf.raw.trim();
      logical.push(buf);
      buf = null;
      depth = 0;
    }
    if (buf) {
      buf.indent = /^[ \t]*/.exec(buf.raw)[0].replace(/\t/g, '    ').length;
      buf.text = buf.raw.trim();
      logical.push(buf);
    }

    const model = { loops: [], fns: [], calls: [] };
    const stack = []; // { indent, kind, ref, idx }
    const close = (entry, endIdx) => {
      const body = logical.slice(entry.idx + 1, endIdx).map((x) => x.text).join('\n');
      entry.ref.body = body;
      entry.ref.endLine = logical[endIdx - 1] ? logical[endIdx - 1].endLine : entry.ref.line;
    };
    let stmtSeq = 0;
    const currentCtx = () => {
      let loop = null;
      let fn = null;
      for (let k = stack.length - 1; k >= 0; k--) {
        const s = stack[k];
        if (s.kind === 'fn') {
          fn = s.ref;
          break;
        }
        if (s.kind === 'loop' && !loop) loop = s.ref;
      }
      return { loop, fn };
    };
    const varOf = (h) => {
      const m = /^\(?\s*([A-Za-z_]\w*)/.exec(h);
      return m ? m[1] : null;
    };
    const mkLoop = (kw, header, line, ctx, kind) => {
      const loop = { id: model.loops.length, kw, line, endLine: line, header, parent: ctx.loop, fn: ctx.fn, body: '', kind: kind || null, var: varOf(header) };
      model.loops.push(loop);
      return loop;
    };
    const recordCalls = (text, line, ctx, spans, skipFirst) => {
      const re = /(?:([A-Za-z_]\w*)\s*\.\s*)?([A-Za-z_]\w*)\s*\(/g;
      const stmt = { id: ++stmtSeq, ret: /^return\b/.test(text) };
      let m;
      let first = true;
      while ((m = re.exec(text))) {
        const name = m[2];
        if (PY_KW.has(name) && name !== 'print') continue;
        if (first && skipFirst) {
          first = false;
          continue;
        }
        first = false;
        const openIdx = m.index + m[0].length - 1;
        const closeIdx = findClose(text, openIdx);
        const args = text.slice(openIdx + 1, closeIdx);
        let loop = ctx.loop;
        for (const sp of spans) if (openIdx > sp.start && openIdx < sp.end) loop = sp.loop;
        model.calls.push({
          name,
          line,
          dot: !!m[1],
          obj: m[1] || null,
          args,
          argList: splitTop(args),
          loop,
          fn: ctx.fn,
          stmt: stmt.id,
          ret: stmt.ret,
          spread: /^\s*\*/.test(args),
        });
      }
    };

    for (let idx = 0; idx < logical.length; idx++) {
      const L = logical[idx];
      while (stack.length && stack[stack.length - 1].indent >= L.indent) close(stack.pop(), idx);
      const ctx = currentCtx();
      let text = L.text;
      let m;
      // decorators are kept for memo detection via fn.decorators
      if ((m = /^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/.exec(text))) {
        const openIdx = text.indexOf('(');
        const params = text.slice(openIdx + 1, findClose(text, openIdx));
        const decorators = [];
        for (let b = idx - 1; b >= 0 && logical[b].text.startsWith('@'); b--) decorators.push(logical[b].text);
        const fn = { name: m[1], params, line: L.line, endLine: L.line, parent: ctx.fn, body: '', decorators };
        model.fns.push(fn);
        stack.push({ indent: L.indent, kind: 'fn', ref: fn, idx });
        continue;
      }
      if (/^class\s/.test(text)) {
        stack.push({ indent: L.indent, kind: 'class', ref: { line: L.line }, idx });
        continue;
      }
      const loopM = /^(?:async\s+)?(for|while)\b(.*?):\s*(.*)$/.exec(text);
      // comprehension loops on this line
      const spans = [];
      const compRe = /\bfor\s+(.+?)\s+in\s+/g;
      let cm;
      let parentForComp = ctx.loop;
      let headerLoop = null;
      if (loopM) {
        const header = loopM[2].trim();
        headerLoop = mkLoop(loopM[1], header, L.line, ctx);
        parentForComp = headerLoop;
      }
      const scanText = loopM ? loopM[2] + ' ' + loopM[3] : text;
      // inline comprehension loops
      let compChainParent = loopM && !loopM[3] ? ctx.loop : parentForComp;
      if (loopM) compChainParent = headerLoop;
      while ((cm = compRe.exec(scanText))) {
        if (loopM && cm.index === 0 && loopM[1] === 'for') continue;
        // find enclosing bracket span
        let open = -1;
        let d = 0;
        for (let k = cm.index - 1; k >= 0; k--) {
          const ch = scanText[k];
          if (')]}'.includes(ch)) d++;
          else if ('([{'.includes(ch)) {
            if (d === 0) {
              open = k;
              break;
            }
            d--;
          }
        }
        if (open < 0) continue;
        const end = findClose(scanText, open);
        const rest = scanText.slice(cm.index + cm[0].length, end);
        const header = cm[1] + ' in ' + rest.split(/\bfor\b|\bif\b/)[0].trim();
        const prev = spans.length && spans[spans.length - 1].start === open ? spans[spans.length - 1].loop : compChainParent;
        const loop = mkLoop('comprehension', header, L.line, { loop: prev, fn: ctx.fn }, 'comprehension');
        loop.body = scanText.slice(open + 1, end);
        spans.push({ start: open, end, loop });
      }
      const callCtx = headerLoop ? { loop: headerLoop, fn: ctx.fn } : ctx;
      if (loopM) {
        // header calls + inline body (single-line loop) belong to the loop
        recordCalls(scanText, L.line, callCtx, spans, false);
        if (loopM[3]) headerLoop.body = loopM[3];
        else stack.push({ indent: L.indent, kind: 'loop', ref: headerLoop, idx });
        continue;
      }
      recordCalls(text, L.line, ctx, spans, false);
      if (/:\s*$/.test(text) && /^(if|elif|else|try|except|finally|with|match|case)\b/.test(text)) {
        stack.push({ indent: L.indent, kind: 'block', ref: { line: L.line }, idx });
      }
    }
    while (stack.length) close(stack.pop(), logical.length);
    // loop var for brace-free; header for while loops = condition
    return model;
  }

  /* ------------------------------------------------------------------ *
   * Type lookup (very small, regex based)
   * ------------------------------------------------------------------ */
  function buildTypeOf(clean) {
    const cache = new Map();
    return (name) => {
      if (!name) return null;
      if (cache.has(name)) return cache.get(name);
      const esc = name.replace(/\$/g, '\\$');
      let s = '';
      const decl = new RegExp('([A-Za-z_][\\w:.]*\\s*(?:<[^;(){}]*>)?(?:\\s*\\[\\s*\\])*)\\s*[&*]?\\s+' + esc + '\\s*(?:[=;({,)\\[:]|$)', 'm').exec(clean);
      if (decl) s += ' ' + decl[1];
      const assign = new RegExp('(?:^|[^\\w.])' + esc + '\\s*(?::\\s*([^=\\n]{1,60}))?\\s*:?=(?!=)\\s*([^;\\n]{0,90})', 'm').exec(clean);
      if (assign) s += ' ' + (assign[1] || '') + ' ' + assign[2];
      let ty = null;
      if (/priority_queue|PriorityQueue|heapq|\bHeap\b|BinaryHeap|MinPriorityQueue|MaxPriorityQueue/.test(s) || /^(heap|pq|minheap|maxheap|h)$/i.test(name)) ty = 'heap';
      else if (/\b(multiset|multimap|set|map)\s*</.test(s) || /TreeMap|TreeSet|SortedList|SortedDict|SortedSet|BTreeMap|BTreeSet/.test(s)) ty = 'ordered';
      else if (/unordered_map|unordered_set|HashMap|HashSet|Dictionary|\bdict\b|defaultdict|Counter|\bset\s*\(|new\s+(Map|Set)\b|\bMap\s*</.test(s) || /^\s*\{\s*\}?/.test(assign ? assign[2] : '') || /make\s*\(\s*map/.test(s) || /mutableMapOf|mutableSetOf|hashMapOf|hashSetOf|\bSet\s*</.test(s)) ty = 'hash';
      else if (/\bdeque\b|ArrayDeque|Queue\s*<|LinkedList|\bqueue\s*</.test(s)) ty = 'deque';
      else if (/\bstack\s*<|\bStack\s*</.test(s)) ty = 'stack';
      else if (/\bvector\s*<|ArrayList|List\s*<|\[\s*\]|\bArray\b|^\s*\[|list\s*\(|\bVec\b|vec!|IntArray|mutableListOf/.test(s)) ty = 'list';
      else if (/\bstring\b|\bString\b|\bstr\b|StringBuilder/.test(s)) ty = 'string';
      if (!ty && /^(st|stk|stack)$/i.test(name)) ty = 'stack';
      if (!ty && /^(q|queue|dq|que|deq)$/i.test(name)) ty = 'deque';
      cache.set(name, ty);
      return ty;
    };
  }

  /* ------------------------------------------------------------------ *
   * Loop classification
   * ------------------------------------------------------------------ */
  const ID_RE = /[A-Za-z_]\w*/g;
  const NOT_VAR = new Set(['int', 'long', 'auto', 'let', 'const', 'var', 'val', 'char', 'size_t', 'unsigned', 'bool', 'true', 'false', 'null', 'nullptr', 'None', 'True', 'False', 'and', 'or', 'not', 'in', 'of', 'is', 'len', 'size', 'length', 'empty', 'isEmpty', 'range', 'new', 'this', 'self', 'until', 'downTo', 'step', 'String', 'Integer', 'Math']);
  function condVars(header) {
    const out = [];
    const h = header.replace(/(\.|->)\s*[A-Za-z_]\w*\s*(\(\s*\))?/g, ' ');
    let m;
    ID_RE.lastIndex = 0;
    while ((m = ID_RE.exec(h))) {
      const v = m[0];
      const after = h.slice(m.index + v.length).trimStart();
      if (after.startsWith('(')) continue;
      if (NOT_VAR.has(v)) continue;
      if (!out.includes(v)) out.push(v);
    }
    return out;
  }
  function loopVar(loop) {
    if (loop.var) return loop.var;
    const h = loop.header || '';
    let m = /([A-Za-z_]\w*)\s*(?:,\s*[A-Za-z_]\w*\s*)*\s+(?:in|of)\s/.exec(h) || /([A-Za-z_]\w*)\s*\]?\s*:(?!:)/.exec(h) || /([A-Za-z_]\w*)\s*:?=(?!=)/.exec(h);
    return m ? m[1] : null;
  }
  const ADJ_RE = /\b(adj|adjs|graph|g|neighbors|neighbours|nei|nbrs|edges|children|connections|nexts|out|tree|graphs)\b|\.get\s*\(|\[\s*(u|v|node|cur|curr|x|top|front|vertex|city|course|src|w)\s*\]/;
  const DIRS_RE = /\b(dirs|directions|DIRS|DIRECTIONS|DIR|dir|moves|offsets|deltas|d4|d8|neighbors4|neighbors8|DELTAS|MOVES)\b/;
  function isConstLoop(h) {
    let m = /(?:<|<=)\s*(\d+)\s*(?:;|$|\))/.exec(h) || /\brange\s*\(\s*(?:-?\d+\s*,\s*)?(\d+)\s*(?:,\s*-?\d+\s*)?\)/.exec(h) || /\b0\s*\.\.<?=?\s*(\d+)\b/.exec(h) || /\buntil\s+(\d+)\b/.exec(h);
    if (m && +m[1] <= 64) return true;
    if (/<=?\s*['"]\s*['"]/.test(h)) return true; // char ranges 'a'..'z'
    if (DIRS_RE.test(h)) return true;
    if (/\b(?:in|of)\s+['"`]/.test(h) || /:\s*['"]/.test(h)) return true;
    if (/ascii_lowercase|ascii_uppercase|ascii_letters|string\.digits/.test(h)) return true;
    if (/\b(?:in|of)\s*[\[(]\s*[\[(]/.test(h) || /new\s+int\s*\[\s*\]\s*\[\s*\]\s*\{/.test(h) || /:\s*\{\s*\{/.test(h)) return true;
    return false;
  }
  function classifyLoops(model, typeOf) {
    const children = new Map();
    for (const L of model.loops) {
      if (L.parent) {
        if (!children.has(L.parent)) children.set(L.parent, []);
        children.get(L.parent).push(L);
      }
    }
    for (const L of model.loops) {
      const h = L.header || '';
      const body = L.body || '';
      L.var = loopVar(L);
      const cv = condVars(h);
      L.notes = [];
      if (L.kind === 'functional' || L.kind === 'comprehension') {
        L.cls = 'linear';
        if (L.kind === 'comprehension' && isConstLoop(h)) L.cls = 'const';
        continue;
      }
      if (isConstLoop(h)) {
        L.cls = 'const';
        continue;
      }
      // sqrt
      if (/([A-Za-z_]\w*)\s*\*\s*\1\s*<=?/.test(h) || /\bsqrt\s*\(/.test(h) || /isqrt/.test(h)) {
        L.cls = 'sqrt';
        continue;
      }
      // logarithmic step
      const stepOn = (v) =>
        new RegExp('\\b' + v + '\\s*(\\*=|/=|>>=|<<=|//=|>>>=)\\s*\\d').test(h + ' ' + body) ||
        new RegExp('\\b' + v + '\\s*=\\s*\\(?\\s*' + v + '\\s*(/|>>|\\*|<<|//|>>>)\\s*\\d').test(body) ||
        new RegExp('\\b' + v + '\\s*=\\s*(Math\\s*\\.\\s*floor|int|Math\\s*\\.\\s*trunc|parseInt)\\s*\\(\\s*' + v + '\\s*/').test(body) ||
        new RegExp('\\b' + v + '\\s*&=\\s*\\(?\\s*' + v + '\\s*-\\s*1').test(body) ||
        new RegExp('\\b' + v + '\\s*=\\s*' + v + '\\s*&\\s*\\(?\\s*' + v + '\\s*-\\s*1').test(body);
      const vars = L.var ? [L.var, ...cv] : cv;
      if (vars.some(stepOn)) {
        L.cls = 'log';
        continue;
      }
      // binary search
      if (/\b(mid|m|middle|pivot|md)\s*=(?!=)/.test(body) && /=\s*\(?\s*(mid|m|middle|md)\b/.test(body) && cv.length >= 2) {
        L.cls = 'log';
        L.notes.push('binary search');
        continue;
      }
      // queue / stack / heap driven traversal
      const qv = cv.find((v) => ['deque', 'stack', 'heap'].includes(typeOf(v)) || /^(q|queue|dq|que|bfs|frontier|stack|st|stk|heap|pq|minHeap|maxHeap|todo|level|cur|curr|nxt|next_level)$/.test(v));
      const isWhile = L.kw === 'while';
      const queueCond = isWhile && qv && (/empty|isEmpty|size|length|len\s*\(|count|Count/.test(h) || cv.length === 1);
      if (queueCond) {
        const nestedInLoop = !!L.parent && L.parent.fn === L.fn;
        const pops = /pop|poll|shift|dequeue|popleft|remove|front|top|Dequeue|removeFirst/.test(body);
        if (nestedInLoop && pops) {
          L.cls = 'amortized';
          L.notes.push(typeOf(qv) === 'stack' || /st|stack/.test(qv) ? 'monotonic stack' : 'amortized queue');
        } else {
          L.cls = 'traversal';
          if (typeOf(qv) === 'heap' || /heap|pq/i.test(qv)) L.heap = true;
          L.notes.push(L.heap ? 'heap-driven traversal' : 'queue/stack traversal');
        }
        continue;
      }
      // amortized two pointers / sliding window inner while
      if (isWhile && L.parent && L.parent.fn === L.fn) {
        const outer = L.parent;
        const outerBody = outer.body || '';
        const inc = new Set();
        const incRe = /([A-Za-z_]\w*)\s*(\+\+|--|\+=|-=)|(\+\+|--)\s*([A-Za-z_]\w*)/g;
        let m;
        while ((m = incRe.exec(body))) inc.add(m[1] || m[4]);
        // pointer jumps like `left = last.get(c) + 1` on a variable the condition reads
        const asgRe = /(?:^|[^\w.=!<>+\-*/%&|^])([A-Za-z_]\w*)\s*=(?!=)/g;
        while ((m = asgRe.exec(body))) if (cv.includes(m[1])) inc.add(m[1]);
        const outerVar = outer.var;
        const resetIn = (v) => {
          const outerOwn = outerBody.replace(body, ' ');
          return (
            new RegExp('(?:^|[^\\w.+\\-*/])' + v + '\\s*:?=(?!=)').test(outerOwn) ||
            new RegExp('\\b(int|let|var|long|auto|const|val|size_t)\\s+' + v + '\\b').test(outerOwn)
          );
        };
        const candidates = [...inc].filter((v) => v !== outerVar && !resetIn(v));
        if (candidates.length && cv.some((v) => candidates.includes(v) || /cnt|count|freq|window|need|have|sum|total|map|seen|mp|set/.test(v))) {
          L.cls = 'amortized';
          L.notes.push('sliding window / two pointers');
          continue;
        }
      }
      // inner loop of a traversal over adjacency / level size
      let anc = L.parent;
      while (anc && anc.cls !== 'traversal') anc = anc.parent;
      if (anc && (ADJ_RE.test(h) || /(size|length|len)\s*\(?\s*\)?/.test(h) && /\b(q|queue|dq|que|level|cur|curr)\b/.test(h))) {
        L.cls = 'edges';
        L.notes.push('adjacency (amortized over traversal)');
        continue;
      }
      L.cls = 'linear';
    }
    return children;
  }
  function loopFactor(L) {
    switch (L.cls) {
      case 'const':
      case 'amortized':
      case 'edges':
        return ONE;
      case 'log':
        return C(0, 1);
      case 'sqrt':
        return C(0.5);
      case 'traversal':
        return C(1, L.heap ? 1 : 0);
      default:
        return C(1);
    }
  }
  const LOOP_LABEL = {
    const: 'constant-bound loop',
    amortized: 'amortized loop',
    edges: 'adjacency loop',
    log: 'logarithmic loop',
    sqrt: '√n loop',
    traversal: 'traversal loop',
    linear: 'loop',
  };

  /* ------------------------------------------------------------------ *
   * Library call costs
   * ------------------------------------------------------------------ */
  const SORT_NAMES = new Set(['sort', 'sorted', 'stable_sort', 'sort_by', 'sortBy', 'sortWith', 'sortedBy', 'sort_unstable', 'sort_by_key', 'OrderBy', 'OrderByDescending', 'nsmallest', 'nlargest', 'partial_sort']);
  const HEAP_FNS = new Set(['heappush', 'heappop', 'heapreplace', 'heappushpop', 'push_heap', 'pop_heap']);
  const BS_NAMES = new Set(['lower_bound', 'upper_bound', 'binary_search', 'bisect', 'bisect_left', 'bisect_right', 'binarySearch', 'BinarySearch', 'equal_range', 'partition_point', 'floorKey', 'ceilingKey', 'floorEntry', 'ceilingEntry', 'higherKey', 'lowerKey']);
  function classifyCall(call, lang, typeOf) {
    const n = call.name;
    const obj = call.obj;
    const ty = typeOf(obj);
    const py = PY.has(lang);
    if (SORT_NAMES.has(n) && !(n === 'sort' && ty === 'hash')) return { factor: C(1, 1), label: n + '()', kind: 'sort' };
    if (n === 'heapify' || n === 'make_heap') return { factor: C(1), label: n + '()', kind: 'linear' };
    if (HEAP_FNS.has(n)) return { factor: C(0, 1), label: n + '()', kind: 'heap' };
    if (ty === 'heap' && /^(push|pop|offer|poll|add|remove|emplace|enqueue|dequeue|Enqueue|Dequeue|insert)$/.test(n)) return { factor: C(0, 1), label: (obj ? obj + '.' : '') + n + '()', kind: 'heap' };
    if (ty === 'ordered' && /^(insert|erase|find|count|lower_bound|upper_bound|put|get|add|remove|containsKey|contains|floor|ceiling|higher|lower|emplace|firstKey|lastKey|pollFirst|pollLast|first|last|bisect_left|bisect_right|pop|discard|ContainsKey|Add|Remove)$/.test(n)) return { factor: C(0, 1), label: (obj ? obj + '.' : '') + n + '()', kind: 'ordered' };
    if (BS_NAMES.has(n)) return { factor: C(0, 1), label: n + '()', kind: 'bsearch' };
    if (n === 'insort' || n === 'insort_left' || n === 'insort_right') return { factor: C(1), label: n + '()', kind: 'linear' };
    // hidden linear work
    const linearNames = ['indexOf', 'lastIndexOf', 'splice', 'shift', 'unshift', 'reverse', 'reversed', 'max_element', 'min_element', 'accumulate', 'memset', 'fill', 'copyOf', 'copyOfRange', 'toCharArray', 'deepcopy', 'arraycopy', 'frequency', 'iota', 'Reverse', 'IndexOf', 'ToList', 'ToArray', 'toList', 'toTypedArray', 'joinToString'];
    if (linearNames.includes(n)) return { factor: C(1), label: (obj ? obj + '.' : '') + n + '()', kind: 'linear' };
    if (n === 'includes' && !['hash', 'ordered'].includes(ty)) return { factor: C(1), label: (obj ? obj + '.' : '') + 'includes()', kind: 'linear' };
    if (n === 'join' && (py || /String/.test(obj || ''))) return { factor: C(1), label: 'join()', kind: 'linear' };
    if (/^(substr|substring|slice|subList|subSequence|Substring)$/.test(n)) return { factor: C(1), label: (obj ? obj + '.' : '') + n + '()', kind: 'linear', copy: true };
    if (/^(split|replace|replaceAll|repeat|strip|lower|upper|toLowerCase|toUpperCase|trim|concat|copy|clone|count|find|index)$/.test(n) && call.dot && (py || ty === 'string' || ty === 'list' || n === 'copy' || n === 'clone' || n === 'concat')) {
      if ((n === 'find' || n === 'count') && ['hash', 'ordered'].includes(ty)) return null;
      if (n === 'find' && lang === 'cpp' && ty !== 'string' && ty !== 'list') return null;
      return { factor: C(1), label: (obj ? obj + '.' : '') + n + '()', kind: 'linear' };
    }
    if (py && call.dot && n === 'pop' && /^\s*0\s*$/.test(call.args)) return { factor: C(1), label: (obj || 'list') + '.pop(0)', kind: 'linear', warn: 'pop0' };
    if (py && call.dot && n === 'insert' && /^\s*0\s*,/.test(call.args)) return { factor: C(1), label: (obj || 'list') + '.insert(0, …)', kind: 'linear', warn: 'insert0' };
    if (py && call.dot && n === 'remove' && ty === 'list') return { factor: C(1), label: obj + '.remove()', kind: 'linear' };
    if (/^(contains|remove|indexOf)$/.test(n) && ty === 'list' && !py) return { factor: C(1), label: obj + '.' + n + '()', kind: 'linear' };
    if ((n === 'erase' || n === 'insert') && ty === 'list' && lang === 'cpp') return { factor: C(1), label: obj + '.' + n + '()', kind: 'linear' };
    if (lang === 'cpp' && !call.dot && /^(find|count|reverse|count_if|find_if|all_of|any_of|none_of|unique|rotate|next_permutation|equal)$/.test(n)) return { factor: C(1), label: 'std::' + n + '()', kind: 'linear' };
    if (py && !call.dot && /^(sum|min|max|list|set|tuple|any|all|Counter|reversed|zip)$/.test(n) && call.argList.length === 1 && !/\bfor\b/.test(call.args) && !/^\s*\d/.test(call.args) && call.args.trim()) {
      if ((n === 'min' || n === 'max') && /key\s*=/.test(call.args)) return { factor: C(1), label: n + '()', kind: 'linear' };
      return { factor: C(1), label: n + '(…)', kind: 'linear' };
    }
    if ((n === 'max' || n === 'min') && call.spread) return { factor: C(1), label: 'Math.' + n + '(...)', kind: 'linear' };
    if (/^(Arrays|Collections)$/.test(obj || '') && /^(fill|max|min|reverse|stream|asList|equals|toString)$/.test(n)) return { factor: C(1), label: obj + '.' + n + '()', kind: 'linear' };
    return null;
  }

  /* ------------------------------------------------------------------ *
   * Constraints parsing (problem HTML → bounds)
   * ------------------------------------------------------------------ */
  function htmlToText(html) {
    return String(html || '')
      .replace(/<sup>\s*([^<]+?)\s*<\/sup>/gi, '^$1')
      .replace(/<\/(li|p|div|pre|br)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&le;/g, '<=')
      .replace(/&ge;/g, '>=')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&minus;/g, '-')
      .replace(/[≤]/g, '<=')
      .replace(/[≥]/g, '>=')
      .replace(/[−–]/g, '-')
      .replace(/[×]/g, '*');
  }
  function evalNum(expr) {
    const s = String(expr).replace(/,/g, '').replace(/\s+/g, '');
    if (!/^[-+]?[\d.^*+\-]+$/.test(s)) return NaN;
    // split on + / - (binary) keeping sign
    const terms = s.match(/[-+]?[^-+]+/g) || [];
    let total = 0;
    for (const term of terms) {
      const sign = term.startsWith('-') ? -1 : 1;
      const factors = term.replace(/^[-+]/, '').split('*');
      let prod = 1;
      for (const f of factors) {
        const [b, p] = f.split('^');
        const v = p !== undefined ? Math.pow(parseFloat(b), parseFloat(p)) : parseFloat(b);
        if (!isFinite(v)) return NaN;
        prod *= v;
      }
      total += sign * prod;
    }
    return total;
  }
  const SIZE_HINT = /length|\.size|\blen\b|\bn\b|\bm\b|number of|nodes|words|queries|edges|rows|cols|columns|\bcount\b|points|intervals|strings|elements|vertices|cities|people|courses/i;
  const VALUE_HINT = /\[\s*\w+\s*\]|\.val\b|\bval\b|value|target|\bx\b|\by\b|\bk\b|sum|weight|cost|price|time|limit/i;
  function parseConstraints(html) {
    const text = htmlToText(html);
    const idx = text.search(/Constraints\s*:?/i);
    if (idx < 0) return null;
    let section = text.slice(idx).replace(/^Constraints\s*:?/i, '');
    const stop = section.search(/Follow[\s-]?up|Note\s*:/i);
    if (stop > 0) section = section.slice(0, stop);
    const lines = section.split('\n').map((s) => s.trim()).filter(Boolean);
    const NUM = '(-?\\s*\\d[\\d.]*(?:\\s*\\^\\s*-?\\d+)?(?:\\s*\\*\\s*\\d[\\d.]*(?:\\s*\\^\\s*\\d+)?)*(?:\\s*[-+]\\s*\\d+)?)';
    const sizeVars = [];
    let valueBound = 0;
    for (const line of lines) {
      // range form: in the range [a, b]
      let m = new RegExp('\\[\\s*' + NUM + '\\s*,\\s*' + NUM + '\\s*\\]').exec(line);
      if (m && /number of|range|nodes|length/i.test(line)) {
        const hi = evalNum(m[2]);
        if (isFinite(hi)) sizeVars.push({ name: /nodes/i.test(line) ? 'nodes' : 'n', bound: hi, line });
        continue;
      }
      const parts = line.split(/<=|<(?!=)/);
      if (parts.length < 2) continue;
      const hiStr = parts[parts.length - 1].replace(/[.;]\s*$/, '').trim();
      const hi = evalNum(hiStr.split(/\s(?![\d^*+\-\s])/)[0]);
      const mid = parts.length >= 3 ? parts[parts.length - 2] : parts[0];
      if (!isFinite(hi)) continue;
      const lo = parts.length >= 3 ? evalNum(parts[0]) : NaN;
      if (VALUE_HINT.test(mid) && !/length|\.size|number of/i.test(mid)) {
        valueBound = Math.max(valueBound, Math.abs(hi), isFinite(lo) ? Math.abs(lo) : 0);
        continue;
      }
      if (SIZE_HINT.test(mid)) {
        for (const name of mid.split(',').map((s) => s.trim()).filter(Boolean)) sizeVars.push({ name, bound: hi, line });
      } else {
        valueBound = Math.max(valueBound, Math.abs(hi));
      }
    }
    if (!sizeVars.length && !valueBound) return null;
    const N = sizeVars.length ? Math.max(...sizeVars.map((v) => v.bound)) : 0;
    const names = sizeVars.map((v) => v.name.toLowerCase());
    const isGrid = (names.includes('m') && names.includes('n')) || names.some((n) => /grid|board|matrix/.test(n)) || /\bm\s*==\s*\w+\.length/.test(section);
    return { N, sizeVars, valueBound, isGrid, raw: lines };
  }
  const TARGETS = [
    [11, 'O(n!)'],
    [25, 'O(2ⁿ · n)'],
    [100, 'O(n⁴)'],
    [500, 'O(n³)'],
    [1e4, 'O(n²)'],
    [1e6, 'O(n log n)'],
    [1e8, 'O(n)'],
    [Infinity, 'O(log n) or O(√n)'],
  ];
  function targetFor(N) {
    for (const [lim, label] of TARGETS) if (N <= lim) return label;
    return 'O(1)';
  }
  function verdictFor(c, cons) {
    if (!cons || !cons.N) return null;
    const N = cons.N;
    const ops = opsLog10(c, N);
    const level = ops <= 8 ? 'ok' : ops <= 9 ? 'warn' : 'bad';
    return {
      N,
      target: targetFor(N),
      opsLog10: ops,
      level,
      text: level === 'ok' ? 'Likely fits the time limit' : level === 'warn' ? 'Borderline — might TLE' : 'Likely Time Limit Exceeded',
      grid: cons.isGrid,
    };
  }

  /* ------------------------------------------------------------------ *
   * Space complexity
   * ------------------------------------------------------------------ */
  const SMALL = (s) => /^\s*\(?\s*\d+\s*\)?\s*$/.test(s) && parseInt(s.replace(/\D/g, ''), 10) <= 256;
  function analyzeSpace(clean, lang, model, recs, cum, hasLoops) {
    const items = [];
    const add = (c, label, line) => items.push({ c, label, line });
    const lines = clean.split('\n');
    lines.forEach((ln, k) => {
      const L = k + 1;
      if (!ln.trim()) return;
      const twoD =
        /vector\s*<\s*vector\s*<[^;]*>\s*>\s*[A-Za-z_]\w*\s*\(\s*[^)\s]/.test(ln) ||
        /new\s+\w+\s*\[\s*[^\]\s][^\]]*\]\s*\[\s*[^\]\s][^\]]*\]/.test(ln) ||
        /\[\s*\[[^\]]*\]\s*\*\s*\(?[\w.+\- ]+\)?\s*for\s+\w+\s+in\s+range/.test(ln) ||
        /\[\s*\[[^\]]*\bfor\b[^\]]*\]\s*for\b/.test(ln) ||
        /Array\.from\s*\(\s*\{\s*length[^}]*\}\s*,\s*\(\)\s*=>\s*(new\s+)?Array/.test(ln) ||
        /Array\s*\([^)]*\)\s*\.fill\s*\([^)]*\)\s*\.map\s*\(\s*\(\)\s*=>\s*(new\s+)?Array/.test(ln) ||
        /make\s*\(\s*\[\]\[\]/.test(ln) ||
        /vec!\s*\[\s*vec!/.test(ln) ||
        /Array\s*\(\s*\w+\s*\)\s*\{\s*(Int|Long|Boolean|Char|Double)?Array\s*\(/.test(ln);
      if (twoD) {
        if (/\[\s*\d{1,3}\s*\]\s*\[\s*\d{1,3}\s*\]/.test(ln)) add(ONE, 'fixed-size 2-D table', L);
        else add(C(2), '2-D table', L);
        return;
      }
      let m =
        /\bvector\s*<[^;]*?>\s*[A-Za-z_]\w*\s*\(\s*([^,)]+)/.exec(ln) ||
        /\bnew\s+\w+\s*\[\s*([^\]]+)\]/.exec(ln) ||
        (PY.has(lang) ? /(?:=|\(|,|return)\s*\[\s*[^\]\[]*\]\s*\*\s*\(?\s*([\w.+\- ()]+)/.exec(ln) : null) ||
        /new\s+Array\s*\(\s*([^)]+)\)/.exec(ln) ||
        /\bArray\s*\(\s*([^)]+)\)\s*\.fill/.exec(ln) ||
        /new\s+(?:Int32|Uint8|Uint16|Uint32|Float64|Int8|Int16|BigInt64)Array\s*\(\s*([^)]+)\)/.exec(ln) ||
        /make\s*\(\s*\[\]\w+\s*,\s*([^,)]+)/.exec(ln) ||
        /\b(?:Int|Long|Boolean|Char|Double)Array\s*\(\s*([^)]+)\)/.exec(ln) ||
        /vec!\s*\[[^;\]]*;\s*([^\]]+)\]/.exec(ln) ||
        /\b(?:int|long|bool|char|double)\s+[A-Za-z_]\w*\s*\[\s*([^\]]+)\]/.exec(ln);
      if (m && (/[<&]/.test(m[1]) || /^\s*[A-Za-z_][\w:]*\s+[A-Za-z_]\w*\s*$/.test(m[1]))) m = null; // a declaration, not a size
      if (m) {
        if (SMALL(m[1])) add(ONE, 'fixed-size array', L);
        else add(C(1), 'array of size ' + m[1].trim().replace(/\s+/g, ' ').slice(0, 24), L);
        return;
      }
      if (/\blist\s*\(\s*range|Array\.from\s*\(|\[\s*\.\.\.\s*\w+\s*\]|\.split\s*\(\s*['"]\s*['"]\s*\)|\.toCharArray\s*\(|\bsorted\s*\(/.test(ln)) {
        add(C(1), 'copy of the input', L);
        return;
      }
      if (/=\s*\[[^\]]*\bfor\b/.test(ln)) {
        add(C(1), 'list comprehension', L);
        return;
      }
      if (/unordered_map|unordered_set|\bmap\s*<|\bset\s*<|multiset|HashMap|HashSet|TreeMap|TreeSet|Dictionary\s*<|HashSet\s*<|new\s+Map\b|new\s+Set\b|\bdict\s*\(|defaultdict|Counter\s*\(|\bset\s*\(\s*\)|make\s*\(\s*map|mutableMapOf|mutableSetOf|hashMapOf|HashMap::new|HashSet::new|BTreeMap|SortedList|priority_queue|PriorityQueue|deque|ArrayDeque|\bstack\s*<|\bqueue\s*</.test(ln) || ((PY.has(lang) || /script/.test(lang)) && /=\s*(\{\s*\}|\[\s*\])\s*;?\s*$/.test(ln))) {
        if (hasLoops) add(C(1), 'auxiliary collection', L);
      }
    });
    // growth through insertions inside loops
    for (const call of model.calls) {
      if (!call.loop) continue;
      if (!/^(push_back|emplace_back|push|append|add|offer|insert|put|appendleft|unshift|enqueue|emplace|addLast|addFirst|Add|Push|Enqueue|setdefault)$/.test(call.name)) continue;
      let c = cum(call.loop);
      // a collection re-created inside a loop only lives for one iteration of that loop
      if (call.obj) {
        const declRe = new RegExp('(?:^|[^\\w.])' + call.obj.replace(/\$/g, '\\$') + '\\s*(?::[^=;\\n]*)?(?:=(?!=)|;|\\(|\\{|:=)');
        const declLine = lines.findIndex((ln) => declRe.test(ln)) + 1;
        if (declLine > 0) {
          let inner = null;
          for (const L of model.loops) {
            if (L.fn !== call.fn || L.line > declLine || (L.endLine || L.line) < declLine) continue;
            if (L.line === declLine && L.kind !== 'comprehension') continue; // declared in the loop header itself
            if (!inner || cum(L).e > cum(inner).e) inner = L;
          }
          if (inner) c = { ...c, e: Math.max(0, c.e - cum(inner).e) };
        }
      }
      if (c.e >= 1) add(capC(C(Math.min(2, Math.floor(c.e)))), (call.obj ? call.obj + '.' : '') + call.name + '() in a loop', call.line);
    }
    for (const r of recs) {
      if (r.kind === 'memo') add(C(r.dims), 'memo table (' + r.dims + '-D state)', r.fn.line);
      if (r.kind === 'halving' || r.kind === 'dc') add(C(0, 1), r.fn.name + '() recursion depth (log n)', r.fn.line);
      else if (r.kind === 'grid') add(C(2), r.fn.name + '() recursion depth (up to m·n)', r.fn.line);
      else add(C(1), r.fn.name + '() recursion stack' + (r.kind === 'tree' ? ' (tree height, O(n) worst case)' : ''), r.fn.line);
    }
    let best = ONE;
    for (const it of items) best = maxC(best, it.c);
    items.sort((a, b) => cmp(b.c, a.c));
    const seen = new Set();
    const uniq = items.filter((it) => {
      const k = it.label + '@' + it.line;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return { c: best, label: fmt(best), items: uniq.slice(0, 8).map((it) => ({ ...it, cLabel: fmt(it.c) })) };
  }

  /* ------------------------------------------------------------------ *
   * Main entry
   * ------------------------------------------------------------------ */
  const COLLECTION_ARG = /^\s*(self|this|nums|arr|array|a|s|t|grid|memo|dp|cache|graph|adj|board|matrix|path|res|ans|result|output|cur|curr|visited|seen|used|candidates|words|word|text|root|true|false|null|nullptr|None|True|False|-?\d+|&?\w+\s*\.\s*\w+|\w+\s*\[[^\]]*\]\s*\[[^\]]*\]|vis|out|list|lst|sb|chars|cnt|count|freq|mp|map|st|stack|q|queue|heap|pq|ds|edges|nodes|prices|points|intervals|piles|coins|costs|heights|weights)\s*$/;

  function analyze(code, langIn, opts = {}) {
    const lang = normLang(langIn);
    const fam = family(lang);
    const src = String(code || '').replace(/\r\n?/g, '\n');
    const { clean, comments } = stripCode(src, lang);
    const model = fam === 'python' ? parsePython(clean) : parseBrace(tokenize(clean), lang);
    const typeOf = buildTypeOf(clean);
    classifyLoops(model, typeOf);
    const cons = opts.constraints || (opts.html ? parseConstraints(opts.html) : null);

    const cumCache = new Map();
    const cum = (L) => {
      if (!L) return ONE;
      if (cumCache.has(L)) return cumCache.get(L);
      const v = mul(cum(L.parent), loopFactor(L));
      cumCache.set(L, v);
      return v;
    };
    const fnByName = new Map();
    for (const f of model.fns) if (f.name && !fnByName.has(f.name)) fnByName.set(f.name, f);
    const resolveUser = (call) => {
      if (call.dot && !/^(self|this|Solution)$/.test(call.obj || '')) return null;
      return fnByName.get(call.name) || null;
    };

    /* recursion ------------------------------------------------------ */
    const recInfo = new Map();
    function recursionOf(fn) {
      if (recInfo.has(fn)) return recInfo.get(fn);
      const self = model.calls.filter((c) => c.fn === fn && c.name === fn.name && resolveUser(c) === fn);
      if (!self.length) {
        recInfo.set(fn, null);
        return null;
      }
      const body = fn.body || '';
      const decorators = (fn.decorators || []).join(' ');
      const args = self.map((c) => c.args).join(' | ');
      // effective branching: returns in different statements are exclusive branches
      const byStmt = new Map();
      for (const c of self) {
        if (!byStmt.has(c.stmt)) byStmt.set(c.stmt, { n: 0, ret: c.ret });
        byStmt.get(c.stmt).n++;
      }
      let nonRet = 0;
      let retMax = 0;
      for (const v of byStmt.values()) {
        if (v.ret) retMax = Math.max(retMax, v.n);
        else nonRet += v.n;
      }
      const branching = Math.max(1, nonRet, retMax);
      const selfLoops = self.map((c) => c.loop).filter((L) => L && L.fn === fn && L.cls !== 'const');
      const inLoop = selfLoops.length > 0;
      const loopHeaders = selfLoops.map((L) => L.header || '').join(' ');
      const memo = /@(functools\s*\.\s*)?(lru_)?cache\b/.test(decorators) || /\b(memo\w*|cache\w*|dp|mem|computed|lookup|seen_states)\b\s*(\[|\.(get|has|count|find|containsKey|contains|getOrDefault)\b|\bin\b)/.test(body) || /\b(memo|cache|dp|mem)\s*\[[^\]]*\]\s*(!=|>=|==|!==|===)\s*-?\s*1/.test(body) || /\bin\s+(memo\w*|cache\w*|dp)\b/.test(body);
      const visited = /\b(visited|vis|seen|explored|marked|discovered|color|colors|state)\b/.test(body) || /\b(grid|board|matrix|image|g|mat|land)\s*\[[^\]]+\]\s*\[[^\]]+\]\s*=(?!=)/.test(body);
      const gridArgs = self.some((c) => c.argList.length >= 2 && /[+-]\s*1\b|\bd[xyrc]\b|\bdir|\bnx\b|\bny\b|\bnr\b|\bnc\b/.test(c.args));
      const treeLike = /(\.|->)\s*(left|right|next|children|child|kids)\b|\b(left|right|child|children|kids)\b/.test(args) || /\bTreeNode\b|\bNode\b|\bListNode\b/.test(fn.params || '');
      const halving = /\/\s*2\b|>>\s*1\b|\bmid\b|\/\/\s*2\b|\bhalf\b|\bm\s*\+\s*1\b|\bm\s*-\s*1\b/.test(args) || (/\bmid\b/.test(body) && branching <= 2);
      const used = /\b(used|taken|chosen|inPath|onPath|visit|picked|usedMask|mask)\b/.test(body) || /\bswap\s*\(/.test(body);
      let kind;
      let dims = 1;
      if (memo) {
        kind = 'memo';
        const dm = /\b(memo\w*|cache\w*|dp|mem)\s*((?:\[[^\]]*\]\s*)+)/.exec(body);
        const bracketDims = dm ? (dm[2].match(/\[/g) || []).length : 0;
        const argDims = Math.max(...self.map((c) => c.argList.filter((a) => !COLLECTION_ARG.test(a)).length), 1);
        dims = Math.max(1, Math.min(3, bracketDims || argDims));
      } else if (inLoop && (ADJ_RE.test(loopHeaders) || DIRS_RE.test(loopHeaders))) kind = gridArgs || DIRS_RE.test(loopHeaders) ? 'grid' : 'graph';
      else if (!inLoop && visited && gridArgs) kind = 'grid';
      else if (!inLoop && visited) kind = 'graph';
      else if (treeLike) kind = 'tree';
      else if (inLoop) kind = used ? 'perm' : 'subset';
      else if (halving) kind = branching >= 2 ? 'dc' : 'halving';
      else if (branching >= 2) kind = 'exp';
      else kind = 'linear';
      const info = { fn, kind, dims, branching, sites: self.length, selfLoops, line: self[0].line, memo };
      recInfo.set(fn, info);
      return info;
    }

    const items = [];
    const memoT = new Map();
    const visiting = new Set();
    function baseCost(fn, excludeLoops) {
      let best = ONE;
      let why = null;
      const consider = (c, w) => {
        if (cmp(c, best) > 0) {
          best = c;
          why = w;
        }
      };
      const excluded = (L) => {
        for (let a = L; a; a = a.parent) if (excludeLoops && excludeLoops.has(a)) return true;
        return false;
      };
      const cumEx = (L) => {
        if (!L) return ONE;
        return mul(cumEx(L.parent), excluded(L) && excludeLoops.has(L) ? ONE : loopFactor(L));
      };
      for (const L of model.loops) {
        if (L.fn !== fn) continue;
        const c = excludeLoops ? cumEx(L) : cum(L);
        consider(c, { type: 'loop', loop: L });
      }
      for (const call of model.calls) {
        if (call.fn !== fn) continue;
        const base = call.loop ? (excludeLoops ? cumEx(call.loop) : cum(call.loop)) : ONE;
        const cc = classifyCall(call, lang, typeOf);
        if (cc) consider(mul(base, cc.factor), { type: 'call', call, label: cc.label, kind: cc.kind });
        const callee = resolveUser(call);
        if (callee && callee !== fn) {
          const t = total(callee);
          if (cmp(t.c, ONE) > 0) consider(mul(base, t.c), { type: 'user', call, callee, inner: t });
        }
      }
      return { c: best, why };
    }
    function total(fn) {
      if (memoT.has(fn)) return memoT.get(fn);
      if (visiting.has(fn)) return { c: ONE, why: null };
      visiting.add(fn);
      const base = baseCost(fn, null);
      let res = base;
      const rec = fn ? recursionOf(fn) : null;
      if (rec) {
        const ex = new Set(rec.selfLoops);
        const per = ['memo'].includes(rec.kind) ? base.c : baseCost(fn, ex).c;
        let c;
        switch (rec.kind) {
          case 'memo':
            c = mul(C(rec.dims), per);
            break;
          case 'grid':
            c = mul(C(cons && cons.isGrid ? 2 : 2), per);
            break;
          case 'graph':
          case 'tree':
          case 'linear':
            c = mul(C(1), per);
            break;
          case 'halving':
            c = per.e >= 1 ? per : mul(C(0, 1), per);
            break;
          case 'dc':
            c = per.e >= 1 ? mul(C(0, 1), per) : C(1);
            break;
          case 'perm':
            c = { ...C(1), f: true };
            break;
          case 'subset':
            c = C(1, 0, 2);
            break;
          case 'exp':
          default:
            c = mul(C(0, 0, Math.min(rec.branching, 9)), per);
        }
        if (cmp(c, res.c) >= 0) res = { c, why: { type: 'rec', rec } };
      }
      visiting.delete(fn);
      memoT.set(fn, res);
      return res;
    }

    /* totals --------------------------------------------------------- */
    const calledBy = new Map();
    for (const call of model.calls) {
      const callee = resolveUser(call);
      if (callee && callee !== call.fn) calledBy.set(callee, true);
    }
    const roots = model.fns.filter((f) => !calledBy.has(f) && !(f.parent && f.parent.name));
    let overall = total(null);
    let overallFn = null;
    for (const f of roots.length ? roots : model.fns) {
      const t = total(f);
      if (cmp(t.c, overall.c) > 0) {
        overall = t;
        overallFn = f;
      }
    }

    /* breakdown items ------------------------------------------------ */
    const pushItem = (c, label, detail, line) => items.push({ c, label, detail, line });
    const loopChain = (L) => {
      const chain = [];
      for (let a = L; a && a.fn === L.fn; a = a.parent) chain.unshift(a);
      return chain;
    };
    const hasChild = new Set(model.loops.map((L) => L.parent).filter(Boolean));
    for (const L of model.loops) {
      if (hasChild.has(L)) continue; // only leaves describe full nests
      const chain = loopChain(L);
      const c = cum(L);
      const desc = chain.map((x) => (x.kind === 'functional' ? x.kw + '()' : x.kind === 'comprehension' ? 'comprehension' : x.kw) + ' (L' + x.line + (x.cls !== 'linear' ? ', ' + LOOP_LABEL[x.cls] : '') + ')').join(' → ');
      const notes = chain.flatMap((x) => x.notes || []);
      pushItem(c, chain.length > 1 ? 'Nested loops' : LOOP_LABEL[L.cls] === 'loop' ? 'Loop' : LOOP_LABEL[L.cls][0].toUpperCase() + LOOP_LABEL[L.cls].slice(1), desc + (notes.length ? ' — ' + [...new Set(notes)].join(', ') : ''), chain[0].line);
    }
    for (const call of model.calls) {
      const cc = classifyCall(call, lang, typeOf);
      if (!cc) continue;
      const c = mul(cum(call.loop), cc.factor);
      pushItem(c, cc.label, call.loop ? 'inside loop at L' + call.loop.line : 'called once', call.line);
    }
    const RK = {
      memo: (r) => 'memoized recursion over ' + r.dims + '-D state',
      grid: () => 'grid DFS — each cell visited once',
      graph: () => 'graph DFS — each vertex/edge visited once',
      tree: () => 'tree traversal — each node visited once',
      linear: () => 'linear recursion (depth n)',
      halving: () => 'recursion halves the input',
      dc: (r) => 'divide & conquer (' + r.branching + ' halves)',
      perm: () => 'backtracking over permutations',
      subset: () => 'backtracking over subsets / combinations',
      exp: (r) => r.branching + ' recursive calls per frame without memoization',
    };
    for (const f of model.fns) {
      const r = recursionOf(f);
      if (!r) continue;
      const t = total(f);
      pushItem(t.c, f.name + '()', RK[r.kind](r), f.line);
    }
    for (const f of model.fns) {
      for (const call of model.calls) {
        if (call.fn !== f) continue;
        const callee = resolveUser(call);
        if (!callee || callee === f || !call.loop) continue;
        const t = total(callee);
        if (cmp(t.c, ONE) <= 0) continue;
        pushItem(mul(cum(call.loop), t.c), callee.name + '() in loop', 'helper costing ' + fmt(t.c) + ' called inside loop at L' + call.loop.line, call.line);
      }
    }
    items.sort((a, b) => cmp(b.c, a.c) || a.line - b.line);
    const seenItem = new Set();
    const timeItems = items
      .filter((it) => {
        const k = it.label + it.line + it.detail;
        if (seenItem.has(k)) return false;
        seenItem.add(k);
        return true;
      })
      .slice(0, 8)
      .map((it) => ({ ...it, cLabel: fmt(it.c), dominant: cmp(it.c, overall.c) === 0 }));

    const recs = model.fns.map(recursionOf).filter(Boolean);
    const hasLoops = model.loops.some((L) => L.cls !== 'const') || recs.length > 0;
    const space = analyzeSpace(clean, lang, model, recs, cum, hasLoops);

    /* metrics ---------------------------------------------------------- */
    const rawLines = src.split('\n');
    const cleanLines = clean.split('\n');
    const codeLines = cleanLines.filter((l) => /[^\s{}()\[\];]/.test(l)).length;
    let maxDepth = 0;
    for (const L of model.loops) {
      let d = 0;
      for (let a = L; a; a = a.parent) d++;
      maxDepth = Math.max(maxDepth, d);
    }
    const decisions = (clean.match(/\b(if|elif|for|while|case|catch|except|when)\b|&&|\|\||\?\?|\band\b|\bor\b|\s\?\s/g) || []).length;

    /* structures & patterns -------------------------------------------- */
    const has = (re) => re.test(clean);
    const structures = [];
    const S = (cond, name) => cond && structures.push(name);
    S(has(/unordered_map|HashMap|Dictionary\s*<|new\s+Map\b|\bdict\s*\(|defaultdict|Counter|\bMap\s*<|make\s*\(\s*map|mutableMapOf|hashMapOf|LinkedHashMap/) || ((PY.has(lang) || /script/.test(lang)) && /=\s*\{\s*\}/.test(clean)), 'Hash Map');
    S(has(/unordered_set|HashSet|new\s+Set\b|\bset\s*\(|\bSet\s*</), 'Hash Set');
    S(has(/\b(map|set|multiset|multimap)\s*<|TreeMap|TreeSet|SortedList|SortedDict|BTreeMap|BTreeSet/), 'Ordered Map/Set');
    S(has(/priority_queue|PriorityQueue|heapq|BinaryHeap|MinPriorityQueue|MaxPriorityQueue|container\/heap/), 'Heap');
    S(has(/\bstack\s*<|\bStack\s*<|\b(stack|stk|st)\s*=\s*\[\s*\]|\bpush\s*\(|\bpop_back\s*\(|\.pop\s*\(\s*\)/) && has(/\b(stack|stk|st|Stack)\b/), 'Stack');
    S(has(/\bqueue\s*<|\bdeque\b|Queue\s*<|ArrayDeque|collections\.deque|\bpopleft\b|\.poll\s*\(|\.shift\s*\(/), 'Queue/Deque');
    S(has(/\bListNode\b/), 'Linked List');
    S(has(/\bTreeNode\b/), 'Binary Tree');
    S(has(/\bTrie\b|TrieNode|children\s*\[\s*26\s*\]|children\s*=\s*\{\s*\}/), 'Trie');
    S(has(/\b(adj|graph|neighbors|edges)\b/), 'Graph');
    S(has(/\bparent\s*\[|\bfind\s*\([^)]*\)\s*[!=]=|\bunion\s*\(|\bDSU\b|UnionFind|\bfind\s*\(\s*parent/), 'Union-Find');
    S(has(/\bvector\s*<\s*vector|\[\s*\]\s*\[\s*\]|\[\s*\[[^\]]*\]\s*\*|Array\.from\s*\(\s*\{/), '2-D Array');

    const patterns = [];
    const P = (cond, name) => cond && !patterns.includes(name) && patterns.push(name);
    P(model.loops.some((L) => (L.notes || []).includes('binary search')) || BS_NAMES.has([...model.calls].map((c) => c.name).find((n) => BS_NAMES.has(n))), 'Binary Search');
    P(model.loops.some((L) => (L.notes || []).includes('sliding window / two pointers')), 'Sliding Window');
    P(has(/while\s*\(?\s*(l|left|lo|low|i|start)\s*<=?\s*(r|right|hi|high|j|end)\b/) && !model.loops.some((L) => (L.notes || []).includes('binary search')), 'Two Pointers');
    P(has(/\b(prefix|pre|presum|psum|prefixSum|prefix_sum|cumsum)\b/) || has(/\b(\w+)\s*\[\s*(\w+)\s*\+\s*1\s*\]\s*=\s*\1\s*\[\s*\2\s*\]\s*\+/), 'Prefix Sum');
    P(recs.some((r) => r.kind === 'memo') || has(/\bdp\b\s*[\[=]/), 'Dynamic Programming');
    P(model.loops.some((L) => L.cls === 'traversal' && !L.heap && /queue|q\b|dq|deque|bfs|level|frontier/i.test(L.header)), 'BFS');
    P(recs.some((r) => ['graph', 'grid', 'tree'].includes(r.kind)) || model.fns.some((f) => /^dfs/i.test(f.name)), 'DFS');
    P(recs.some((r) => ['perm', 'subset'].includes(r.kind)), 'Backtracking');
    P(model.calls.some((c) => SORT_NAMES.has(c.name)), 'Sorting');
    P(model.loops.some((L) => (L.notes || []).includes('monotonic stack')), 'Monotonic Stack');
    P(model.loops.some((L) => L.heap) || has(/dijkstra/i), "Dijkstra / Heap traversal");
    P(has(/\b1\s*<<|<<\s*1\b|>>\s*1\b|&\s*1\b|\^=|__builtin_popcount|bitCount|bit_count|&\s*\(\s*\w+\s*-\s*1\s*\)|\bmask\b/), 'Bit Manipulation');
    P(recs.some((r) => r.kind === 'dc'), 'Divide & Conquer');
    P(has(/\bgcd\b|1e9\s*\+\s*7|1000000007|10\*\*9\s*\+\s*7|\bMOD\b|\bisPrime\b|\bsieve\b/i), 'Math');
    P(structures.includes('Union-Find'), 'Union-Find');
    P(structures.includes('Trie'), 'Trie');

    /* warnings --------------------------------------------------------- */
    const warnings = [];
    const W = (level, title, detail, line) => warnings.push({ level, title, detail, line });
    const lineOf = (re) => {
      for (let k = 0; k < cleanLines.length; k++) if (re.test(cleanLines[k])) return k + 1;
      return null;
    };
    const DEBUG = {
      cpp: /\b(cout|cerr|printf)\b/,
      c: /\bprintf\s*\(/,
      java: /System\s*\.\s*(out|err)\s*\.\s*print/,
      python: /^\s*print\s*\(/,
      python3: /^\s*print\s*\(/,
      javascript: /console\s*\.\s*(log|debug|info|table)\s*\(/,
      typescript: /console\s*\.\s*(log|debug|info|table)\s*\(/,
      golang: /fmt\s*\.\s*Print/,
      csharp: /Console\s*\.\s*Write/,
      kotlin: /\bprintln\s*\(/,
      swift: /^\s*print\s*\(/,
      rust: /\b(println|eprintln|dbg)!\s*\(/,
      ruby: /^\s*(puts|p|pp)\s/,
      php: /\b(echo|var_dump|print_r)\b/,
      scala: /\bprintln\s*\(/,
      dart: /^\s*print\s*\(/,
    };
    if (DEBUG[lang]) {
      const ln = lineOf(DEBUG[lang]);
      if (ln) W('warn', 'Debug output left in code', 'Printing to stdout slows down submissions. Remove it before submitting.', ln);
    }
    if (['cpp', 'java', 'c', 'csharp', 'golang', 'kotlin', 'swift'].includes(lang)) {
      const ln = lineOf(/\(\s*(\w+)\s*\+\s*(\w+)\s*\)\s*(\/\s*2|>>\s*1)/);
      if (ln) W('info', 'Possible overflow when computing mid', 'Use lo + (hi - lo) / 2 instead of (lo + hi) / 2 to avoid integer overflow.', ln);
    }
    if (cons && cons.valueBound >= 1e9 && ['cpp', 'java', 'c', 'csharp'].includes(lang) && /\bint\b/.test(clean) && /\b\w+\s*\*\s*\w+|\+=/.test(clean) && !/\blong\b|int64|long long/.test(clean)) {
      W('warn', 'Integer overflow risk', 'Values go up to ' + fmtBig(cons.valueBound) + '. Sums or products of int may overflow — consider long / long long.', lineOf(/\+=|\b\w+\s*\*\s*\w+/));
    }
    for (const call of model.calls) {
      const cc = classifyCall(call, lang, typeOf);
      if (cc && cc.warn && call.loop) W('warn', cc.label + ' inside a loop is O(n)', 'Use collections.deque and popleft()/appendleft() for O(1) queue operations.', call.line);
      if (cc && cc.kind === 'linear' && call.loop && cum(call.loop).e >= 1 && !cc.warn && cc.label !== 'join()') {
        W('info', 'Hidden O(n) work inside a loop', cc.label + ' runs in linear time, so the loop at L' + call.loop.line + ' costs more than it looks.', call.line);
      }
      if (/script/.test(lang) && (call.name === 'shift' || call.name === 'unshift') && call.loop) W('warn', 'Array.' + call.name + '() inside a loop is O(n)', 'Use an index pointer or a deque structure for queue operations.', call.line);
    }
    if (/script/.test(lang)) {
      const v = lineOf(/(^|[;{\s])var\s+\w/);
      if (v) W('info', 'Prefer let / const over var', 'var is function-scoped and can cause subtle bugs in loops and closures.', v);
      const eq = lineOf(/[^=!<>]==[^=]|!=[^=]/);
      if (eq) W('info', 'Loose equality (== / !=)', 'Use === and !== to avoid type coercion surprises.', eq);
    }
    if (lang === 'java') {
      const ln = lineOf(/\w+\s*==\s*"|"\s*==\s*\w/);
      if (ln) W('warn', 'String compared with ==', 'Use .equals() to compare String contents.', ln);
      const strConcat = model.calls.length >= 0 && /\bString\s+(\w+)\b/.exec(clean);
      if (strConcat && model.loops.some((L) => new RegExp('\\b' + strConcat[1] + '\\s*\\+=').test(L.body))) W('warn', 'String concatenation in a loop', 'Each += copies the string (O(n²) overall). Use StringBuilder.', lineOf(new RegExp('\\b' + strConcat[1] + '\\s*\\+=')));
      const st = lineOf(/^\s*(private|public|protected)?\s*static\s+(?!final)(?![\w<>\[\], ]+\s*\()[\w<>\[\], ]+\s+\w+\s*(=|;)/);
      if (st) W('warn', 'Mutable static field', 'LeetCode reuses the JVM between test cases — static state can leak across tests. Reset it in your method.', st);
    }
    if (lang === 'cpp') {
      const byVal = lineOf(/[(,]\s*(const\s+)?(vector|string|map|unordered_map|set|unordered_set)\s*(<[^&()]*>)?\s+\w+\s*[,)]/);
      if (byVal) W('info', 'Container passed by value', 'This copies the container on every call. Pass by reference (const T&) instead.', byVal);
      const clsIdx = clean.search(/\bclass\s+Solution\b/);
      if (clsIdx > 0) {
        const pre = clean.slice(0, clsIdx).split('\n');
        for (let k = 0; k < pre.length; k++) {
          const l = pre[k].trim();
          if (l && /;\s*$/.test(l) && !/^(#|using|typedef|const|constexpr|struct|class|template|static\s+const|enum|namespace)/.test(l) && !/\)\s*;$/.test(l)) {
            W('warn', 'Global variable', 'Globals persist between LeetCode test cases. Clear them at the start of your method.', k + 1);
            break;
          }
        }
      }
    }
    if (PY.has(lang)) {
      const clsAttr = /^class\s+\w+[^\n]*:\n((?:[ \t]+[^\n]*\n|\s*\n)*)/m.exec(clean);
      if (clsAttr && /^[ \t]{2,8}\w+\s*=\s*(\[\s*\]|\{\s*\}|set\(\)|dict\(\)|defaultdict|Counter)/m.test(clsAttr[1].split(/\n[ \t]+def\s/)[0])) W('warn', 'Mutable class attribute', 'Class-level lists/dicts are shared between test cases. Initialise them inside your method.', lineOf(/^[ \t]{2,8}\w+\s*=\s*(\[\s*\]|\{\s*\}|set\(\)|dict\(\)|defaultdict|Counter)/));
      if (recs.some((r) => ['linear', 'graph', 'grid', 'tree', 'memo'].includes(r.kind)) && cons && cons.N > 900 && !/setrecursionlimit/.test(clean)) W('info', 'Python recursion limit', 'Default recursion depth is ~1000 but n can reach ' + fmtBig(cons.N) + '. Use sys.setrecursionlimit or an iterative approach.', recs[0].line);
      for (const L of model.loops) {
        if (/\b(\w+)\s*\+=\s*(str\s*\(|['"]|\w+\s*\[)/.test(L.body) && /\b(res|ans|result|s|out|output|string|word|path|cur)\s*\+=/.test(L.body)) {
          W('info', 'String building with += in a loop', 'Strings are immutable; collect pieces in a list and use "".join() for O(n).', L.line);
          break;
        }
      }
    }
    for (const r of recs) {
      if (r.kind === 'exp') W('error', 'Exponential recursion', r.fn.name + '() makes ' + r.branching + ' recursive calls without memoization. Cache results (memo / @cache) to avoid recomputing subproblems.', r.line);
    }
    const nonConstDepth = Math.max(0, ...model.loops.map((L) => {
      let d = 0;
      for (let a = L; a; a = a.parent) if (!['const', 'amortized', 'edges'].includes(a.cls)) d++;
      return d;
    }));
    if (nonConstDepth >= 3) W('warn', 'Deeply nested loops', nonConstDepth + ' levels of loop nesting. Look for a hash map, sorting + two pointers or prefix sums to drop a level.', null);
    for (const cmt of comments) {
      if (/\b(TODO|FIXME|XXX|HACK)\b/.test(cmt.text)) {
        W('info', 'Unfinished TODO', cmt.text.trim().slice(0, 80), cmt.line);
        break;
      }
    }
    const order = { error: 0, warn: 1, info: 2 };
    warnings.sort((a, b) => order[a.level] - order[b.level] || (a.line || 0) - (b.line || 0));

    /* confidence -------------------------------------------------------- */
    let confidence = 'high';
    if (fam === 'other') confidence = 'low';
    else if (recs.length || model.loops.some((L) => ['amortized', 'traversal', 'edges'].includes(L.cls))) confidence = 'medium';
    if (recs.some((r) => r.kind === 'memo' || r.kind === 'exp')) confidence = 'medium';

    const timeC = capC(overall.c, 6);
    return {
      lang,
      family: fam,
      time: { c: timeC, label: fmt(timeC), items: timeItems, entry: overallFn ? overallFn.name : null },
      space,
      verdict: verdictFor(timeC, cons),
      constraints: cons,
      metrics: {
        lines: rawLines.length,
        codeLines,
        functions: model.fns.length,
        loops: model.loops.length,
        maxLoopDepth: maxDepth,
        cyclomatic: 1 + decisions,
        recursive: recs.length > 0,
      },
      structures,
      patterns,
      warnings,
      confidence,
      _model: opts.debug ? model : undefined,
    };
  }
  function fmtBig(n) {
    if (!isFinite(n)) return String(n);
    if (n >= 1e4) {
      const p = Math.floor(Math.log10(n));
      const m = n / Math.pow(10, p);
      const mm = +m.toFixed(1);
      if (mm >= 10) return '10' + sup(p + 1);
      return (mm === 1 ? '' : mm + '·') + '10' + sup(p);
    }
    return String(n);
  }

  return { analyze, parseConstraints, targetFor, verdictFor, fmt, fmtBig, opsLog10, stripCode, normLang, htmlToText, C };
});
