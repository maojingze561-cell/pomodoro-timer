const { app, BrowserWindow, Tray, Menu, ipcMain, Notification, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// Simple JSON file store (avoids ESM/CJS compatibility issues with electron-store)
let storePath;

const defaults = {
  settings: {
    workDuration: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
    longBreakInterval: 4,
    autoStart: false,
    soundEnabled: true,
    volume: 80,
    theme: 'light'
  },
  history: [],
  tasks: []
};

let storeData = { ...defaults };

function loadStore() {
  try {
    if (fs.existsSync(storePath)) {
      const raw = fs.readFileSync(storePath, 'utf-8');
      storeData = { ...defaults, ...JSON.parse(raw) };
    }
  } catch (e) {
    storeData = { ...defaults };
  }
}

function saveStore() {
  try {
    const dir = path.dirname(storePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(storePath, JSON.stringify(storeData, null, 2), 'utf-8');
  } catch (e) {
    console.error('Failed to save store:', e);
  }
}

function getStore(key) {
  return storeData[key];
}

function setStore(key, value) {
  storeData[key] = value;
  saveStore();
}

let mainWindow = null;
let tray = null;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 620,
    resizable: false,
    frame: false,
    backgroundColor: '#FFF5F5',
    skipTaskbar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('番茄钟');

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => mainWindow.show() },
    { label: '隐藏窗口', click: () => mainWindow.hide() },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
  });
}

function createTrayIcon(status) {
  const size = 16;
  const canvas = Buffer.alloc(size * size * 4);
  const cx = size / 2, cy = size / 2, r = 6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const idx = (y * size + x) * 4;
      if (dist <= r && dist >= r - 1.5) {
        let color;
        if (status === 'running') color = [0xE7, 0x4C, 0x3C, 255];
        else if (status === 'break') color = [0x2E, 0xCC, 0x71, 255];
        else color = [0x95, 0xA5, 0xA6, 255];
        canvas[idx] = color[0];
        canvas[idx + 1] = color[1];
        canvas[idx + 2] = color[2];
        canvas[idx + 3] = color[3];
      }
    }
  }

  return nativeImage.createFromBuffer(canvas, { width: size, height: size });
}

function updateTray(status, timeText) {
  if (!tray) return;
  tray.setImage(createTrayIcon(status));
  tray.setToolTip(timeText || '番茄钟');
}

// IPC handlers
ipcMain.handle('store:get', (_, key) => getStore(key));
ipcMain.handle('store:set', (_, key, value) => {
  setStore(key, value);
});

ipcMain.handle('notify', (_, title, body) => {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
});

ipcMain.handle('update-tray', (_, status, timeText) => {
  updateTray(status, timeText);
});

app.whenReady().then(() => {
  storePath = path.join(app.getPath('userData'), 'pomodoro-data.json');
  loadStore();
  createWindow();
  createTray();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
