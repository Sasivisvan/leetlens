#!/usr/bin/env node
/*
 * LeetLens — Chrome native messaging host for Claude Code.
 *
 * Chrome starts this process on demand, sends one JSON message framed with
 * a 4-byte little-endian length, and expects one framed JSON reply.
 * The prompt is passed to the local `claude` CLI in print mode with every
 * tool disabled, so Claude can only read the prompt and answer with text.
 */
'use strict';
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const VERSION = '1.0.0';
const CLAUDE = process.env.LEETLENS_CLAUDE || 'claude';
const MODELS = /^(opus|sonnet|haiku|claude-[a-z0-9.\-]{3,60})$/;
const EFFORTS = new Set(['low', 'medium', 'high', 'xhigh', 'max']);
const MAX_PROMPT = 60000;
const TIMEOUT_MS = 230000;

// A neutral, empty working directory: no project CLAUDE.md or files are visible.
const WORKDIR = path.join(os.homedir(), '.leetlens', 'workdir');

function send(obj) {
  const data = Buffer.from(JSON.stringify(obj), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(data.length, 0);
  process.stdout.write(Buffer.concat([header, data]), () => process.exit(0));
}

function readOne() {
  return new Promise((resolve, reject) => {
    let buf = Buffer.alloc(0);
    process.stdin.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length >= 4) {
        const len = buf.readUInt32LE(0);
        if (len > 1024 * 1024) return reject(new Error('Message too large'));
        if (buf.length >= 4 + len) {
          try {
            resolve(JSON.parse(buf.slice(4, 4 + len).toString('utf8')));
          } catch (e) {
            reject(e);
          }
        }
      }
    });
    process.stdin.on('end', () => reject(new Error('No message received')));
  });
}

function claudeVersion() {
  return new Promise((resolve) => {
    execFile(CLAUDE, ['--version'], { timeout: 15000, cwd: WORKDIR }, (err, stdout) => resolve(err ? null : String(stdout).trim()));
  });
}

function runClaude({ prompt, system, model, effort }) {
  return new Promise((resolve, reject) => {
    if (typeof prompt !== 'string' || !prompt.trim()) return reject(new Error('Empty prompt'));
    if (prompt.length > MAX_PROMPT) return reject(new Error('Prompt too large'));
    model = MODELS.test(model || '') ? model : 'sonnet';
    effort = EFFORTS.has(effort) ? effort : 'high';
    const args = [
      '-p',
      '--model', model,
      '--effort', effort,
      '--output-format', 'json',
      '--tools', '',
      '--no-session-persistence',
      '--strict-mcp-config',
      '--max-turns', '1',
    ];
    if (system) args.push('--system-prompt', String(system).slice(0, 8000));
    const started = Date.now();
    const child = spawn(CLAUDE, args, { cwd: WORKDIR, env: { ...process.env, CLAUDE_CODE_ENTRYPOINT: 'leetlens' }, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Claude Code timed out'));
    }, TIMEOUT_MS);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(new Error(e.code === 'ENOENT' ? 'Claude Code CLI not found. Install it or re-run install.sh.' : e.message));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      let parsed = null;
      try {
        parsed = JSON.parse(out);
      } catch {
        /* not JSON */
      }
      if (parsed && parsed.type === 'result') {
        if (parsed.is_error) return reject(new Error(String(parsed.result || parsed.subtype || 'Claude Code error').slice(0, 400)));
        return resolve({ text: parsed.result, model, effort, durationMs: Date.now() - started, costUsd: parsed.total_cost_usd });
      }
      const msg = (err || out || 'exit code ' + code).trim().split('\n').slice(-3).join(' ');
      if (/login|authenticat|credential/i.test(msg)) return reject(new Error('Claude Code is not logged in. Run `claude` once in a terminal to sign in.'));
      reject(new Error('Claude Code failed: ' + msg.slice(0, 300)));
    });
    child.stdin.end(prompt);
  });
}

(async () => {
  try {
    fs.mkdirSync(WORKDIR, { recursive: true });
    const msg = await readOne();
    if (msg.type === 'ping') {
      const v = await claudeVersion();
      if (!v) return send({ ok: false, error: 'Claude Code CLI not found at ' + CLAUDE });
      return send({ ok: true, host: VERSION, claude: v });
    }
    if (msg.type === 'prompt') {
      const res = await runClaude(msg);
      return send({ ok: true, ...res });
    }
    send({ ok: false, error: 'Unknown message type' });
  } catch (e) {
    send({ ok: false, error: String((e && e.message) || e) });
  }
})();
