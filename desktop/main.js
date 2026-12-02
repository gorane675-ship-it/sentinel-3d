const { app, BrowserWindow, shell, Menu } = require('electron');
const URL_APP = 'https://sentinel-3d-three.vercel.app';
function create() {
  const w = new BrowserWindow({ width: 1280, height: 800, backgroundColor: '#05080f', title: 'SENTINELLE 5D', icon: __dirname + '/icon.png', webPreferences: { contextIsolation: true, sandbox: true } });
  Menu.setApplicationMenu(null);
  w.loadURL(URL_APP);
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('did-fail-load', () => { w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<body style="background:#05080f;color:#9fe;font:18px sans-serif;display:grid;place-items:center;height:100vh"><div>SENTINELLE 5D : connexion impossible.<br>Vérifiez Internet puis relancez.</div></body>')); });
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
