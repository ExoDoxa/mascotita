// Ventana "Personalizar": cada cambio pasa por el proceso principal, así Ctrl+Z lo deshace.
(async function () {
  const Art = window.PetArt;
  const api = window.pet;
  const init = await api.getSettings();
  let s = init.settings;
  let previewColor = null;

  const $ = (id) => document.getElementById(id);
  const name = $('name');
  const color = $('color');

  // título en la fuente pixel
  (function title() {
    const g = Art.textGrid('PERSONALIZAR', 'txt');
    const k = 3;
    const c = $('title');
    c.width = g.w * k;
    c.height = g.h * k;
    const off = document.createElement('canvas');
    off.width = g.w;
    off.height = g.h;
    const o = off.getContext('2d');
    const im = o.createImageData(g.w, g.h);
    im.data.set(Art.toRGBA(g, Object.assign({}, Art.BASE, { txt: '#2b2233' })));
    o.putImageData(im, 0, 0);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, c.width, c.height);
  })();

  // vista previa animada
  const pv = $('preview');
  const pctx = pv.getContext('2d');
  const off = document.createElement('canvas');
  off.width = Art.W;
  off.height = Art.H;
  const octx = off.getContext('2d');
  const img = octx.createImageData(Art.W, Art.H);
  function pal() {
    return Art.resolvePalette(s.species, s.palette[s.species], previewColor || s.customColor);
  }
  function drawPreview() {
    const t = performance.now();
    const p = pal();
    const blink = t % 3800 < 140;
    const g = Art.drawScene({ species: s.species, pal: p, t, mode: 'idle', modeT: t, focused: true, blink, paw: 'R', pawDown: false, key: null, bubble: s.name, scrollT: t, particles: [] });
    img.data.set(Art.toRGBA(g, p));
    octx.putImageData(img, 0, 0);
    pctx.clearRect(0, 0, pv.width, pv.height);
    pctx.imageSmoothingEnabled = false;
    pctx.drawImage(off, 0, 0, pv.width, pv.height);
    setTimeout(drawPreview, 1000 / 12);
  }

  function render() {
    if (document.activeElement !== name) name.value = s.name;
    document.querySelectorAll('[data-species]').forEach((b) => b.classList.toggle('on', b.dataset.species === s.species));
    document.querySelectorAll('[data-size]').forEach((b) => b.classList.toggle('on', Number(b.dataset.size) === s.size));
    const sw = $('swatches');
    sw.innerHTML = '';
    for (const [id, p] of Object.entries(Art.PALETTES[s.species])) {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = p.label;
      b.setAttribute('aria-label', p.label);
      b.style.background = `linear-gradient(135deg, ${p.body} 0 60%, ${p.acc} 60% 100%)`;
      b.classList.toggle('on', !s.customColor && s.palette[s.species] === id);
      b.addEventListener('click', () => api.patch({ customColor: null, palette: Object.assign({}, s.palette, { [s.species]: id }) }));
      sw.appendChild(b);
    }
    color.value = s.customColor || pal().body;
    $('clearColor').disabled = !s.customColor;
  }

  document.querySelectorAll('[data-species]').forEach((b) => b.addEventListener('click', () => api.set('species', b.dataset.species)));
  document.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => api.set('size', Number(b.dataset.size))));
  name.addEventListener('change', () => api.set('name', name.value));
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
  // mientras arrastra el selector solo cambia la vista previa; al soltar queda un solo cambio
  color.addEventListener('input', () => { previewColor = color.value; });
  color.addEventListener('change', () => { previewColor = null; api.set('customColor', color.value); });
  $('clearColor').addEventListener('click', () => api.set('customColor', null));

  // Ctrl+Z: dentro del campo de nombre deshace el texto; en el resto, rebobina el último cambio.
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && e.target !== name) {
      e.preventDefault();
      if (!e.repeat) api.undo();
    }
  });

  api.onSettings((next) => { s = next; render(); });
  render();
  drawPreview();
})();
