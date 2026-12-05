// Genera el ícono (.ico + .png) a partir del mismo arte pixel de la mascota.
// Sin dependencias: codifica PNG con zlib de Node y arma el .ico a mano.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const Art = require('../src/shared/art');

const OUT = path.join(__dirname, '..', 'src', 'assets');
fs.mkdirSync(OUT, { recursive: true });

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
// Escala vecino-más-cercano la grilla de 32 px al tamaño pedido.
function render(grid, pal, size) {
  const src = Art.toRGBA(grid, pal);
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = Math.floor((x * grid.w) / size);
      const sy = Math.floor((y * grid.h) / size);
      const i = (sy * grid.w + sx) * 4;
      out.set(src.subarray(i, i + 4), (y * size + x) * 4);
    }
  }
  return png(size, size, out);
}

const pal = Art.resolvePalette('cat', 'naranja');
const grid = Art.drawIcon('cat', pal);
const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map((s) => render(grid, pal, s));

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = 6 + 16 * sizes.length;
const dir = sizes.map((s, i) => {
  const e = Buffer.alloc(16);
  e[0] = s >= 256 ? 0 : s;
  e[1] = s >= 256 ? 0 : s;
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(images[i].length, 8);
  e.writeUInt32LE(offset, 12);
  offset += images[i].length;
  return e;
});
fs.writeFileSync(path.join(OUT, 'icon.ico'), Buffer.concat([header, ...dir, ...images]));
fs.writeFileSync(path.join(OUT, 'icon.png'), images[sizes.length - 1]);

// Vistas previas para revisar el arte sin abrir la app.
const PREVIEW = path.join(__dirname, '..', '.cache', 'preview');
fs.mkdirSync(PREVIEW, { recursive: true });
const scene = (species, paletteId, mode, extra) => {
  const p = Art.resolvePalette(species, paletteId);
  const g = Art.drawScene(Object.assign({ species, pal: p, t: 1000, mode, modeT: 300, focused: true, paw: 'L', particles: [] }, extra || {}));
  const s = 6;
  const src = Art.toRGBA(g, p);
  const W = g.w * s;
  const out = new Uint8ClampedArray(W * g.h * s * 4);
  for (let y = 0; y < g.h * s; y++) {
    for (let x = 0; x < W; x++) {
      const i = (Math.floor(y / s) * g.w + Math.floor(x / s)) * 4;
      const o = (y * W + x) * 4;
      if (src[i + 3]) out.set(src.subarray(i, i + 4), o);
      else out.set([255, 246, 236, 255], o);
    }
  }
  fs.writeFileSync(path.join(PREVIEW, `${species}-${paletteId}-${mode}.png`), png(W, g.h * s, out));
};
if (process.argv.includes('--preview')) {
  for (const [sp, pid] of [['cat', 'naranja'], ['cat', 'siames'], ['cat', 'negro'], ['cat', 'riso'], ['dog', 'caramelo'], ['dog', 'manchas'], ['dog', 'negro']]) {
    scene(sp, pid, 'idle', { bubble: 'HOLA ♥' });
  }
  for (const m of ['typing', 'petted', 'sleeping', 'dragged', 'rewind', 'dizzy', 'sneeze']) {
    scene('cat', 'naranja', m, { bubble: m === 'typing' ? 'TE QUIERO' : null, pawDown: true, key: { r: 1, c: 4 }, particles: m === 'petted' ? [{ kind: 'heart', x: 20, y: 18 }, { kind: 'heart', x: 46, y: 14 }] : m === 'sleeping' ? [{ kind: 'z', x: 46, y: 18 }] : [] });
    scene('dog', 'caramelo', m, { pawDown: true });
  }
}
console.log('íconos listos en', OUT);
