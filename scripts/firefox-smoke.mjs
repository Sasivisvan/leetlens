// Smoke-tests the Firefox build in a throwaway profile over WebDriver BiDi (no extra dependencies).
//   npm run build:firefox && node scripts/firefox-smoke.mjs            headless Firefox
//   FF=/Applications/Zen.app/Contents/MacOS/zen node scripts/firefox-smoke.mjs   any Firefox fork
//   HEADED=1 AI=1 node scripts/firefox-smoke.mjs                       visible window + real AI call
// Screenshots go to dist/firefox-smoke/.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FIREFOX = process.env.FF || '/Applications/Firefox.app/Contents/MacOS/firefox';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const EXT = process.argv[2] || path.join(ROOT, 'dist', 'firefox');
const OUT = process.argv[3] || path.join(ROOT, 'dist', 'firefox-smoke');
fs.mkdirSync(OUT, { recursive: true });
const HEADLESS = process.env.HEADED ? [] : ['-headless'];
const UUID = '6c3a1f2e-1e1e-4d4d-9a9a-111122223333';
const PORT = 9333 + Math.floor(Math.random() * 500);

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'll-ff-'));
fs.writeFileSync(path.join(profile, 'user.js'), [
  `user_pref("extensions.webextensions.uuids", ${JSON.stringify(JSON.stringify({ 'leetlens@sasivisvan': UUID }))});`,
  'user_pref("extensions.webextOptionalPermissionPrompts", false);',
  'user_pref("browser.shell.checkDefaultBrowser", false);',
  'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
  'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);',
  'user_pref("browser.aboutwelcome.enabled", false);',
].join('\n'));

const ff = spawn(FIREFOX, [...HEADLESS, '-no-remote', '-profile', profile, `--remote-debugging-port=${PORT}`, '-width', '1400', '-height', '900'], { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
let stderr = '';
ff.stderr.on('data', (d) => (stderr += d));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cleanup = () => { try { ff.kill(); } catch {} setTimeout(() => fs.rmSync(profile, { recursive: true, force: true }), 1500); };

let ws, nextId = 1;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject, method });
  ws.send(JSON.stringify({ id, method, params }));
});
const logs = [];

async function connect() {
  for (let i = 0; i < 60; i++) {
    if (/WebDriver BiDi listening/.test(stderr)) break;
    await sleep(500);
  }
  ws = new WebSocket(`ws://127.0.0.1:${PORT}/session`);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.type === 'error' ? p.reject(new Error(`${p.method}: ${m.error} ${m.message}`)) : p.resolve(m.result);
    } else if (m.method === 'log.entryAdded') {
      logs.push(`[${m.params.level}] ${m.params.text}`);
    }
  };
}
const evaluate = async (context, expression) => {
  const r = await send('script.evaluate', { expression, target: { context }, awaitPromise: true, resultOwnership: 'none' });
  if (r.type === 'exception') throw new Error('eval: ' + r.exceptionDetails.text);
  return r.result.value;
};
const shot = async (context, file) => {
  const { data } = await send('browsingContext.captureScreenshot', { context });
  fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
};
const waitFor = async (context, expr, ms = 20000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { if (await evaluate(context, `!!(${expr})`)) return true; } catch {}
    await sleep(400);
  }
  return false;
};

const report = {};
try {
  await connect();
  await send('session.new', { capabilities: {} });
  await send('session.subscribe', { events: ['log.entryAdded'] });
  const inst = await send('webExtension.install', { extensionData: { type: 'path', path: EXT } });
  report.installed = inst.extension;
  const { contexts } = await send('browsingContext.getTree', {});
  // The welcome tab opens on install; use a fresh tab for LeetCode.
  const { context: tab } = await send('browsingContext.create', { type: 'tab' });
  await send('browsingContext.setViewport', { context: tab, viewport: { width: 1400, height: 860 } });
  await send('browsingContext.navigate', { context: tab, url: 'https://leetcode.com/problems/two-sum/', wait: 'complete' });
  report.button = await waitFor(tab, `document.querySelector('.ll-toolbar-btn')`, 30000);
  report.monaco = await evaluate(tab, `!!window.monaco`);
  report.runtime = await evaluate(tab, `typeof window.__LeetLens`);
  report.quickSuggestions = await evaluate(tab, `(() => { const e = window.monaco?.editor.getEditors?.()[0]; return e ? JSON.stringify(e.getRawOptions().quickSuggestions) : 'no editor'; })()`);
  report.bridgeSettings = await evaluate(tab, `window.__LeetLens?.settings ? Object.keys(window.__LeetLens.settings).length : -1`);
  await evaluate(tab, `document.querySelector('.ll-toolbar-btn').click()`);
  await sleep(1500);
  await evaluate(tab, `window.monaco.editor.getModels()[0].setValue('class Solution {\\npublic:\\n    vector<int> twoSum(vector<int>& nums, int target) {\\n        for (int i = 0; i < nums.size(); i++)\\n            for (int j = i + 1; j < nums.size(); j++)\\n                if (nums[i] + nums[j] == target) return {i, j};\\n        return {};\\n    }\\n};')`);
  report.panel = await waitFor(tab, `/O\\(n\\^?²?2?\\)/.test(document.querySelector('.ll-panel').innerText) || /O\\(n²\\)/.test(document.querySelector('.ll-panel').innerText)`, 20000);
  report.quickSuggestionsLater = await evaluate(tab, `JSON.stringify(window.monaco.editor.getEditors()[0].getRawOptions().quickSuggestions)`);
  await sleep(1500);
  report.panelText = await evaluate(tab, `document.querySelector('.ll-panel')?.innerText.slice(0, 600)`);
  await shot(tab, 'ff-leetcode.png');

  // Popup page as a tab (the options page).
  // Use the welcome tab the add-on opened on install (BiDi may not navigate to moz-extension://).
  const tree = (await send('browsingContext.getTree', {})).contexts;
  const welcome = tree.find((c) => c.url.startsWith('moz-extension://'));
  report.welcomeTab = welcome ? welcome.url : 'none: ' + tree.map((c) => c.url).join(', ');
  const pop = welcome.context;
  await sleep(1000);
  report.consentVisibleBefore = await evaluate(pop, `!document.getElementById('consent').hidden`);
  await evaluate(pop, `document.getElementById('claudeTest').click()`);
  await waitFor(pop, `!/Checking|Not checked/.test(document.getElementById('claudeStatus').textContent)`, 30000);
  report.claudeStatus = await evaluate(pop, `document.getElementById('claudeStatus').textContent`);
  await shot(pop, 'ff-popup-before.png');

  // AI request without consent should be refused by the background.
  report.aiWithoutConsent = await evaluate(pop, `new Promise(r => chrome.runtime.sendMessage({__ll:'bg', op:'ai.request', payload:{task:'optimal', title:'Two Sum', slug:'two-sum', difficulty:'Easy', statement:'x', constraints:'1 <= n <= 10^4', lang:'cpp'}}, r)).then(x => JSON.stringify(x).slice(0, 300))`);

  // Grant consent with a real (BiDi) click so it counts as a user gesture.
  const [btn] = (await send('browsingContext.locateNodes', { context: pop, locator: { type: 'css', value: '#consentBtn' } })).nodes;
  await send('input.performActions', { context: pop, actions: [{ type: 'pointer', id: 'm', actions: [
    { type: 'pointerMove', origin: { type: 'element', element: { sharedId: btn.sharedId } }, x: 0, y: 0 },
    { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] });
  await sleep(1500);
  report.consentGranted = await evaluate(pop, `browser.permissions.contains({data_collection:['websiteContent']})`);
  report.consentVisibleAfter = await evaluate(pop, `!document.getElementById('consent').hidden`);
  await shot(pop, 'ff-popup-after.png');

  if (process.env.AI) {
    // Full pipeline through the panel: page → bridge → background → native host → Claude Code.
    await evaluate(tab, `[...document.querySelectorAll('.ll-panel button')].find(b => /optimal|Get/i.test(b.innerText))?.click()`);
    report.ai = await waitFor(tab, `/Optimal time/.test(document.querySelector('.ll-panel')?.innerText || '') && !/Thinking|Asking/.test(document.querySelector('.ll-panel').innerText)`, 120000);
    report.aiText = await evaluate(tab, `(document.querySelector('.ll-panel')?.innerText.match(/Optimal for this problem[\\s\\S]{0,400}/) || [''])[0]`);
    await shot(tab, 'ff-ai.png');
  }
} catch (e) {
  report.error = String(e.message || e);
} finally {
  report.logs = logs.filter((l) => /leetlens|LeetLens|error/i.test(l)).slice(0, 15);
  console.log(JSON.stringify(report, null, 2));
  try { await send('session.end', {}); } catch {}
  cleanup();
  setTimeout(() => process.exit(0), 2000);
}
