const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const store = require('../src/main/store');
const { createUndo } = require('../src/main/undo');
const Art = require('../src/shared/art');

test('Ctrl+Z deshace en orden inverso y para cuando no queda nada', () => {
  const u = createUndo(3);
  u.push('species', { species: 'cat' }, { species: 'dog' });
  u.push('name', { name: 'Michi' }, { name: 'Luna' });
  assert.deepStrictEqual(u.pop().prev, { name: 'Michi' });
  assert.deepStrictEqual(u.pop().prev, { species: 'cat' });
  assert.strictEqual(u.pop(), null);
});

test('el historial tiene tope y no guarda cambios vacíos', () => {
  const u = createUndo(2);
  assert.strictEqual(u.push('a', 1, 1), false);
  u.push('a', 1, 2); u.push('a', 2, 3); u.push('a', 3, 4);
  assert.strictEqual(u.size, 2);
});

test('ajustes raros o corruptos vuelven a los de fábrica', () => {
  assert.deepStrictEqual(store.migrate(null), store.DEFAULTS);
  assert.deepStrictEqual(store.migrate({ schemaVersion: 99, name: 'X' }), store.DEFAULTS);
  const m = store.migrate({ species: 'pez', size: 7, name: '  Luna  ', customColor: 'rojo' });
  assert.strictEqual(m.species, 'cat');
  assert.strictEqual(m.size, 3);
  assert.strictEqual(m.name, 'Luna');
  assert.strictEqual(m.customColor, null);
});

test('sanitize rechaza valores inválidos', () => {
  assert.strictEqual(store.sanitize('species', 'dog'), 'dog');
  assert.strictEqual(store.sanitize('species', 'pez'), undefined);
  assert.strictEqual(store.sanitize('name', '   '), undefined);
  assert.strictEqual(store.sanitize('customColor', '#FF00AA'), '#ff00aa');
  assert.strictEqual(store.sanitize('customColor', null), null);
  assert.strictEqual(store.sanitize('size', 5), undefined);
});

test('guarda y carga desde disco', () => {
  const dir = fs.mkdtempSync(path.join(__dirname, '..', '.cache', 'tmp-test-'));
  const f = path.join(dir, 'ajustes.json');
  store.save(f, Object.assign({}, store.DEFAULTS, { name: 'Luna', species: 'dog' }));
  const l = store.load(f);
  assert.strictEqual(l.name, 'Luna');
  assert.strictEqual(l.species, 'dog');
  fs.writeFileSync(f, '{roto');
  assert.deepStrictEqual(store.load(f), store.DEFAULTS);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('el arte dibuja gatito y perrito en todos los estados sin romperse', () => {
  for (const sp of ['cat', 'dog']) {
    for (const pid of Object.keys(Art.PALETTES[sp])) {
      const pal = Art.resolvePalette(sp, pid);
      for (const mode of ['idle', 'typing', 'petted', 'love', 'boop', 'dragged', 'drowsy', 'sleeping', 'stir', 'waking', 'rewind', 'dizzy', 'sneeze']) {
        const g = Art.drawScene({ species: sp, pal, t: 1234, mode, modeT: 300, focused: true, paw: 'L', pawDown: true, key: Art.keyFor('ñ'), bubble: 'HOLA ÁÉÍÓÚ ÑANDÚ ♥ MUY LARGO', scrollT: 900, particles: [{ kind: 'heart', x: 10, y: 10 }] });
        const rgba = Art.toRGBA(g, pal);
        assert.ok(rgba.some((v, i) => i % 4 === 3 && v > 0), `${sp}/${pid}/${mode} vacío`);
        assert.ok(Art.hit(g, Art.CX, 40), `${sp}/${mode}: la cara no es clicable`);
        assert.ok(!Art.hit(g, 1, 40), 'los bordes vacíos deben dejar pasar clics');
      }
    }
  }
});

test('el gatito y el perrito se ven distintos', () => {
  const a = Art.drawScene({ species: 'cat', pal: Art.resolvePalette('cat', 'naranja'), t: 0, mode: 'idle' });
  const b = Art.drawScene({ species: 'dog', pal: Art.resolvePalette('dog', 'caramelo'), t: 0, mode: 'idle' });
  assert.notDeepStrictEqual(a.c, b.c);
});

test('color propio genera sombra y luz', () => {
  const p = Art.resolvePalette('cat', 'naranja', '#3d5afe');
  assert.strictEqual(p.body, '#3d5afe');
  assert.notStrictEqual(p.shade, p.body);
  assert.notStrictEqual(p.light, p.body);
});
