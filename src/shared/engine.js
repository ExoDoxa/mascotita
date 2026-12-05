// Motor de estados de la mascota. JS puro, sin Electron: se puede probar con node
// y reutilizar en la versión móvil. Solo recibe eventos de su propia ventana.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PetEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Prioridad: un estado solo puede interrumpir a otro de prioridad igual o menor.
  const PRIORITY = {
    dragged: 5,
    rewind: 4, dizzy: 4, sneeze: 4,
    petted: 3,
    love: 2,
    typing: 1, boop: 1, waking: 1,
    idle: 0, drowsy: 0, sleeping: 0, stir: 0,
  };
  // Estados que terminan solos y a dónde van.
  const TIMED = {
    rewind: [900, 'dizzy'],
    dizzy: [800, 'sneeze'],
    sneeze: [900, 'idle'],
    boop: [800, 'idle'],
    love: [2200, 'idle'],
    waking: [900, 'idle'],
    stir: [1400, 'sleeping'],
  };
  const DEFAULTS = { drowsyAfter: 45000, sleepAfter: 100000, typingHold: 1400, stirMin: 9000, stirRange: 14000 };

  function isNight(hour) {
    return hour >= 23 || hour < 6;
  }

  function createEngine(options) {
    const cfg = Object.assign({}, DEFAULTS, options || {});
    const random = cfg.random || Math.random;
    const s = {
      mode: 'idle', since: 0, last: 0, lastKey: -Infinity, focused: false,
      paw: 'R', pawAt: -Infinity, nextStir: Infinity,
    };

    function setMode(mode, now, force) {
      if (!force && PRIORITY[mode] < PRIORITY[s.mode]) return false;
      s.mode = mode;
      s.since = now;
      if (mode === 'sleeping') s.nextStir = now + cfg.stirMin + random() * cfg.stirRange;
      return true;
    }

    function wake(now) {
      if (s.mode === 'sleeping' || s.mode === 'stir' || s.mode === 'drowsy') setMode('waking', now, true);
    }

    function tick(now, hour) {
      const timed = TIMED[s.mode];
      if (timed && now - s.since >= timed[0]) setMode(timed[1], now, true);
      if (s.mode === 'typing' && now - s.lastKey > cfg.typingHold) setMode('idle', now, true);
      if (s.mode === 'idle' || s.mode === 'drowsy') {
        const k = isNight(hour == null ? 12 : hour) ? 0.5 : 1;
        const quiet = now - s.last;
        if (quiet >= cfg.sleepAfter * k) setMode('sleeping', now, true);
        else if (quiet >= cfg.drowsyAfter * k && s.mode === 'idle') setMode('drowsy', now, true);
      }
      if (s.mode === 'sleeping' && now >= s.nextStir) setMode('stir', now, true);
      return s;
    }

    // Eventos: todos vienen de la propia ventana de la mascota.
    function event(name, now, data) {
      switch (name) {
        case 'hover':
          if (s.mode === 'drowsy') { s.last = now; setMode('idle', now, true); }
          else if (s.mode === 'sleeping') setMode('stir', now, true);
          else if (s.mode !== 'stir') s.last = now;
          break;
        case 'down':
          s.last = now;
          wake(now);
          break;
        case 'hold':
          s.last = now;
          setMode('petted', now, true);
          break;
        case 'up':
          s.last = now;
          if (s.mode === 'petted') setMode('love', now, true);
          break;
        case 'click':
          s.last = now;
          if (s.mode !== 'waking') setMode('boop', now);
          break;
        case 'dragStart':
          s.last = now;
          setMode('dragged', now, true);
          break;
        case 'dragEnd':
          s.last = now;
          if (s.mode === 'dragged') setMode('boop', now, true);
          break;
        case 'key':
          s.last = now;
          s.lastKey = now;
          s.paw = s.paw === 'L' ? 'R' : 'L';
          s.pawAt = now;
          if (s.mode === 'sleeping' || s.mode === 'stir' || s.mode === 'drowsy') wake(now);
          else setMode('typing', now);
          break;
        case 'undo':
          s.last = now;
          setMode('rewind', now);
          break;
        case 'secret':
          s.last = now;
          setMode('love', now);
          break;
        case 'focus':
          s.focused = true;
          break;
        case 'blur':
          s.focused = false;
          break;
        default:
          break;
      }
      return s;
    }

    return { state: s, tick, event, cfg };
  }

  return { createEngine, PRIORITY, TIMED, isNight };
});
