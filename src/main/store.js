// Ajustes guardados en un JSON local. Escritura atómica (temporal + renombrar).
const fs = require('fs');
const path = require('path');

const SCHEMA = 1;
const DEFAULTS = {
  schemaVersion: SCHEMA,
  species: 'cat',
  palette: { cat: 'naranja', dog: 'caramelo' },
  customColor: null,
  name: 'Michi',
  size: 3,
  position: null,
  firstRunDone: false,
};
const SPECIES = ['cat', 'dog'];
const SIZES = [2, 3, 4];

function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

// Corrige valores raros y completa lo que falte.
function migrate(raw) {
  const out = clone(DEFAULTS);
  if (!raw || typeof raw !== 'object' || (raw.schemaVersion || 0) > SCHEMA) return out;
  if (SPECIES.includes(raw.species)) out.species = raw.species;
  if (raw.palette && typeof raw.palette === 'object') {
    for (const sp of SPECIES) if (typeof raw.palette[sp] === 'string') out.palette[sp] = raw.palette[sp];
  }
  if (typeof raw.customColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.customColor)) out.customColor = raw.customColor;
  if (typeof raw.name === 'string' && raw.name.trim()) out.name = raw.name.trim().slice(0, 16);
  if (SIZES.includes(raw.size)) out.size = raw.size;
  if (raw.position && Number.isFinite(raw.position.x) && Number.isFinite(raw.position.y)) {
    out.position = { x: Math.round(raw.position.x), y: Math.round(raw.position.y) };
  }
  out.firstRunDone = raw.firstRunDone === true;
  return out;
}

function load(file) {
  try {
    return migrate(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (e) {
    return clone(DEFAULTS);
  }
}

function save(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

// Valida un cambio puntual. Devuelve el valor limpio o undefined si no vale.
function sanitize(key, value) {
  switch (key) {
    case 'species': return SPECIES.includes(value) ? value : undefined;
    case 'palette':
      if (!value || typeof value !== 'object') return undefined;
      return { cat: String(value.cat || DEFAULTS.palette.cat), dog: String(value.dog || DEFAULTS.palette.dog) };
    case 'customColor':
      if (value === null) return null;
      return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : undefined;
    case 'name': {
      const n = typeof value === 'string' ? value.trim().slice(0, 16) : '';
      return n || undefined;
    }
    case 'size': return SIZES.includes(value) ? value : undefined;
    case 'position':
      if (value === null) return null;
      return value && Number.isFinite(value.x) && Number.isFinite(value.y) ? { x: Math.round(value.x), y: Math.round(value.y) } : undefined;
    case 'firstRunDone': return value === true;
    default: return undefined;
  }
}

module.exports = { load, save, migrate, sanitize, DEFAULTS, SCHEMA };
