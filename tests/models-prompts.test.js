const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/models.js');
const P = require('../src/prompts.js');

test('gemini ranking puts the most powerful models first and drops non-text models', () => {
  const raw = [
    'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-3-pro-preview', 'gemini-2.0-flash',
    'gemini-2.5-flash-preview-05-20', 'text-embedding-004', 'gemini-2.5-flash-image', 'gemini-2.5-flash-preview-tts',
    'gemini-flash-latest', 'gemma-3-27b-it', 'gemini-2.0-flash-001',
  ].map((id) => ({ name: 'models/' + id, displayName: id, supportedGenerationMethods: ['generateContent'] }));
  raw.push({ name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] });
  const ids = M.rankGemini(raw).map((m) => m.id);
  assert.equal(ids[0], 'gemini-3-pro-preview');
  assert.deepEqual(ids.slice(1, 4), ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite']);
  for (const bad of ['text-embedding-004', 'gemini-2.5-flash-image', 'gemini-2.5-flash-preview-tts', 'gemma-3-27b-it', 'embedding-001', 'gemini-2.5-flash-preview-05-20', 'gemini-2.0-flash-001']) {
    assert.ok(!ids.includes(bad), bad + ' should be filtered');
  }
});

test('claude models are ordered most capable first', () => {
  assert.deepEqual(M.CLAUDE_MODELS.map((m) => m.id), ['opus', 'sonnet', 'haiku']);
  assert.equal(M.EFFORTS[0].id, 'max');
});

test('prompts forbid code and request JSON', () => {
  const { system, prompt } = P.optimal({ problem: { title: 'Two Sum', text: 'x' } });
  assert.match(system, /Never write code/);
  assert.match(prompt, /optimal_time/);
  const r = P.review({ problem: { title: 'T', text: 'x' }, code: 'a\nb', lang: 'cpp' });
  assert.match(r.prompt, /  1\| a\n  2\| b/);
});

test('parseJson handles fences and surrounding prose', () => {
  assert.deepEqual(P.parseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(P.parseJson('Here you go: {"a":{"b":2}} thanks'), { a: { b: 2 } });
  assert.throws(() => P.parseJson('no json'));
});
