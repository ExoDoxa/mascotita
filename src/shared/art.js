// Arte pixel de la mascota, dibujado en código sobre una grilla.
// Cada celda guarda el nombre de un "slot" de color (body, shade, ol...) y la paleta
// decide el color real; cambiar de color es cambiar la paleta, no redibujar.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./font.js'));
  else root.PetArt = factory(root.PetFont);
})(typeof self !== 'undefined' ? self : this, function (Font) {
  const W = 72;
  const H = 72;
  const CX = 36;

  // ---------- grilla ----------
  class Grid {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.c = new Array(w * h).fill(null);
    }
    get(x, y) {
      x = Math.round(x); y = Math.round(y);
      return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y * this.w + x] : null;
    }
    set(x, y, v) {
      x = Math.round(x); y = Math.round(y);
      if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = v;
    }
    rect(x, y, w, h, v) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, v);
    }
    pts(list, v) {
      for (const [x, y] of list) this.set(x, y, v);
    }
    // Rellena una figura, opcionalmente solo encima de ciertos slots.
    fill(inside, x0, y0, x1, y1, v, only) {
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
          if (!inside(x, y)) continue;
          if (only && !only.includes(this.get(x, y))) continue;
          this.set(x, y, v);
        }
      }
    }
    ellipse(cx, cy, rx, ry, v, only) {
      this.fill(inEllipse(cx, cy, rx, ry), cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, v, only);
    }
    tri(a, b, c, v, only) {
      const xs = [a[0], b[0], c[0]];
      const ys = [a[1], b[1], c[1]];
      this.fill(inTri(a, b, c), Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), v, only);
    }
    // Trazo grueso a lo largo de una curva (lista de puntos).
    thick(points, r0, r1, slotAt) {
      for (let i = 0; i < points.length; i++) {
        const k = i / (points.length - 1);
        const r = r0 + (r1 - r0) * k;
        this.ellipse(points[i][0], points[i][1], r, r, slotAt(k));
      }
    }
    // Contorno de 1 px alrededor de todo lo dibujado.
    outline(v) {
      const src = this.c.slice();
      const w = this.w;
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < w; x++) {
          if (src[y * w + x] !== null) continue;
          const n = (x > 0 && src[y * w + x - 1] !== null) || (x < w - 1 && src[y * w + x + 1] !== null) ||
            (y > 0 && src[(y - 1) * w + x] !== null) || (y < this.h - 1 && src[(y + 1) * w + x] !== null);
          if (n) this.c[y * w + x] = v;
        }
      }
      return this;
    }
    paste(o) {
      for (let i = 0; i < o.c.length; i++) if (o.c[i] !== null) this.c[i] = o.c[i];
      return this;
    }
  }

  function inEllipse(cx, cy, rx, ry) {
    const a = rx + 0.4;
    const b = ry + 0.4;
    return (x, y) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
  }
  function inTri(a, b, c) {
    const e = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    return (x, y) => {
      const d1 = e(a, b, x, y);
      const d2 = e(b, c, x, y);
      const d3 = e(c, a, x, y);
      const neg = d1 < -0.01 || d2 < -0.01 || d3 < -0.01;
      const pos = d1 > 0.01 || d2 > 0.01 || d3 > 0.01;
      return !(neg && pos);
    };
  }
  function bezier(p0, p1, p2, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    }
    return out;
  }

  // ---------- colores ----------
  const BASE = {
    ol: '#2b2233', eye: '#2b2233', w: '#ffffff', mouth: '#7a2f4a', tongue: '#ff7aa2', blush: '#ff9ebb',
    kb: '#d4cdf0', kbd: '#a39acb', key: '#fffaf2', hi: '#ffd84d', led: '#7dff9a', ledoff: '#8a83b5',
    bub: '#fffaf2', txt: '#2b2233', heart: '#ff4d79', zz: '#8fa8ff', r1: '#ff2e88', r2: '#2e5bff',
    shadow: '#2b223338', sweat: '#9fd8ff', inner: '#ff9ebb', nose: '#ff7aa2',
  };

  const PALETTES = {
    cat: {
      naranja: { label: 'Naranja', body: '#f4a95c', shade: '#dc8636', light: '#fde6c8', acc: '#c4682a', stripes: true },
      gris: { label: 'Gris', body: '#aab1c0', shade: '#878fa1', light: '#eceef3', acc: '#6d7487', stripes: true },
      negro: { label: 'Negrito', body: '#3d3a4a', shade: '#2f2c3a', light: '#5d596d', acc: '#2f2c3a', inner: '#c97a9a', nose: '#c97a9a', eye: '#f5d33f', ol: '#1c1724' },
      siames: { label: 'Siamés', body: '#f4e8d4', shade: '#dcc9a8', light: '#fff8ee', acc: '#6e4b3a', inner: '#c98e8e', nose: '#8a5a4a', eye: '#3f8cf0', points: true, mask: true },
      blanco: { label: 'Blanquito', body: '#fbf8f3', shade: '#e2dcd2', light: '#ffffff', acc: '#e2dcd2', inner: '#ffb3c8', nose: '#ff8fb1' },
      riso: { label: 'Riso', body: '#ff6fae', shade: '#e2458f', light: '#ffd3e8', acc: '#3d5afe', inner: '#3d5afe', nose: '#3d5afe', stripes: true },
    },
    dog: {
      caramelo: { label: 'Caramelo', body: '#e0aa66', shade: '#c08443', light: '#f8e6c8', acc: '#8a5a2b', ear: '#8a5a2b', nose: '#2b2233' },
      cafe: { label: 'Chocolate', body: '#946644', shade: '#744d30', light: '#e3c39c', acc: '#4e3020', ear: '#4e3020', nose: '#2b2233' },
      manchas: { label: 'Manchitas', body: '#f7f3ec', shade: '#ddd5c7', light: '#ffffff', acc: '#5b4636', ear: '#5b4636', nose: '#2b2233', spots: true },
      negro: { label: 'Negrito', body: '#3a3536', shade: '#2b2728', light: '#c9a27a', acc: '#c9a27a', ear: '#2b2728', nose: '#15111a', ol: '#15111a', eye: '#15111a' },
      gris: { label: 'Gris', body: '#b9bec9', shade: '#959bab', light: '#eef0f4', acc: '#6b7180', ear: '#6b7180', nose: '#2b2233' },
      riso: { label: 'Riso', body: '#ff6fae', shade: '#e2458f', light: '#ffd3e8', acc: '#3d5afe', ear: '#3d5afe', nose: '#2b2233' },
    },
  };

  function hexToRgb(h) {
    const s = h.replace('#', '');
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255];
  }
  function mix(a, b, k) {
    const x = hexToRgb(a);
    const y = hexToRgb(b);
    const c = [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * k));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function isHex(c) {
    return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
  }

  // Paleta final: base + preset + color propio opcional.
  function resolvePalette(species, paletteId, customColor) {
    const set = PALETTES[species] || PALETTES.cat;
    const preset = set[paletteId] || Object.values(set)[0];
    const pal = Object.assign({}, BASE, preset);
    if (isHex(customColor)) {
      pal.body = customColor;
      pal.shade = mix(customColor, '#2b2233', 0.2);
      pal.light = mix(customColor, '#ffffff', 0.6);
      pal.acc = mix(customColor, '#2b2233', 0.42);
      pal.ear = pal.acc;
      pal.eye = BASE.eye;
      pal.ol = BASE.ol;
      pal.mask = false;
      pal.points = false;
    }
    pal.species = species in PALETTES ? species : 'cat';
    return pal;
  }

  // ---------- cara ----------
  function drawEye(g, x, y, kind, side) {
    const e = 'eye';
    switch (kind) {
      case 'wide': g.rect(x - 1, y - 2, 3, 4, e); g.set(x - 1, y - 2, 'w'); break;
      case 'closed': g.rect(x - 1, y + 1, 4, 1, e); break;
      case 'sleep': g.pts([[x - 1, y], [x, y + 1], [x + 1, y + 1], [x + 2, y]], e); break;
      case 'happy': g.pts([[x - 1, y + 1], [x, y], [x + 1, y], [x + 2, y + 1]], e); break;
      case 'half': g.rect(x - 1, y, 4, 1, e); g.rect(x, y + 1, 2, 1, e); break;
      case 'x': g.pts([[x - 1, y - 1], [x + 1, y - 1], [x, y], [x - 1, y + 1], [x + 1, y + 1]], e); break;
      case 'squeeze':
        if (side < 0) g.pts([[x - 1, y - 1], [x, y], [x + 1, y], [x - 1, y + 1]], e);
        else g.pts([[x + 2, y - 1], [x + 1, y], [x, y], [x + 2, y + 1]], e);
        break;
      default: g.rect(x, y - 1, 2, 3, e); g.set(x, y - 1, 'w');
    }
  }

  function headSilhouette(L, sp, hx, hy, pal, f) {
    L.ellipse(hx, hy, 14, 11, 'body');
    if (sp === 'cat') {
      const perk = f.perk || 0;
      const ear = pal.points ? 'acc' : 'body';
      L.tri([hx - 13, hy - 4], [hx - 10 - (f.twitch || 0), hy - 15 - perk], [hx - 3, hy - 9], ear);
      L.tri([hx + 13, hy - 4], [hx + 10, hy - 15 - perk], [hx + 3, hy - 9], ear);
    }
  }

  function headDetails(L, sp, hx, hy, pal, f) {
    const inHead = inEllipse(hx, hy, 14, 11);
    // sombra abajo a la derecha (luz desde arriba a la izquierda)
    L.fill((x, y) => inHead(x, y) && !inHead(x + 1, y + 2), hx - 15, hy - 12, hx + 15, hy + 12, 'shade', ['body']);
    if (sp === 'cat') {
      const perk = f.perk || 0;
      L.tri([hx - 11, hy - 6], [hx - 10 - (f.twitch || 0), hy - 12 - perk], [hx - 6, hy - 9], 'inner');
      L.tri([hx + 11, hy - 6], [hx + 10, hy - 12 - perk], [hx + 6, hy - 9], 'inner');
      if (pal.stripes) {
        L.rect(hx - 1, hy - 10, 2, 3, 'acc');
        L.rect(hx - 5, hy - 9, 1, 2, 'acc');
        L.rect(hx + 4, hy - 9, 1, 2, 'acc');
        L.rect(hx - 13, hy, 2, 1, 'acc');
        L.rect(hx + 12, hy, 2, 1, 'acc');
      }
      if (pal.mask) L.ellipse(hx, hy + 4, 6, 4, 'acc', ['body', 'shade']);
    } else {
      if (pal.spots) L.ellipse(hx + 6, hy, 4, 3.5, 'acc', ['body', 'shade']);
      L.ellipse(hx, hy + 5, 6, 3.4, 'light', ['body', 'shade', 'acc']);
    }
    const eyes = f.eyes || 'open';
    const dx = sp === 'dog' ? 7 : 6;
    drawEye(L, hx - dx, hy, eyes, -1);
    drawEye(L, hx + dx - 1, hy, eyes, 1);
    // cachetes
    const bl = f.love ? 2 : 1;
    L.rect(hx - 11, hy + 3, 3, bl, 'blush');
    L.rect(hx + 9, hy + 3, 3, bl, 'blush');
    const mouth = f.mouth || 'smile';
    if (sp === 'cat') {
      L.rect(hx - 1, hy + 3, 2, 1, 'nose');
      if (mouth === 'open' || mouth === 'tongue') {
        L.rect(hx - 1, hy + 4, 2, 2, 'mouth');
        L.rect(hx - 1, hy + 5, 2, 1, 'tongue');
      } else {
        L.pts([[hx - 3, hy + 4], [hx - 2, hy + 5], [hx - 1, hy + 4], [hx, hy + 4], [hx + 1, hy + 5], [hx + 2, hy + 4]], 'ol');
      }
    } else {
      L.rect(hx - 2, hy + 2, 4, 2, 'nose');
      L.set(hx - 1, hy + 2, 'w');
      L.pts([[hx - 1, hy + 4], [hx, hy + 4], [hx - 3, hy + 5], [hx - 2, hy + 6], [hx + 1, hy + 6], [hx + 2, hy + 5]], 'ol');
      L.pts([[hx - 1, hy + 5], [hx, hy + 5]], 'ol');
      if (mouth === 'open') L.rect(hx - 1, hy + 6, 2, 2, 'mouth');
      if (mouth === 'tongue') L.rect(hx - 1, hy + 6, 2, 3, 'tongue');
    }
  }

  function dogEars(hx, hy, f, w, h) {
    const E = new Grid(w, h);
    const perk = f.perk || 0;
    const fl = f.flap || 0;
    E.ellipse(hx - 13, hy - 2 - perk * 2 + fl, 3.6, 7, 'ear');
    E.ellipse(hx - 10, hy - 9 - perk, 3.4, 2.5, 'ear');
    E.ellipse(hx + 13, hy - 2 - perk * 2 - fl, 3.6, 7, 'ear');
    E.ellipse(hx + 10, hy - 9 - perk, 3.4, 2.5, 'ear');
    return E.outline('ol');
  }

  function whiskers(g, hx, hy) {
    const p = [[hx - 16, hy + 3], [hx - 17, hy + 2], [hx - 16, hy + 5], [hx - 17, hy + 6],
      [hx + 16, hy + 3], [hx + 17, hy + 2], [hx + 16, hy + 5], [hx + 17, hy + 6]];
    for (const [x, y] of p) if (g.get(x, y) === null) g.set(x, y, 'ol');
  }

  // ---------- texto ----------
  function drawGlyph(g, ch, x, y, clip0, clip1, slot) {
    const gl = Font.glyph(ch);
    if (!gl) return;
    const put = (px, py) => { if (px >= clip0 && px < clip1) g.set(px, py, slot); };
    gl.rows.forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === '1') put(x + c, y + r); });
    if (gl.mark) gl.mark.forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === '1') put(x + c, y - 2 + r); });
  }

  const BUBBLE_CHARS = 11;
  function drawBubble(g, text, scrollT) {
    const chars = Array.from(Font.clean(text));
    if (!chars.length) return;
    const n = Math.min(chars.length, BUBBLE_CHARS);
    const innerW = n * 6 - 1;
    const bw = innerW + 4;
    const bh = 13;
    const x0 = CX - Math.floor(bw / 2);
    g.rect(x0, 0, bw, bh, 'ol');
    g.rect(x0 + 1, 1, bw - 2, bh - 2, 'bub');
    g.rect(CX - 1, 12, 3, 1, 'bub');
    g.pts([[CX - 2, 13], [CX + 2, 13], [CX - 1, 14], [CX + 1, 14], [CX, 15]], 'ol');
    g.rect(CX - 1, 13, 3, 1, 'bub');
    g.set(CX, 14, 'bub');
    const tx = x0 + 2;
    const ty = 3;
    const c0 = tx;
    const c1 = tx + innerW;
    if (chars.length <= BUBBLE_CHARS) {
      chars.forEach((ch, i) => drawGlyph(g, ch, tx + i * 6, ty, c0, c1, 'txt'));
    } else {
      const total = chars.length * 6 + 18;
      const off = Math.floor((scrollT || 0) / 80) % total;
      for (const base of [0, total]) {
        chars.forEach((ch, i) => {
          const x = tx + innerW - off + base + i * 6 - innerW + 12;
          if (x > c1 || x + 5 < c0) return;
          drawGlyph(g, ch, x, ty, c0, c1, 'txt');
        });
      }
    }
  }

  // ---------- teclado ----------
  const KEY_ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM,.-'];
  // Posición de una letra en el tecladito de 3 filas x 13 teclas.
  function keyFor(ch) {
    if (ch === ' ') return 'space';
    const up = String(ch).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const u = up === 'N' && /ñ/i.test(ch) ? 'Ñ' : up;
    for (let r = 0; r < KEY_ROWS.length; r++) {
      const i = KEY_ROWS[r].indexOf(u);
      if (i >= 0) return { r: Math.max(0, r - 1), c: i + 1 + (r === 0 ? 1 : 0) };
    }
    return { r: 1, c: 6 };
  }

  function drawKeyboard(focused, key) {
    const K = new Grid(W, H);
    K.rect(14, 57, 45, 9, 'kb');
    K.rect(14, 65, 45, 1, 'kbd');
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 13; c++) {
        const x = 16 + c * 3 + (r === 1 ? 1 : 0);
        if (x + 1 > 57) continue;
        const lit = key && key !== 'space' && key.r === r && key.c === c;
        K.rect(x, 59 + r * 2 - 1, 2, 1, lit ? 'hi' : 'key');
      }
    }
    K.rect(24, 64, 24, 1, key === 'space' ? 'hi' : 'key');
    K.rect(54, 57, 3, 1, focused ? 'led' : 'ledoff');
    return K.outline('ol');
  }

  // ---------- partículas ----------
  const SPRITES = {
    heart: { rows: ['01010', '11111', '01110', '00100'], slot: 'heart' },
    z: { rows: ['111', '001', '010', '100', '111'], slot: 'zz' },
    spark: { rows: ['010', '111', '010'], slot: 'hi' },
    sweat: { rows: ['01', '11'], slot: 'sweat' },
  };
  function drawSprite(g, kind, x, y) {
    const s = SPRITES[kind];
    if (!s) return;
    s.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '1') g.set(x + c, y + r, s.slot); });
  }

  // ---------- caras por estado ----------
  function faceFor(p) {
    const m = p.mode;
    const t = p.modeT || 0;
    const happy = ['petted', 'love', 'boop'].includes(m);
    const f = { eyes: 'open', mouth: 'smile', perk: p.focused ? 1 : 0, twitch: 0, flap: 0, love: happy };
    switch (m) {
      case 'sleeping': f.eyes = 'sleep'; f.perk = -1; break;
      case 'stir': f.eyes = t % 1200 < 500 ? 'half' : 'sleep'; f.twitch = t % 400 < 200 ? 1 : 0; f.perk = -1; break;
      case 'drowsy': f.eyes = p.blink ? 'closed' : 'half'; break;
      case 'petted': case 'love': f.eyes = 'happy'; f.mouth = p.species === 'dog' ? 'tongue' : 'smile'; f.perk = -1; break;
      case 'boop': f.eyes = t < 250 ? 'closed' : 'happy'; f.mouth = p.species === 'dog' ? 'tongue' : 'open'; break;
      case 'dragged': f.eyes = 'wide'; f.mouth = 'open'; f.perk = 2; break;
      case 'rewind': f.eyes = 'wide'; f.mouth = 'open'; f.perk = 2; break;
      case 'dizzy': f.eyes = 'x'; f.mouth = 'open'; break;
      case 'sneeze': f.eyes = t < 500 ? 'squeeze' : 'happy'; f.mouth = t > 250 && t < 650 ? 'open' : 'smile'; break;
      case 'waking': f.eyes = t < 400 ? 'half' : 'open'; f.mouth = t < 650 ? 'open' : 'smile'; break;
      default: f.eyes = p.blink ? 'closed' : 'open';
    }
    if (p.species === 'dog' && (happy || m === 'typing')) f.flap = Math.sin((p.t || 0) / 90) > 0 ? 1 : -1;
    return f;
  }

  // ---------- escena completa ----------
  // p: { species, pal, t, mode, modeT, focused, blink, paw, pawDown, key, bubble, scrollT, particles }
  function drawScene(p) {
    const sp = p.species === 'dog' ? 'dog' : 'cat';
    const pal = p.pal;
    const g = new Grid(W, H);
    const m = p.mode;
    const t = p.t || 0;
    const sleeping = m === 'sleeping' || m === 'stir';
    const dragged = m === 'dragged';
    const bob = sleeping ? (Math.sin(t / 1100) > 0 ? 1 : 0) : (Math.sin(t / 650) > 0.2 ? 1 : 0);
    const lift = dragged ? -5 : 0;
    let hx = CX;
    let hy = 31 + bob + lift + (sleeping ? 2 : 0);
    if (m === 'petted') { hx += Math.sin(t / 260) > 0 ? 1 : 0; hy += 1; }
    if (m === 'sneeze') { const k = p.modeT || 0; if (k < 250) hy -= 1; else if (k < 500) hy += 2; }
    if (m === 'waking' && (p.modeT || 0) < 500) hy -= 1;
    if (m === 'boop' && (p.modeT || 0) < 200) hy += 1;
    const f = faceFor(Object.assign({}, p, { species: sp }));
    const happy = ['petted', 'love', 'boop', 'typing'].includes(m);

    if (!dragged) g.ellipse(CX, 67, 22, 1.4, 'shadow');

    // cola (detrás)
    const T = new Grid(W, H);
    const by = bob + lift;
    if (sp === 'cat') {
      const sway = Math.round(Math.sin(t / (happy ? 260 : 800)) * 2);
      const pts = sleeping
        ? bezier([CX + 9, 56 + by], [CX + 21, 58 + by], [CX + 19, 47 + by], 12)
        : bezier([CX + 9, 56 + by], [CX + 23, 57 + by], [CX + 20 + sway, 41 + by], 14);
      T.thick(pts, 2, 1.5, (k) => (pal.points ? 'acc' : pal.stripes && k > 0.72 ? 'acc' : 'body'));
    } else {
      const wag = Math.round(Math.sin(t / (happy ? 70 : 320)) * (sleeping ? 0 : 3));
      const pts = bezier([CX + 9, 53 + by], [CX + 17, 51 + by], [CX + 15 + wag, 42 + by], 8);
      T.thick(pts, 2.2, 1.6, (k) => (k > 0.75 ? 'light' : 'body'));
    }
    g.paste(T.outline('ol'));

    // cuerpo y cabeza
    const L = new Grid(W, H);
    const bodyY = 50 + bob + lift;
    L.ellipse(CX, bodyY, 12, 9, 'body');
    headSilhouette(L, sp, hx, hy, pal, f);
    L.outline('ol');
    const inBody = inEllipse(CX, bodyY, 12, 9);
    L.fill((x, y) => inBody(x, y) && !inBody(x + 1, y + 2), CX - 13, bodyY - 10, CX + 13, bodyY + 10, 'shade', ['body']);
    L.ellipse(CX, bodyY + 3, 7, 6, 'light', ['body', 'shade']);
    if (pal.spots) L.ellipse(CX - 7, bodyY - 1, 3, 2.5, 'acc', ['body', 'shade']);
    headDetails(L, sp, hx, hy, pal, f);
    g.paste(L);
    if (sp === 'dog') g.paste(dogEars(hx, hy, f, W, H));
    else whiskers(g, hx, hy);

    // teclado y patitas
    g.paste(drawKeyboard(p.focused, p.key));
    const P = new Grid(W, H);
    const pawSlot = pal.points ? 'acc' : 'body';
    if (dragged) {
      P.ellipse(CX - 6, 58, 2.4, 3, pawSlot);
      P.ellipse(CX + 6, 58, 2.4, 3, pawSlot);
    } else {
      const dl = p.pawDown && p.paw === 'L' ? 1 : 0;
      const dr = p.pawDown && p.paw === 'R' ? 1 : 0;
      const up = m === 'typing' ? -1 : 0;
      P.ellipse(CX - 8, 56 + (dl ? 1 : up * (p.paw === 'R' ? 1 : 0)), 3, 2, pawSlot);
      P.ellipse(CX + 8, 56 + (dr ? 1 : up * (p.paw === 'L' ? 1 : 0)), 3, 2, pawSlot);
    }
    P.outline('ol');
    g.paste(P);

    if (dragged) drawSprite(g, 'sweat', hx + 13, hy - 9 + (Math.floor(t / 200) % 2));
    for (const q of p.particles || []) drawSprite(g, q.kind, Math.round(q.x), Math.round(q.y));

    if (m === 'rewind') rewindFx(g, t);
    if (p.bubble) drawBubble(g, p.bubble, p.scrollT);
    return g;
  }

  // Efecto VHS al rebobinar: filas corridas y franjas magenta/azul (riso).
  function rewindFx(g, t) {
    const frame = Math.floor(t / 60);
    for (let y = 16; y < H; y++) {
      const shift = (y + frame) % 3 === 0 ? ((y * 7 + frame * 13) % 5) - 2 : 0;
      const row = g.c.slice(y * W, y * W + W);
      for (let x = 0; x < W; x++) {
        let v = row[x - shift] !== undefined ? row[x - shift] : null;
        if (v && v !== 'shadow') {
          if ((y + frame) % 6 === 0) v = 'r1';
          else if ((y + frame) % 6 === 3 && v !== 'ol') v = 'r2';
        }
        g.c[y * W + x] = v;
      }
    }
  }

  // ---------- ícono ----------
  function drawIcon(species, pal) {
    const g = new Grid(32, 32);
    const sp = species === 'dog' ? 'dog' : 'cat';
    const f = { eyes: 'open', mouth: sp === 'dog' ? 'tongue' : 'smile', perk: 0, love: true };
    const hy = sp === 'dog' ? 18 : 19;
    const L = new Grid(32, 32);
    headSilhouette(L, sp, 16, hy, pal, f);
    L.outline('ol');
    headDetails(L, sp, 16, hy, pal, f);
    g.paste(L);
    if (sp === 'dog') g.paste(dogEars(16, hy, f, 32, 32));
    return g;
  }

  // ---------- salida ----------
  const rgbaCache = {};
  function toRGBA(g, pal) {
    const out = new Uint8ClampedArray(g.w * g.h * 4);
    for (let i = 0; i < g.c.length; i++) {
      const slot = g.c[i];
      if (slot === null) continue;
      const hex = pal[slot] || BASE[slot] || '#ff00ff';
      const rgb = rgbaCache[hex] || (rgbaCache[hex] = hexToRgb(hex));
      out[i * 4] = rgb[0]; out[i * 4 + 1] = rgb[1]; out[i * 4 + 2] = rgb[2]; out[i * 4 + 3] = rgb[3];
    }
    return out;
  }

  // Texto suelto en la fuente pixel (para títulos de la ventana de ajustes).
  function textGrid(text, slot) {
    const chars = Array.from(Font.clean(text));
    const g = new Grid(Math.max(1, chars.length * 6 - 1), 9);
    chars.forEach((ch, i) => drawGlyph(g, ch, i * 6, 2, 0, g.w, slot || 'txt'));
    return g;
  }

  function hit(g, x, y) {
    const v = g.get(Math.floor(x), Math.floor(y));
    return v !== null && v !== 'shadow';
  }

  return { W, H, CX, Grid, PALETTES, BASE, resolvePalette, drawScene, drawIcon, textGrid, toRGBA, hit, keyFor, mix, isHex, BUBBLE_CHARS };
});
