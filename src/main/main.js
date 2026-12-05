// Proceso principal: ventana de la mascota, bandeja, ajustes y Ctrl+Z.
// Privacidad: no hay atajos globales, no hay lectura de teclado/mouse fuera de la
// ventana y toda conexión de red queda bloqueada.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, session, dialog, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const { createUndo } = require('./undo');
const Art = require('../shared/art');

const ROOT = path.join(__dirname, '..', '..');
const ICON = path.join(__dirname, '..', 'assets', 'icon.ico');
const W = Art.W;
const H = Art.H;

// Dónde se guardan los datos: en desarrollo, en una carpeta temporal (la USB E: es lenta);
// en el portable, junto al .exe; instalado, en la carpeta normal del usuario.
if (!app.isPackaged) app.setPath('userData', process.env.MASCOTA_DATA || path.join(app.getPath('temp'), 'mascotita-dev'));
else if (process.env.PORTABLE_EXECUTABLE_DIR) app.setPath('userData', path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'Mascotita-datos'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

const SETTINGS_FILE = path.join(app.getPath('userData'), 'ajustes.json');
let settings = store.load(SETTINGS_FILE);
const undo = createUndo(30);
let pet = null;
let editor = null;
let tray = null;
let dragFrom = null;

function loadPersonal() {
  const candidates = [path.join(app.getPath('userData'), 'personal.json'), path.join(ROOT, 'personal.json')];
  for (const f of candidates) {
    try {
      const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
      return {
        palabrasSecretas: Array.isArray(raw.palabrasSecretas) ? raw.palabrasSecretas.filter((w) => typeof w === 'string' && w.trim()).slice(0, 20) : [],
        aniversario: typeof raw.aniversario === 'string' && /^\d{2}-\d{2}$/.test(raw.aniversario) ? raw.aniversario : null,
        mensajeAniversario: typeof raw.mensajeAniversario === 'string' ? raw.mensajeAniversario.slice(0, 60) : '',
      };
    } catch (e) { /* sigue con el siguiente */ }
  }
  return { palabrasSecretas: [], aniversario: null, mensajeAniversario: '' };
}
const personal = loadPersonal();

// Guarda un poco después del último cambio, sin trabar la animación.
let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { store.save(SETTINGS_FILE, settings); } catch (e) { /* sin disco no se guarda, la app sigue */ }
  }, 400);
}
app.on('before-quit', () => {
  if (saveTimer) { clearTimeout(saveTimer); try { store.save(SETTINGS_FILE, settings); } catch (e) { /* nada */ } }
});

function broadcast() {
  for (const w of [pet, editor]) if (w && !w.isDestroyed()) w.webContents.send('settings:changed', settings);
  buildTray();
}

// Único punto donde cambian los ajustes: así Ctrl+Z puede deshacer cualquiera.
// Un "patch" puede tocar varias claves y se deshace de una sola vez.
function applyPatch(patch, record) {
  const prev = {};
  const next = {};
  for (const [key, value] of Object.entries(patch)) {
    const clean = store.sanitize(key, value);
    if (clean === undefined) continue;
    if (JSON.stringify(settings[key]) === JSON.stringify(clean)) continue;
    prev[key] = settings[key];
    next[key] = clean;
  }
  if (!Object.keys(next).length) return false;
  if (record) undo.push(Object.keys(next).join(','), prev, next);
  setAll(next);
  return true;
}
function applySetting(key, value, record) {
  return applyPatch({ [key]: value }, record);
}

function setAll(next) {
  settings = Object.assign({}, settings, next);
  if ('size' in next) resizePet();
  if ('position' in next) placePet();
  persist();
  broadcast();
}

function doUndo() {
  const entry = undo.pop();
  if (process.env.MASCOTA_DEBUG) console.log('undo', entry ? entry.key : '(nada)');
  if (entry) setAll(entry.prev);
  if (pet && !pet.isDestroyed()) {
    if (!pet.isVisible()) pet.showInactive();
    pet.webContents.send('pet:rewind', { undone: entry ? entry.key : null });
  }
}

// ---------- ventana de la mascota ----------
function petSize() {
  return { width: W * settings.size, height: H * settings.size };
}

function clampToScreen(x, y, width, height) {
  const d = screen.getDisplayMatching({ x, y, width, height }).workArea;
  const cx = Math.min(Math.max(x, d.x - Math.round(width * 0.3)), d.x + d.width - Math.round(width * 0.7));
  const cy = Math.min(Math.max(y, d.y), d.y + d.height - Math.round(height * 0.6));
  return { x: cx, y: cy };
}

function defaultPosition() {
  const d = screen.getPrimaryDisplay().workArea;
  const { width, height } = petSize();
  return { x: d.x + d.width - width - 40, y: d.y + d.height - height };
}

function placePet() {
  if (!pet || pet.isDestroyed()) return;
  const { width, height } = petSize();
  const pos = settings.position || defaultPosition();
  const p = clampToScreen(pos.x, pos.y, width, height);
  pet.setBounds({ x: p.x, y: p.y, width, height });
}

function resizePet() {
  if (!pet || pet.isDestroyed()) return;
  const b = pet.getBounds();
  const { width, height } = petSize();
  // Mantiene fija la base (donde se apoya el teclado).
  pet.setBounds({ x: b.x + Math.round((b.width - width) / 2), y: b.y + b.height - height, width, height });
}

function createPet() {
  const { width, height } = petSize();
  const pos = settings.position || defaultPosition();
  const p = clampToScreen(pos.x, pos.y, width, height);
  pet = new BrowserWindow({
    x: p.x, y: p.y, width, height,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    title: 'Mascotita',
    icon: ICON,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  pet.setAlwaysOnTop(true, 'floating');
  pet.loadFile(path.join(__dirname, '..', 'renderer', 'pet.html'));
  pet.once('ready-to-show', () => pet.showInactive());
  if (process.env.MASCOTA_DEBUG) pet.webContents.on('console-message', (e) => console.log('renderer:', e.message));
  pet.on('closed', () => { pet = null; });
}

// ---------- ventana de personalizar ----------
function openEditor() {
  if (editor && !editor.isDestroyed()) { editor.show(); editor.focus(); return; }
  editor = new BrowserWindow({
    width: 380, height: 720,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    title: 'Personalizar',
    icon: ICON,
    backgroundColor: '#fff6ec',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  editor.setMenu(null);
  editor.loadFile(path.join(__dirname, '..', 'renderer', 'settings.html'));
  editor.once('ready-to-show', () => editor.show());
  editor.on('closed', () => { editor = null; });
}

// ---------- bandeja ----------
function togglePet() {
  if (!pet) return createPet();
  if (pet.isVisible()) pet.hide();
  else pet.showInactive();
  buildTray();
}

function showAbout() {
  dialog.showMessageBox({
    type: 'info',
    title: 'Sobre Mascotita',
    message: `Mascotita ${app.getVersion()}`,
    detail: 'Hecha con cariño por ExoDoxa.\n\n' +
      '• Funciona sin internet: no se conecta a ningún lado.\n' +
      '• Solo ve lo que haces dentro de su ventanita. No lee tu teclado ni tu mouse en otras apps.\n' +
      '• Lo que escribas en su tecladito no se guarda.\n\n' +
      'Tips: haz clic en la mascota y escribe. Mantén el clic para acariciarla. Arrástrala para moverla. Ctrl+Z rebobina tu último cambio.',
    icon: nativeImage.createFromPath(ICON),
    buttons: ['¡Listo!'],
  });
}

function buildTray() {
  if (!tray) return;
  const sp = settings.species;
  const palettes = Art.PALETTES[sp];
  const menu = Menu.buildFromTemplate([
    { label: pet && pet.isVisible() ? 'Esconder' : 'Mostrar', click: togglePet },
    { type: 'separator' },
    { label: 'Gatito', type: 'radio', checked: sp === 'cat', click: () => applySetting('species', 'cat', true) },
    { label: 'Perrito', type: 'radio', checked: sp === 'dog', click: () => applySetting('species', 'dog', true) },
    {
      label: 'Colores',
      submenu: Object.entries(palettes).map(([id, p]) => ({
        label: p.label, type: 'radio', checked: !settings.customColor && settings.palette[sp] === id,
        click: () => applyPatch({ customColor: null, palette: Object.assign({}, settings.palette, { [sp]: id }) }, true),
      })),
    },
    {
      label: 'Tamaño',
      submenu: [[2, 'Pequeñita'], [3, 'Normal'], [4, 'Grandota']].map(([v, l]) => ({
        label: l, type: 'radio', checked: settings.size === v, click: () => applySetting('size', v, true),
      })),
    },
    { label: 'Personalizar…', click: openEditor },
    { label: 'Rebobinar (Ctrl+Z)', click: doUndo },
    { type: 'separator' },
    { label: 'Sobre Mascotita', click: showAbout },
    { label: 'Salir', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
  tray.setToolTip(`${settings.name} · Mascotita`);
}

// ---------- red bloqueada ----------
function lockDownNetwork() {
  const allowed = /^(file|devtools|data|blob|chrome|chrome-extension):/i;
  session.defaultSession.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !allowed.test(details.url) }));
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  app.on('web-contents-created', (e, wc) => {
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (ev) => ev.preventDefault());
  });
}

// ---------- IPC ----------
function fromPet(e) {
  return pet && !pet.isDestroyed() && e.sender === pet.webContents;
}

ipcMain.handle('settings:get', () => ({ debug: !!process.env.MASCOTA_DEBUG, settings, personal: { palabrasSecretas: personal.palabrasSecretas, aniversario: personal.aniversario, mensajeAniversario: personal.mensajeAniversario }, palettes: Art.PALETTES }));
ipcMain.handle('settings:set', (e, key, value) => applySetting(key, value, key !== 'firstRunDone'));
ipcMain.handle('settings:patch', (e, patch) => (patch && typeof patch === 'object' ? applyPatch(patch, true) : false));
ipcMain.on('app:undo', () => doUndo());
ipcMain.on('app:menu', (e) => {
  if (!fromPet(e) || !tray) return;
  Menu.buildFromTemplate([
    { label: 'Personalizar…', click: openEditor },
    { label: 'Rebobinar (Ctrl+Z)', click: doUndo },
    { label: 'Esconder', click: togglePet },
    { type: 'separator' },
    { label: 'Salir', click: () => app.quit() },
  ]).popup({ window: pet });
});
ipcMain.on('pet:ignore-mouse', (e, ignore) => {
  if (!fromPet(e)) return;
  pet.setIgnoreMouseEvents(!!ignore, { forward: true });
  if (process.env.MASCOTA_DEBUG) console.log('ignore-mouse', !!ignore);
});
ipcMain.on('pet:drag-start', (e) => {
  if (fromPet(e)) dragFrom = pet.getBounds();
});
ipcMain.on('pet:drag-move', (e, dx, dy) => {
  if (!fromPet(e) || !dragFrom || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  pet.setBounds({ x: Math.round(dragFrom.x + dx), y: Math.round(dragFrom.y + dy), width: dragFrom.width, height: dragFrom.height });
});
ipcMain.on('pet:drag-end', (e) => {
  if (!fromPet(e) || !dragFrom) return;
  const b = pet.getBounds();
  const prev = settings.position || { x: dragFrom.x, y: dragFrom.y };
  dragFrom = null;
  const next = { x: b.x, y: b.y };
  if (JSON.stringify(prev) !== JSON.stringify(next)) {
    undo.push('position', { position: settings.position }, { position: next });
    settings = Object.assign({}, settings, { position: next });
    persist();
  }
});

// ---------- arranque ----------
app.on('second-instance', () => {
  if (pet) pet.showInactive();
  else createPet();
  buildTray();
});

app.whenReady().then(() => {
  lockDownNetwork();
  Menu.setApplicationMenu(null);
  createPet();
  tray = new Tray(nativeImage.createFromPath(ICON));
  tray.on('click', togglePet);
  buildTray();
  if (process.env.MASCOTA_SELFTEST) selfTest();
  const replace = () => placePet();
  screen.on('display-removed', replace);
  screen.on('display-metrics-changed', replace);
});

// Prueba automática del flujo real (solo con MASCOTA_SELFTEST=1): cambiar a perrito y deshacer.
function selfTest() {
  const log = (...a) => console.log('[selftest]', ...a);
  setTimeout(() => {
    log('inicio', settings.species);
    applySetting('species', settings.species === 'cat' ? 'dog' : 'cat', true);
    log('cambio', settings.species);
    applySetting('name', 'Luna', true);
    log('nombre', settings.name);
    doUndo();
    log('ctrl+z 1', settings.name);
    doUndo();
    log('ctrl+z 2', settings.species);
    doUndo();
    log('ctrl+z sin historial', settings.species);
    setTimeout(() => app.quit(), 2500);
  }, 2500);
}

// Cerrar ventanas no cierra la app: sigue en la bandeja hasta "Salir".
app.on('window-all-closed', () => {});
