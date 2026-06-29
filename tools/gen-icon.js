// Generate a 256x256 app icon (no external deps) — diagonal gradient + rounded "i" mark.
const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

const S = 256;
const buf = Buffer.alloc(S * (S * 4 + 1)); // each row: 1 filter byte + RGBA*S

function px(x, y, r, g, b, a) {
  const row = y * (S * 4 + 1);
  const i = row + 1 + x * 4;
  buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
}

const rr = 48; // corner radius
function inRounded(x, y) {
  const inX = x >= rr && x < S - rr, inY = y >= rr && y < S - rr;
  if (inX || inY) return true;
  const cx = x < rr ? rr : S - rr - 1, cy = y < rr ? rr : S - rr - 1;
  return (x - cx) ** 2 + (y - cy) ** 2 <= rr * rr;
}

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    if (!inRounded(x, y)) { px(x, y, 0, 0, 0, 0); continue; }
    const t = (x + y) / (2 * S);
    const r = Math.round(0x5b + (0x9b - 0x5b) * t);
    const g = Math.round(0x5b + (0x3b - 0x5b) * t);
    const b = Math.round(0xff + (0xff - 0xff) * t);
    px(x, y, r, g, b, 255);
  }
}
// white "i": dot + stem
function rect(x0, y0, w, h) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++)
    if (x >= 0 && x < S && y >= 0 && y < S) px(x, y, 255, 255, 255, 255);
}
rect(116, 70, 24, 24);   // dot
rect(116, 110, 24, 86);  // stem

const raw = zlib.deflateSync(buf, { level: 9 });

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const tb = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tb, data])) >>> 0, 0);
  return Buffer.concat([len, tb, data, crc]);
}
function crc32(b) {
  let c = ~0;
  for (let i = 0; i < b.length; i++) {
    c ^= b[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return ~c;
}
const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit, RGBA
const png = Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", raw), chunk("IEND", Buffer.alloc(0))]);

const out = path.join(__dirname, "..", "assets", "icon.png");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log("wrote", out, png.length, "bytes");
