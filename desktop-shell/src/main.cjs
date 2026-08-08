const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const variantPath = path.join(__dirname, '..', '.build', 'variant.json');
const variant = JSON.parse(fs.readFileSync(variantPath, 'utf8'));
const bundledEntryFile = path.join(__dirname, '..', '.build', 'web', 'index.html');

const loadBundledApp = (win) => {
  console.log('Desktop loading bundled app:', bundledEntryFile);
  return win.loadFile(bundledEntryFile);
};

const loadDesktopEntry = async (win) => {
  if (!variant.desktopUrl) {
    await loadBundledApp(win);
    return;
  }

  try {
    console.log('Desktop loading local server:', variant.desktopUrl);
    await win.loadURL(variant.desktopUrl);
  } catch (error) {
    console.error('Desktop local server load failed, falling back to bundle:', error);
    await loadBundledApp(win);
  }
};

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

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('Desktop load failed:', {
      errorCode,
      errorDescription,
      validatedURL,
    });

    if (validatedURL === variant.desktopUrl) {
      void loadBundledApp(win);
    }
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    console.error('Desktop renderer crashed:', details);
  });

  win.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    console.log('Renderer console:', {
      level,
      message,
      line,
      sourceId,
    });
  });

  void loadDesktopEntry(win);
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
