/*
 * LeetLens — AI prompt templates. Built in the extension's background
 * (never in the page) from structured fields, so pages can't swap prompts.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LeetLensPrompts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const clip = (s, n) => {
    s = String(s || '');
    return s.length > n ? s.slice(0, n) + '\n…[truncated]' : s;
  };

  const SYSTEM = [
    'You are LeetLens, a precise algorithms coach embedded in LeetCode.',
    'Your job is complexity analysis and gentle guidance — NEVER solutions.',
    'Hard rules:',
    '- Never write code, pseudo-code, or a step-by-step algorithm that solves the problem.',
    '- Never name the exact data-structure sequence or give away the full approach outside the "technique" field.',
    '- Use standard Big-O notation with n, m, k, V, E, etc. and define the variables you use.',
    '- Be concise and concrete. Prefer short sentences.',
    '- Reply with ONE valid JSON object only, no markdown fences, no prose before or after.',
  ].join('\n');

  function problemBlock(p) {
    return [
      `Problem: ${p.id ? p.id + '. ' : ''}${p.title || ''} (${p.difficulty || 'unknown difficulty'})`,
      p.tags && p.tags.length ? `Topics: ${p.tags.join(', ')}` : '',
      '',
      'Statement:',
      clip(p.text, 7000),
    ]
      .filter((x) => x !== '')
      .join('\n');
  }

  function optimal(payload) {
    const p = payload.problem || {};
    const prompt = [
      problemBlock(p),
      '',
      'Task: determine the OPTIMAL (best achievable) time complexity and memory (auxiliary space) complexity for this problem, given its constraints.',
      'Explain WHY that bound is optimal (e.g. every element must be read, output size, comparison lower bound) without revealing how to achieve it.',
      'If there is a meaningful time/space trade-off, describe it in one sentence without code.',
      '',
      'Return JSON with exactly these keys:',
      '{',
      '  "optimal_time": "O(...)",',
      '  "optimal_space": "O(...)",',
      '  "variables": "what n, m, k... mean here",',
      '  "time_why": "1-2 sentences: why you cannot do better / why this is achievable — no algorithm steps",',
      '  "space_why": "1-2 sentences, same rules",',
      '  "tradeoff": "one sentence or empty string",',
      '  "max_allowed_by_constraints": "the slowest complexity the constraints would still accept, e.g. O(n^2)",',
      '  "technique": "2-5 word name of the key technique/pattern (shown hidden as a spoiler)",',
      '  "difficulty_note": "one short encouraging sentence about what to think about first (no spoilers)"',
      '}',
    ].join('\n');
    return { system: SYSTEM, prompt };
  }

  function review(payload) {
    const p = payload.problem || {};
    const prompt = [
      problemBlock(p),
      '',
      `Language: ${payload.langLabel || payload.lang}`,
      'Candidate code (line numbers prefixed):',
      clip(
        String(payload.code || '')
          .split('\n')
          .map((l, i) => String(i + 1).padStart(3, ' ') + '| ' + l)
          .join('\n'),
        12000
      ),
      '',
      payload.heuristic ? `A static analyzer estimated: time ${payload.heuristic.time}, space ${payload.heuristic.space}. Verify or correct it.` : '',
      '',
      'Task: analyse the time and memory complexity of THIS code (not of the ideal solution), compare with the optimal bounds for the problem, and point out risks.',
      'Give hints as questions or nudges, never as code or a full method. Do not rewrite the code.',
      '',
      'Return JSON with exactly these keys:',
      '{',
      '  "time": "O(...) of the candidate code",',
      '  "space": "O(...) auxiliary space of the candidate code",',
      '  "optimal_time": "O(...) best achievable",',
      '  "optimal_space": "O(...) best achievable",',
      '  "time_is_optimal": true/false,',
      '  "space_is_optimal": true/false,',
      '  "verdict": "one sentence summary",',
      '  "explanation": "2-4 sentences explaining where the cost comes from, referencing line numbers like L12",',
      '  "bottleneck_lines": [line numbers],',
      '  "nudges": ["up to 3 Socratic hints that lead toward the optimal bound without revealing it"],',
      '  "edge_cases": ["up to 4 edge cases this code may mishandle, each short"],',
      '  "risks": ["up to 3 correctness/performance risks (overflow, TLE, recursion depth...), short, no code"]',
      '}',
    ]
      .filter((x) => x !== '')
      .join('\n');
    return { system: SYSTEM, prompt };
  }

  /** Extract the first JSON object from model text. */
  function parseJson(text) {
    if (!text) throw new Error('Empty AI response');
    let t = String(text).trim();
    const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
    if (fence) t = fence[1].trim();
    const start = t.indexOf('{');
    const end = t.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('AI response was not JSON');
    return JSON.parse(t.slice(start, end + 1));
  }

  return { SYSTEM, optimal, review, parseJson, build: { optimal, review } };
});
