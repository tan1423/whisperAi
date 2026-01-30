const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Electron modules - require after dotenv
const { app, BrowserWindow, ipcMain, globalShortcut, Tray, Menu, nativeImage, clipboard } = require('electron');
const Store = require('electron-store');

// Store for settings and history - initialize after requiring electron
let store;

// Modules - load lazily
let TrayManager, AudioRecorder, KeyboardSimulator, WhisperLocalService, OverlayWindow;

// Global instances
let mainWindow = null;
let overlayWindow = null;
let tray = null;
let recorder = null;
let keyboard = null;
let whisperService = null;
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

// Convert user-friendly hotkey format to Electron accelerator format
function convertToElectronHotkey(hotkey) {
  if (!hotkey) return 'CommandOrControl+Shift+Space';

  // Replace Ctrl with CommandOrControl for cross-platform support
  let electronHotkey = hotkey
    .replace(/Ctrl/gi, 'CommandOrControl')
    .replace(/\s+/g, '') // Remove spaces
    .replace(/\+\+/g, '+'); // Fix double plus

  return electronHotkey;
}

// Convert Electron accelerator format to user-friendly format
function convertToDisplayHotkey(electronHotkey) {
  if (!electronHotkey) return 'Ctrl+Shift+Space';

  return electronHotkey
    .replace(/CommandOrControl/gi, 'Ctrl')
    .replace(/Command/gi, 'Ctrl');
}

function registerGlobalHotkey(customHotkey = null) {
  // Unregister existing shortcuts first
  globalShortcut.unregisterAll();

  // Get hotkey from store or use provided one
  const userHotkey = customHotkey || store.get('hotkey', 'Ctrl+Shift+Space');
  const electronHotkey = convertToElectronHotkey(userHotkey);

  // Register the global hotkey
  const registered = globalShortcut.register(electronHotkey, () => {
    console.log('Global hotkey pressed!');
    toggleRecording();
  });

  if (!registered) {
    console.error('Failed to register global shortcut:', electronHotkey);
    return { success: false, error: 'Failed to register hotkey. It may be in use by another application.' };
  } else {
    console.log('Global shortcut registered successfully:', electronHotkey);
    return { success: true, hotkey: userHotkey };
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

      // Transcribe with local Whisper (no API key needed)
      const text = await whisperService.transcribe(audioBuffer, 'recording.webm');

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
      whisperModel: store.get('whisperModel', 'base.en'),
      hotkey: store.get('hotkey', 'Ctrl+Shift+Space'),
      autoType: store.get('autoType', true),
      useClipboard: store.get('useClipboard', true),
    };
  });

  ipcMain.handle('save-settings', (event, settings) => {
    const oldHotkey = store.get('hotkey');

    Object.entries(settings).forEach(([key, value]) => {
      store.set(key, value);
    });

    // Re-register hotkey if it changed
    if (settings.hotkey && settings.hotkey !== oldHotkey) {
      const result = registerGlobalHotkey(settings.hotkey);
      if (!result.success) {
        // Revert to old hotkey if registration failed
        store.set('hotkey', oldHotkey);
        registerGlobalHotkey(oldHotkey);
        return { success: false, error: result.error };
      }
      // Update tray tooltip with new hotkey
      if (tray) {
        tray.updateHotkey(settings.hotkey);
      }
    }

    return { success: true };
  });

  // Whisper model management
  ipcMain.handle('get-whisper-models', () => {
    return whisperService.getAvailableModels();
  });

  ipcMain.handle('download-whisper-model', async (event, modelType) => {
    try {
      const modelPath = await whisperService.downloadModel(modelType, (progress) => {
        // Send progress updates to renderer
        if (mainWindow) {
          mainWindow.webContents.send('model-download-progress', progress);
        }
      });
      // Re-initialize with new model
      await whisperService.initialize();
      store.set('whisperModel', modelType);
      return { success: true, modelPath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('check-whisper-dependencies', async () => {
    return await whisperService.checkDependencies();
  });

  // Test a hotkey before saving (to check if it's available)
  ipcMain.handle('test-hotkey', (event, hotkey) => {
    const electronHotkey = convertToElectronHotkey(hotkey);

    // Temporarily unregister current hotkey
    globalShortcut.unregisterAll();

    // Try to register new hotkey
    const registered = globalShortcut.register(electronHotkey, () => {});

    if (registered) {
      // Unregister test hotkey and restore original
      globalShortcut.unregisterAll();
      const currentHotkey = store.get('hotkey', 'Ctrl+Shift+Space');
      registerGlobalHotkey(currentHotkey);
      return { success: true, available: true };
    } else {
      // Restore original hotkey
      const currentHotkey = store.get('hotkey', 'Ctrl+Shift+Space');
      registerGlobalHotkey(currentHotkey);
      return { success: true, available: false, error: 'Hotkey is already in use by another application' };
    }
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
      whisperModel: 'small', // Better multilingual model for Hindi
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
  WhisperLocalService = require('./services/whisperLocalService');
  OverlayWindow = require('./windows/overlayWindow');

  // Initialize services
  recorder = new AudioRecorder();
  keyboard = new KeyboardSimulator();
  whisperService = new WhisperLocalService();
  await whisperService.initialize();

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
