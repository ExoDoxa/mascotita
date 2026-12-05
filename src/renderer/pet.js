// Ventana de la mascota: dibuja, anima y escucha SOLO lo que pasa dentro de ella.
(async function () {
  const Art = window.PetArt;
  const Font = window.PetFont;
  const api = window.pet;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const input = document.getElementById('typing');
  const off = document.createElement('canvas');
  off.width = Art.W;
  off.height = Art.H;
  const octx = off.getContext('2d');
  const img = octx.createImageData(Art.W, Art.H);

  const init = await api.getSettings();
  let settings = init.settings;
  const personal = init.personal || {};
  let pal = palFor(settings);
  const engine = window.PetEngine.createEngine();
  const st = engine.state;
  const now = () => performance.now();

  let typed = '';
  let lastTypeAt = -Infinity;
  let key = null;
  let keyAt = -Infinity;
  let particles = [];
  let lastGrid = null;
  let said = null;
  let blinkUntil = 0;
  let nextBlink = now() + 2500;
  let prevMode = st.mode;
  let lastSpawn = 0;
  let ignoring = null;
  let lastHover = 0;
  let down = null;

  function palFor(s) {
    return Art.resolvePalette(s.species, s.palette[s.species], s.customColor);
  }
  function petName() {
    return Font.clean(settings.name) || 'MICHI';
  }
  function say(text, ms) {
    said = { text, until: now() + ms, from: now() };
  }
  const norm = (s) => String(s).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]/g, '');

  // ---------- tamaño nítido ----------
  function fit() {
    const k = Math.max(1, Math.round(settings.size * (window.devicePixelRatio || 1)));
    canvas.width = Art.W * k;
    canvas.height = Art.H * k;
    ctx.imageSmoothingEnabled = false;
  }
  fit();
  window.addEventListener('resize', fit);

  // ---------- clics que atraviesan lo transparente ----------
  function setIgnore(v) {
    if (ignoring === v) return;
    ignoring = v;
    api.ignoreMouse(v);
  }
  setIgnore(true);
  function logical(e) {
    return { x: (e.clientX / canvas.clientWidth) * Art.W, y: (e.clientY / canvas.clientHeight) * Art.H };
  }
  function overPet(e) {
    const p = logical(e);
    return !!lastGrid && Art.hit(lastGrid, p.x, p.y);
  }

  // ---------- mouse dentro de la ventana ----------
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !overPet(e)) return;
    canvas.setPointerCapture(e.pointerId);
    down = { sx: e.screenX, sy: e.screenY, dragging: false, held: false };
    engine.event('down', now());
    down.timer = setTimeout(() => {
      if (down && !down.dragging) {
        down.held = true;
        engine.event('hold', now());
      }
    }, 400);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (down) {
      const dx = e.screenX - down.sx;
      const dy = e.screenY - down.sy;
      if (!down.dragging && !down.held && Math.hypot(dx, dy) > 4) {
        down.dragging = true;
        clearTimeout(down.timer);
        canvas.classList.add('dragging');
        api.dragStart();
        engine.event('dragStart', now());
      }
      if (down.dragging) api.dragMove(dx, dy);
      return;
    }
    const over = overPet(e);
    setIgnore(!over);
    canvas.classList.toggle('over-nothing', !over);
    if (over && now() - lastHover > 300) {
      lastHover = now();
      engine.event('hover', now());
    }
  });

  function release() {
    if (!down) return;
    clearTimeout(down.timer);
    if (down.dragging) {
      api.dragEnd();
      engine.event('dragEnd', now());
    } else if (down.held) {
      engine.event('up', now());
    } else {
      engine.event('click', now());
      if (st.mode === 'boop') say(petName() + ' ♥', 1600);
    }
    canvas.classList.remove('dragging');
    down = null;
    input.focus({ preventScroll: true });
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('mouseleave', () => { if (!down) setIgnore(true); });
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); api.menu(); });

  // ---------- teclado: solo con esta ventana enfocada ----------
  window.addEventListener('focus', () => {
    engine.event('focus', now());
    input.focus({ preventScroll: true });
    if (now() - lastTypeAt > 4000 && !(said && now() < said.until)) say('TE ESCUCHO ♥', 1600);
  });
  window.addEventListener('blur', () => engine.event('blur', now()));

  function addChar(ch) {
    const t = now();
    if (init.debug) console.log('[pet] tecla');
    engine.event('key', t);
    key = Art.keyFor(ch);
    keyAt = t;
    if (!Font.glyph(ch)) return;
    typed = Array.from(typed + ch).slice(-40).join('');
    lastTypeAt = t;
    checkSecrets();
  }

  function checkSecrets() {
    const buf = norm(typed);
    for (const w of personal.palabrasSecretas || []) {
      const nw = norm(w);
      if (nw && buf.endsWith(nw)) {
        engine.event('secret', now());
        burst('heart', 10);
        say('♥ ' + Font.clean(w) + ' ♥', 2600);
        typed = '';
        return;
      }
    }
  }

  input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      if (!e.repeat) api.undo();
      if (init.debug) console.log('[pet] ctrl+z');
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      typed = Array.from(typed).slice(0, -1).join('');
      lastTypeAt = now();
      engine.event('key', now());
    } else if (e.key === 'Enter') {
      e.preventDefault();
      engine.event('secret', now());
      burst('heart', 6);
      typed = '';
    } else if (e.key === 'Escape') {
      typed = '';
    }
  });
  // "input" ya trae la letra compuesta (á, ñ, ü) aunque el teclado use teclas muertas.
  input.addEventListener('input', () => {
    const v = input.value;
    input.value = '';
    for (const ch of Array.from(v)) if (ch !== '\n') addChar(ch);
  });

  // ---------- ajustes y Ctrl+Z ----------
  api.onSettings((s) => {
    const sizeChanged = s.size !== settings.size;
    settings = s;
    pal = palFor(s);
    if (sizeChanged) fit();
  });
  api.onRewind(() => engine.event('undo', now()));

  // ---------- partículas ----------
  function burst(kind, n) {
    for (let i = 0; i < n; i++) spawn(kind, Art.CX - 18 + Math.random() * 36, 22 + Math.random() * 14, i * 60);
  }
  function spawn(kind, x, y, delay) {
    particles.push({ kind, x, y, x0: x, born: now() + (delay || 0), ph: Math.random() * 6 });
  }
  function updateParticles(t) {
    if (st.mode !== prevMode) {
      if (st.mode === 'love') burst('heart', 5);
      if (st.mode === 'sneeze') spawn('spark', Art.CX + 8, 40, 200);
      prevMode = st.mode;
    }
    if (st.mode === 'petted' && t - lastSpawn > 330) { lastSpawn = t; spawn('heart', Art.CX - 12 + Math.random() * 24, 20); }
    if (st.mode === 'sleeping' && t - lastSpawn > 1400) { lastSpawn = t; spawn('z', Art.CX + 9, 22); }
    particles = particles.filter((q) => t - q.born < 1900);
    for (const q of particles) {
      const age = Math.max(0, t - q.born);
      q.y0 = q.y0 == null ? q.y : q.y0;
      q.x = q.x0 + Math.sin(age / 260 + q.ph) * (q.kind === 'z' ? 3 : 1.5) + (q.kind === 'z' ? age / 300 : 0);
      q.y = q.y0 - age / 110;
    }
  }

  function bubbleFor(t) {
    if (st.mode === 'rewind') return { text: '◀◀ REW', from: st.since };
    if (st.mode === 'dizzy') return { text: '@_@', from: st.since };
    if (st.mode === 'sneeze') return { text: '¡ACHÍS!', from: st.since };
    const typingFresh = typed && t - lastTypeAt < 4000;
    if (said && t < said.until && !(typingFresh && lastTypeAt > said.from)) return said;
    if (typingFresh) {
      const chars = Array.from(Font.clean(typed));
      return { text: chars.slice(-Art.BUBBLE_CHARS).join(''), from: t };
    }
    return null;
  }

  // ---------- dibujo ----------
  function draw() {
    const t = now();
    engine.tick(t, new Date().getHours());
    if (t > nextBlink) {
      blinkUntil = t + 140;
      nextBlink = t + 2500 + Math.random() * 4000;
    }
    updateParticles(t);
    const b = bubbleFor(t);
    lastGrid = Art.drawScene({
      species: settings.species, pal, t,
      mode: st.mode, modeT: t - st.since,
      focused: st.focused, blink: t < blinkUntil,
      paw: st.paw, pawDown: t - st.pawAt < 140,
      key: t - keyAt < 220 ? key : null,
      bubble: b ? b.text : null, scrollT: b ? t - b.from : 0,
      particles: particles.filter((q) => q.born <= t),
    });
    img.data.set(Art.toRGBA(lastGrid, pal));
    octx.putImageData(img, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    const fps = st.mode === 'sleeping' ? 6 : 15;
    setTimeout(draw, 1000 / fps);
  }

  // ---------- saludos ----------
  const today = new Date();
  const mmdd = String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  if (personal.aniversario && personal.aniversario === mmdd) {
    say(personal.mensajeAniversario || '¡FELIZ ANIVERSARIO! ♥', 14000);
    engine.event('secret', now());
  } else if (!settings.firstRunDone) {
    say('¡HOLA! SOY ' + petName() + '. HAZ CLIC EN MÍ Y ESCRÍBEME ♥', 16000);
    api.set('firstRunDone', true);
  } else {
    say('¡HOLA! ♥', 2500);
  }

  draw();
})();
