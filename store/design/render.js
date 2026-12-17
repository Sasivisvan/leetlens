#!/usr/bin/env node
// Renders store/design/graphics.html into the PNGs the Chrome Web Store needs,
// using headless Chrome with a throwaway profile. Serves the repo on a local port
// so the popup preview iframe can fetch its files.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { execFile } = require('child_process');

const root = path.join(__dirname, '..', '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const jobs = [
  ['1', 1280, 800, 'screenshot-1.png'], ['2', 1280, 800, 'screenshot-2.png'], ['3', 1280, 800, 'screenshot-3.png'],
  ['4', 1280, 800, 'screenshot-4.png'], ['5', 1280, 800, 'screenshot-5.png'],
  ['promo', 440, 280, 'promo-small.png'], ['marquee', 1400, 560, 'promo-marquee.png'],
];
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
server.listen(0, '127.0.0.1', () => {
  const port = server.address().port;
  (async () => {
    for (const [hash, w, h, file] of jobs) {
      const out = path.join(root, 'store', file);
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'll-render-'));
      fs.rmSync(out, { force: true });
      await new Promise((resolve) => {
        const child = execFile(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
          '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, `--window-size=${w},${h}`,
          '--virtual-time-budget=4000', `--screenshot=${out}`, `http://127.0.0.1:${port}/store/design/graphics.html#${hash}`], () => resolve());
        // Chrome sometimes lingers after writing the screenshot: stop it once the file exists.
        const t = setInterval(() => { if (fs.existsSync(out)) { setTimeout(() => child.kill(), 500); clearInterval(t); } }, 250);
        setTimeout(() => { clearInterval(t); child.kill(); }, 60000);
      });
      fs.rmSync(profile, { recursive: true, force: true });
      if (!fs.existsSync(out)) throw new Error('render failed: ' + file);
      // The store wants 24-bit images without alpha: convert to JPEG (macOS sips).
      const jpg = out.replace(/\.png$/, '.jpg');
      require('child_process').execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', out, '--out', jpg], { stdio: 'ignore' });
      fs.rmSync(out);
      console.log('✓ ' + path.relative(root, jpg));
    }
    server.close();
  })().catch((e) => { console.error(e); process.exit(1); });
});
