const { Tray, Menu, nativeImage, app } = require('electron');
const path = require('path');

class TrayManager {
  constructor(mainWindow, onToggleRecording) {
    this.mainWindow = mainWindow;
    this.onToggleRecording = onToggleRecording;
    this.isRecording = false;
    this.tray = null;
    this.hotkey = 'Ctrl+Shift+Space';
  }

  create() {
    // Create tray icon
    const iconPath = path.join(__dirname, '../assets/icons/icon.png');
    let trayIcon;

    try {
      trayIcon = nativeImage.createFromPath(iconPath);
      if (trayIcon.isEmpty()) {
        // Fallback: create a simple colored icon
        trayIcon = this.createDefaultIcon();
      }
    } catch (error) {
      trayIcon = this.createDefaultIcon();
    }

    this.tray = new Tray(trayIcon.resize({ width: 16, height: 16 }));
    this.tray.setToolTip(`WhisperFlow - Press ${this.hotkey} to dictate`);
    this.updateContextMenu();

    // Show window on tray click
    this.tray.on('click', () => {
      if (this.mainWindow) {
        if (this.mainWindow.isVisible()) {
          this.mainWindow.hide();
        } else {
          this.mainWindow.show();
          this.mainWindow.focus();
        }
      }
    });
  }

  createDefaultIcon() {
    // Create a simple 16x16 icon
    const size = 16;
    const canvas = Buffer.alloc(size * size * 4);

    // Fill with a blue color
    for (let i = 0; i < size * size; i++) {
      canvas[i * 4] = 66;      // R
      canvas[i * 4 + 1] = 133; // G
      canvas[i * 4 + 2] = 244; // B
      canvas[i * 4 + 3] = 255; // A
    }

    return nativeImage.createFromBuffer(canvas, { width: size, height: size });
  }

  updateContextMenu() {
    const contextMenu = Menu.buildFromTemplate([
      {
        label: this.isRecording ? '⏹ Stop Recording' : '🎙 Start Recording',
        click: () => this.onToggleRecording()
      },
      { type: 'separator' },
      {
        label: '⚙️ Settings',
        click: () => {
          if (this.mainWindow) {
            this.mainWindow.show();
            this.mainWindow.focus();
          }
        }
      },
      { type: 'separator' },
      {
        label: '❌ Quit',
        click: () => {
          app.isQuitting = true;
          app.quit();
        }
      }
    ]);

    this.tray.setContextMenu(contextMenu);
  }

  setRecordingState(isRecording) {
    this.isRecording = isRecording;

    // Update tooltip
    if (isRecording) {
      this.tray.setToolTip('WhisperFlow - Recording...');
    } else {
      this.tray.setToolTip(`WhisperFlow - Press ${this.hotkey} to dictate`);
    }

    // Update context menu
    this.updateContextMenu();

    // Try to change icon color (create red icon when recording)
    if (isRecording) {
      const recordingIcon = this.createRecordingIcon();
      this.tray.setImage(recordingIcon.resize({ width: 16, height: 16 }));
    } else {
      const iconPath = path.join(__dirname, '../assets/icons/icon.png');
      try {
        const normalIcon = nativeImage.createFromPath(iconPath);
        if (!normalIcon.isEmpty()) {
          this.tray.setImage(normalIcon.resize({ width: 16, height: 16 }));
        } else {
          this.tray.setImage(this.createDefaultIcon().resize({ width: 16, height: 16 }));
        }
      } catch {
        this.tray.setImage(this.createDefaultIcon().resize({ width: 16, height: 16 }));
      }
    }
  }

  createRecordingIcon() {
    // Create a red icon for recording state
    const size = 16;
    const canvas = Buffer.alloc(size * size * 4);

    for (let i = 0; i < size * size; i++) {
      canvas[i * 4] = 244;     // R
      canvas[i * 4 + 1] = 67;  // G
      canvas[i * 4 + 2] = 54;  // B
      canvas[i * 4 + 3] = 255; // A
    }

    return nativeImage.createFromBuffer(canvas, { width: size, height: size });
  }

  updateHotkey(hotkey) {
    this.hotkey = hotkey;
    // Update tooltip with new hotkey
    if (!this.isRecording) {
      this.tray.setToolTip(`WhisperFlow - Press ${this.hotkey} to dictate`);
    }
  }

  destroy() {
    if (this.tray) {
      this.tray.destroy();
    }
  }
}

module.exports = TrayManager;
