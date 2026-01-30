const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Electron modules - require after dotenv
const { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, nativeImage, clipboard } = require('electron');
const Store = require('electron-store');

// Store for settings and history - initialize after requiring electron
let store;

// Modules - load lazily
let TrayManager, AudioRecorder, KeyboardSimulator, OpenAIService, OverlayWindow;

// Global instances
let mainWindow = null;
let overlayWindow = null;
let tray = null;
let recorder = null;
let keyboard = null;
let openaiService = null;
let isRecording = false;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 500,
    height: 600,
    minWidth: 400,
    minHeight: 500,
    icon: path.join(__dirname, '../assets/icons/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
    frame: true,
    resizable: true,
  });

  // Load the renderer
  const isDev = process.argv.includes('--dev');
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/build/index.html'));
  }

  mainWindow.on('close', (event) => {
    // Minimize to tray instead of closing
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });
}

function createOverlayWindow() {
  overlayWindow = new OverlayWindow();
  overlayWindow.create();
}

function createTray() {
  tray = new TrayManager(mainWindow, toggleRecording);
  tray.create();
}

function registerGlobalHotkey() {
  // Unregister existing shortcuts first
  globalShortcut.unregisterAll();

  // Register Ctrl+Shift+Space for global dictation
  const registered = globalShortcut.register('CommandOrControl+Shift+Space', () => {
    console.log('Global hotkey pressed!');
    toggleRecording();
  });

  if (!registered) {
    console.error('Failed to register global shortcut');
  } else {
    console.log('Global shortcut Ctrl+Shift+Space registered successfully');
  }
}

async function toggleRecording() {
  if (isRecording) {
    await stopRecording();
  } else {
    await startRecording();
  }
}

async function startRecording() {
  if (isRecording) return;

  console.log('Starting recording...');
  isRecording = true;

  // Update UI
  if (tray) tray.setRecordingState(true);
  if (overlayWindow) overlayWindow.show();

  // Tell renderer to start recording audio
  if (mainWindow) {
    mainWindow.webContents.send('recording-state', { recording: true, command: 'start' });
  }
}

async function stopRecording() {
  if (!isRecording) return;

  console.log('Stopping recording...');
  isRecording = false;

  // Update UI
  if (tray) tray.setRecordingState(false);
  if (overlayWindow) overlayWindow.hide();

  // Tell renderer to stop recording - renderer will send audio data via IPC
  if (mainWindow) {
    mainWindow.webContents.send('recording-state', { recording: false, processing: true, command: 'stop' });
  }
}

function saveToHistory(text) {
  const history = store.get('history', []);
  history.unshift({
    id: Date.now(),
    text,
    timestamp: new Date().toISOString()
  });
  // Keep last 50 transcriptions
  store.set('history', history.slice(0, 50));
}

// IPC Handlers
function setupIPC() {
  // Handle audio data from renderer (for recording)
  ipcMain.handle('audio-data', async (event, audioData) => {
    try {
      if (!audioData || audioData.length === 0) {
        throw new Error('No audio data received');
      }

      const audioBuffer = Buffer.from(audioData);
      console.log('Received audio data:', audioBuffer.length, 'bytes');

      // Transcribe with OpenAI Whisper
      const text = await openaiService.transcribe(audioBuffer, 'recording.webm');

      if (!text || text.trim().length === 0) {
        throw new Error('Empty transcription');
      }

      console.log('Transcription:', text);

      // Save to history
      saveToHistory(text);

      // Type the text at cursor position
      const autoType = store.get('autoType', true);
      const useClipboard = store.get('useClipboard', true);

      if (autoType) {
        await keyboard.typeText(text, useClipboard);
      }

      return { success: true, text };
    } catch (error) {
      console.error('Transcription error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-settings', () => {
    return {
      openaiApiKey: store.get('openaiApiKey', ''),
      hotkey: store.get('hotkey', 'Ctrl+Shift+Space'),
      autoType: store.get('autoType', true),
      useClipboard: store.get('useClipboard', true),
    };
  });

  ipcMain.handle('save-settings', (event, settings) => {
    Object.entries(settings).forEach(([key, value]) => {
      store.set(key, value);
    });

    // Update OpenAI service with new API key
    if (settings.openaiApiKey) {
      openaiService.updateApiKey(settings.openaiApiKey);
    }

    return { success: true };
  });

  ipcMain.handle('get-history', () => {
    return store.get('history', []);
  });

  ipcMain.handle('clear-history', () => {
    store.set('history', []);
    return { success: true };
  });

  ipcMain.handle('delete-history-item', (event, id) => {
    const history = store.get('history', []);
    store.set('history', history.filter(item => item.id !== id));
    return { success: true };
  });

  ipcMain.handle('copy-to-clipboard', (event, text) => {
    clipboard.writeText(text);
    return { success: true };
  });

  ipcMain.handle('toggle-recording', () => {
    toggleRecording();
  });

  ipcMain.handle('get-recording-state', () => {
    return { recording: isRecording };
  });

  ipcMain.handle('minimize-to-tray', () => {
    mainWindow.hide();
  });

  ipcMain.handle('quit', () => {
    app.isQuitting = true;
    app.quit();
  });
}

// App initialization
async function initialize() {
  console.log('Initializing WhisperFlow Desktop...');

  // Initialize store
  store = new Store({
    defaults: {
      openaiApiKey: process.env.OPENAI_API_KEY || '',
      hotkey: 'Ctrl+Shift+Space',
      autoType: true,
      useClipboard: true,
      history: []
    }
  });

  // Load modules
  TrayManager = require('./tray');
  AudioRecorder = require('./recorder');
  KeyboardSimulator = require('./keyboard');
  OpenAIService = require('./services/openaiService');
  OverlayWindow = require('./windows/overlayWindow');

  // Initialize services
  recorder = new AudioRecorder();
  keyboard = new KeyboardSimulator();
  openaiService = new OpenAIService(store.get('openaiApiKey'));

  // Create windows
  createMainWindow();
  createOverlayWindow();
  createTray();

  // Register global hotkey
  registerGlobalHotkey();

  // Setup IPC handlers
  setupIPC();

  console.log('WhisperFlow Desktop initialized successfully!');
  console.log('Press Ctrl+Shift+Space anywhere to start dictation');
}

// App lifecycle
app.whenReady().then(initialize);

app.on('window-all-closed', () => {
  // Don't quit on window close (minimize to tray)
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('before-quit', () => {
  app.isQuitting = true;
});

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}
