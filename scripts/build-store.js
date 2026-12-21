#!/usr/bin/env node
// Builds store packages from the same source tree:
//   dist/chrome/   + dist/leetlens-chrome-<version>.zip    Chrome Web Store, Edge Add-ons, Opera
//   dist/firefox/  + dist/leetlens-firefox-<version>.zip   addons.mozilla.org (Firefox, Zen, LibreWolf, Floorp...)
// Usage: node scripts/build-store.js [chrome|firefox]   (no argument = both)
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const base = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

const GECKO_ID = 'leetlens@sasivisvan';

const targets = {
  // The stores assign their own IDs and reject the "key" field.
  chrome(m) {
    delete m.key;
    return m;
  },
  firefox(m) {
    delete m.key;
    // Firefox has no MV3 service workers: it runs the background as an event page,
    // so the files importScripts() would load are listed here instead.
    m.background = { scripts: ['src/prompts.js', 'src/models.js', 'src/background.js'] };
    m.browser_specific_settings = {
      gecko: {
        id: GECKO_ID,
        // 140: built-in data consent (data_collection_permissions). MAIN-world content scripts need 128.
        strict_min_version: '140.0',
        data_collection_permissions: {
          // Nothing is sent anywhere by default. Only the optional AI features send the
          // problem text (and the user's code) to the provider the user picked, after consent.
          required: ['none'],
          optional: ['websiteContent'],
        },
      },
    };
    return m;
  },
};

function lint(m) {
  const problems = [];
  if (m.name.length > 75) problems.push(`name is ${m.name.length} chars (max 75)`);
  if (m.description.length > 132) problems.push(`description is ${m.description.length} chars (max 132)`);
  if ('key' in m) problems.push('"key" must not ship to a store');
  const files = [
    ...Object.values(m.icons),
    ...(m.background.scripts || [m.background.service_worker]),
    m.action.default_popup,
    ...m.content_scripts.flatMap((c) => [...(c.js || []), ...(c.css || [])]),
  ];
  for (const f of files) if (!fs.existsSync(path.join(root, f))) problems.push(`missing file: ${f}`);
  if (problems.length) {
    console.error('✗ ' + problems.join('\n✗ '));
    process.exit(1);
  }
}

function build(name) {
  const manifest = targets[name](structuredClone(base));
  lint(manifest);
  const outDir = path.join(root, 'dist', name);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  for (const dir of ['src', 'styles', 'popup', 'icons']) {
    fs.cpSync(path.join(root, dir), path.join(outDir, dir), { recursive: true, filter: (p) => !p.endsWith('.DS_Store') });
  }
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(outDir, 'LICENSE'));
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  const zip = path.join(root, 'dist', `leetlens-${name}-${manifest.version}.zip`);
  fs.rmSync(zip, { force: true });
  execFileSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: outDir });
  console.log(`✓ ${path.relative(root, zip)} (${(fs.statSync(zip).size / 1024).toFixed(1)} KB) · unpacked: dist/${name}/`);
}

const wanted = process.argv.slice(2);
for (const t of wanted) if (!targets[t]) (console.error(`Unknown target "${t}". Use: ${Object.keys(targets).join(', ')}`), process.exit(1));
fs.rmSync(path.join(root, 'dist', `leetlens-${base.version}.zip`), { force: true }); // old single-target name
for (const t of wanted.length ? wanted : Object.keys(targets)) build(t);
