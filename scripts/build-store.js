#!/usr/bin/env node
// Builds dist/leetlens-<version>.zip for the Chrome Web Store.
// The store rejects the "key" field (it assigns its own ID), so it is stripped here.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
delete manifest.key;

const problems = [];
if (manifest.name.length > 75) problems.push(`name is ${manifest.name.length} chars (max 75)`);
if (manifest.description.length > 132) problems.push(`description is ${manifest.description.length} chars (max 132)`);
if (problems.length) { console.error('✗ ' + problems.join('\n✗ ')); process.exit(1); }

const stage = path.join(root, 'dist', 'stage');
fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
for (const dir of ['src', 'styles', 'popup', 'icons']) {
  fs.cpSync(path.join(root, dir), path.join(stage, dir), { recursive: true, filter: (p) => !p.endsWith('.DS_Store') });
}
fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const out = path.join(root, 'dist', `leetlens-${manifest.version}.zip`);
execFileSync('zip', ['-r', '-X', '-q', out, '.'], { cwd: stage });
fs.rmSync(stage, { recursive: true, force: true });
console.log(`✓ ${path.relative(root, out)} (${(fs.statSync(out).size / 1024).toFixed(1)} KB, no "key" field)`);
