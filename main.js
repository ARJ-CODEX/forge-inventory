'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, clipboard, Menu } = require('electron');
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const core = require('./src/core.js');
const SMOKE = process.env.FORGE_INVENTORY_SMOKE === '1';
const ALLOWED_EXTERNAL = new Set(['https://github.com/ARJ-CODEX','https://arj-apps.pages.dev','https://arj-apps.pages.dev/','https://arj-donate.pages.dev','https://arj-donate.pages.dev/']);
let win = null;
function fromMainWindow(e) { return win && !win.isDestroyed() && e.sender === win.webContents; }
function atomicWrite(file, data, mode) { const tmp = file + '.tmp-' + crypto.randomBytes(6).toString('hex'); try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(tmp, data, mode ? { mode } : undefined); fs.renameSync(tmp, file); } catch (err) { try { fs.unlinkSync(tmp); } catch (_) {} throw err; } if (mode) { try { fs.chmodSync(file, mode); } catch (_) {} } }
function safeBaseName(name) { const base = path.basename(String(name || 'output')).replace(/^[.]+/, ''); return base.replace(/[\\/:*?"<>|\0-\x1f]/g, '_').slice(0, 180) || 'output'; }
function sanitizeFilters(filters) {
  if (!Array.isArray(filters)) return [{ name: 'Text', extensions: ['txt'] }];
  const out = [];
  for (const f of filters.slice(0, 5)) {
    if (!f || typeof f !== 'object' || !Array.isArray(f.extensions)) continue;
    const exts = f.extensions.filter(x => typeof x === 'string' && /^[a-zA-Z0-9]{1,12}$/.test(x)).slice(0, 10);
    if (exts.length) out.push({ name: String(f.name || 'Files').slice(0, 60), extensions: exts });
  }
  return out.length ? out : [{ name: 'Text', extensions: ['txt'] }];
}
function createWindow() {
  win = new BrowserWindow({ width: 1120, height: 760, minWidth: 460, minHeight: 520, title: 'FORGE Inventory', backgroundColor: '#14100d', icon: path.join(__dirname, 'assets', 'icon-256.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  Menu.setApplicationMenu(null);
  win.webContents.setWindowOpenHandler(({ url }) => { if (ALLOWED_EXTERNAL.has(url)) shell.openExternal(url); return { action: 'deny' }; });
  const indexUrl = require('url').pathToFileURL(path.join(__dirname, 'src', 'index.html')).href;
  win.webContents.on('will-navigate', (e, url) => { if (url !== indexUrl) { e.preventDefault(); if (ALLOWED_EXTERNAL.has(url)) shell.openExternal(url); } });
  win.webContents.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.on('closed', () => { win = null; });
}
function registerIpc() {
  ipcMain.handle('app:open-external', (e, url) => { if (!fromMainWindow(e)) return { ok: false, error: 'Rejected.' }; if (ALLOWED_EXTERNAL.has(url)) { shell.openExternal(url); return { ok: true }; } return { ok: false, error: 'Link not allowed.' }; });
  ipcMain.handle('app:copy', (e, text) => { if (!fromMainWindow(e)) return { ok: false, error: 'Rejected.' }; const s = String(text == null ? '' : text); if (s.length > 200000) return { ok: false, error: 'Too large to copy (' + s.length + ' characters, max 200000). Export it to a file instead.' }; clipboard.writeText(s); return { ok: true }; });
  ipcMain.handle('app:save-text', async (e, payload) => { if (!fromMainWindow(e)) return { ok: false, error: 'Rejected.' }; const p = payload || {}; if (typeof p.text !== 'string') return { ok: false, error: 'Nothing to save.' }; if (p.text.length > 20 * 1024 * 1024) return { ok: false, error: 'Content too large.' }; const r = await dialog.showSaveDialog(win, { defaultPath: safeBaseName(p.name || 'output.txt') }); if (r.canceled || !r.filePath) return { ok: false, canceled: true }; try { atomicWrite(r.filePath, p.text); return { ok: true, path: r.filePath }; } catch (err) { return { ok: false, error: 'Save failed: ' + err.message }; } });
  ipcMain.handle('app:open-text', async (e, payload) => { if (!fromMainWindow(e)) return { ok: false, error: 'Rejected.' }; const p = payload || {}; const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: sanitizeFilters(p.filters) }); if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true }; try { const st = fs.statSync(r.filePaths[0]); if (st.size > 10 * 1024 * 1024) return { ok: false, error: 'File is larger than 10 MB.' }; return { ok: true, path: r.filePaths[0], name: path.basename(r.filePaths[0]), text: fs.readFileSync(r.filePaths[0], 'utf8') }; } catch (err) { return { ok: false, error: 'Open failed: ' + err.message }; } });

}
async function runSmoke() {
  const out = { ok: false, checks: [] };
  try {
    await new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error('load timeout')), 20000); win.webContents.once('did-finish-load', () => { clearTimeout(t); resolve(); }); });
    await new Promise(r => setTimeout(r, 800));
    out.app = await win.webContents.executeJavaScript("(async()=>{await new Promise(r=>setTimeout(r,400));const rows=document.querySelectorAll('#rows tr').length;const sum=document.querySelector('#summary').textContent;return{ok:rows>=3&&/total value/.test(sum),banner:sum,rows};})()");
    const drawer = await win.webContents.executeJavaScript(`(() => { document.querySelector('#menuBtn').click(); const d = document.querySelector('#drawer'); const r = d.querySelector('.arj-menu-foot').getBoundingClientRect(); return { open: d.classList.contains('is-open'), footInView: r.bottom <= window.innerHeight + 1 && r.top >= 0, menuLinks: d.querySelectorAll('.arj-links a').length }; })()`);
    await new Promise(r => setTimeout(r, 350)); out.drawer = drawer;
    await win.webContents.executeJavaScript(`document.querySelector('#drawerClose').click()`);
    if (process.env.FORGE_INVENTORY_SHOT) { const image = await win.webContents.capturePage(); fs.writeFileSync(process.env.FORGE_INVENTORY_SHOT, image.toPNG()); }
    for (const [w, h] of [[1120, 760], [820, 620], [520, 700], [480, 560]]) {
      win.setSize(w, h); await new Promise(r => setTimeout(r, 320));
      const report = await win.webContents.executeJavaScript(`(() => { const de = document.documentElement; const footer = document.querySelector('.arj-footer'); const main = document.querySelector('main'); const fr = footer.getBoundingClientRect(); const mr = main.getBoundingClientRect(); let worst = 0; document.querySelectorAll('.card,.panel,.toolbar,.banner').forEach(el => { worst = Math.max(worst, el.scrollWidth - el.clientWidth); }); return { innerW: window.innerWidth, hOverflow: de.scrollWidth > de.clientWidth + 1, cardOverflow: worst, footerOverlapsMain: fr.top < mr.bottom - 1, links: document.querySelectorAll('.arj-links a').length, copyText: (document.querySelector('.arj-footer .arj-copy') || {}).textContent || '', hasGuide: !!document.querySelector('#view-guide'), bridge: typeof window.appApi, core: typeof window.InventoryCore }; })()`);
      out.checks.push({ size: w + 'x' + h, ...report });
    }
    out.ok = drawer.open && drawer.footInView && drawer.menuLinks === 3 && (!out.app || out.app.ok !== false) && out.checks.every(c => !c.hOverflow && c.cardOverflow <= 1 && !c.footerOverlapsMain && c.links === 6 && c.copyText.trim() === '\u00a9 A.R.J' && c.hasGuide && c.bridge === 'object' && c.core === 'object');
  } catch (err) { out.error = err.message; }
  console.log('FORGE_INVENTORY_SMOKE ' + JSON.stringify(out)); app.exit(out.ok ? 0 : 1);
}
const gotLock = app.requestSingleInstanceLock();
if (!gotLock && !SMOKE) { app.quit(); } else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { if (SMOKE) { const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'forge-inventory-smoke-')); app.setPath('userData', dir); } registerIpc(); createWindow(); if (SMOKE) runSmoke(); app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); }); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
