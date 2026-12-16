// Generates icons/icon{16,32,48,128}.png with no dependencies (SDF rasterizer + zlib).
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function png(size, rgba) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// shapes in a 0..1 unit square
const sdRoundRect = (x, y, cx, cy, hw, hh, r) => {
  const qx = Math.abs(x - cx) - hw + r, qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const sdSeg = (x, y, ax, ay, bx, by) => {
  const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - dx * t, py - dy * t);
};
const BG = [38, 38, 38], ORANGE = [255, 161, 22], WHITE = [245, 245, 245];
function shade(x, y) {
  // returns [r,g,b,a]
  const bg = sdRoundRect(x, y, 0.5, 0.5, 0.5, 0.5, 0.22);
  if (bg > 0) return null;
  let col = BG;
  // lens ring
  const cx = 0.44, cy = 0.44, R = 0.25, W = 0.065;
  const ring = Math.abs(Math.hypot(x - cx, y - cy) - R) - W / 2;
  const handle = sdSeg(x, y, 0.625, 0.625, 0.8, 0.8) - 0.055;
  // chart line inside lens
  const pts = [[0.3, 0.53], [0.4, 0.43], [0.47, 0.49], [0.58, 0.35]];
  let line = 1;
  for (let i = 0; i < pts.length - 1; i++) line = Math.min(line, sdSeg(x, y, ...pts[i], ...pts[i + 1]) - 0.028);
  if (line < 0 && Math.hypot(x - cx, y - cy) < R) col = WHITE;
  if (ring < 0 || handle < 0) col = ORANGE;
  return col;
}
function render(size) {
  const buf = Buffer.alloc(size * size * 4);
  const S = 4;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const c = shade((px + (sx + 0.5) / S) / size, (py + (sy + 0.5) / S) / size);
      if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
    }
    const i = (py * size + px) * 4;
    if (a) { buf[i] = r / a; buf[i + 1] = g / a; buf[i + 2] = b / a; buf[i + 3] = (a / (S * S)) * 255; }
  }
  return buf;
}
const out = path.join(__dirname, '..', 'icons');
fs.mkdirSync(out, { recursive: true });
for (const s of [16, 32, 48, 128]) fs.writeFileSync(path.join(out, `icon${s}.png`), png(s, render(s)));
console.log('icons written');
