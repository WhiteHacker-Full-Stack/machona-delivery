const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const variantPath = path.join(__dirname, '..', '.build', 'variant.json');
const variant = JSON.parse(fs.readFileSync(variantPath, 'utf8'));

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    title: variant.productName,
    backgroundColor: '#0f1720',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  const entryFile = path.join(__dirname, '..', '.build', 'web', 'index.html');
  void win.loadFile(entryFile);
};

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
