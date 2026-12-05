const test = require('node:test');
const assert = require('node:assert');
const { createEngine } = require('../src/shared/engine');

const mk = () => createEngine({ random: () => 0.5 });

test('se pone con sueño y luego duerme si nadie la toca', () => {
  const e = mk();
  e.tick(44000, 12);
  assert.strictEqual(e.state.mode, 'idle');
  e.tick(46000, 12);
  assert.strictEqual(e.state.mode, 'drowsy');
  e.tick(101000, 12);
  assert.strictEqual(e.state.mode, 'sleeping');
});

test('de noche se duerme antes', () => {
  const e = mk();
  e.tick(51000, 2);
  assert.strictEqual(e.state.mode, 'sleeping');
});

test('pasar el mouse la despierta del sueño liviano y la mueve dormida', () => {
  const e = mk();
  e.tick(46000, 12);
  e.event('hover', 46100);
  assert.strictEqual(e.state.mode, 'idle');
  e.tick(200000, 12);
  assert.strictEqual(e.state.mode, 'sleeping');
  e.event('hover', 200100);
  assert.strictEqual(e.state.mode, 'stir');
  e.tick(202000, 12);
  assert.strictEqual(e.state.mode, 'sleeping');
});

test('teclear alterna las patitas y vuelve a quieta', () => {
  const e = mk();
  e.event('key', 100);
  assert.strictEqual(e.state.mode, 'typing');
  const first = e.state.paw;
  e.event('key', 200);
  assert.notStrictEqual(e.state.paw, first);
  e.tick(2000, 12);
  assert.strictEqual(e.state.mode, 'idle');
});

test('Ctrl+Z: rebobina, se marea, estornuda y vuelve', () => {
  const e = mk();
  e.event('undo', 0);
  assert.strictEqual(e.state.mode, 'rewind');
  e.tick(950, 12);
  assert.strictEqual(e.state.mode, 'dizzy');
  e.tick(1800, 12);
  assert.strictEqual(e.state.mode, 'sneeze');
  e.tick(2800, 12);
  assert.strictEqual(e.state.mode, 'idle');
});

test('arrastrar gana a todo; rebobinar no interrumpe un arrastre', () => {
  const e = mk();
  e.event('undo', 0);
  e.event('dragStart', 100);
  assert.strictEqual(e.state.mode, 'dragged');
  e.event('undo', 200);
  assert.strictEqual(e.state.mode, 'dragged');
  e.event('dragEnd', 300);
  assert.strictEqual(e.state.mode, 'boop');
});

test('caricia: mantener el clic la acaricia y al soltar queda enamorada', () => {
  const e = mk();
  e.event('down', 0);
  e.event('hold', 400);
  assert.strictEqual(e.state.mode, 'petted');
  e.event('key', 500);
  assert.strictEqual(e.state.mode, 'petted');
  e.event('up', 900);
  assert.strictEqual(e.state.mode, 'love');
});

test('escribir estando dormida la despierta primero', () => {
  const e = mk();
  e.tick(200000, 12);
  e.event('key', 200001);
  assert.strictEqual(e.state.mode, 'waking');
});
