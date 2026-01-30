const { BrowserWindow, screen } = require('electron');
const path = require('path');

class OverlayWindow {
  constructor() {
    this.window = null;
  }

  create() {
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.workAreaSize;

    this.window = new BrowserWindow({
      width: 200,
      height: 70,
      x: width - 220,
      y: height - 90,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      focusable: false,
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false
      }
    });

    // Load inline HTML for overlay
    this.window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(this.getOverlayHTML())}`);

    // Make window click-through
    this.window.setIgnoreMouseEvents(true, { forward: true });
  }

  getOverlayHTML() {
    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: transparent;
      overflow: hidden;
    }
    .container {
      background: rgba(0, 0, 0, 0.85);
      border-radius: 12px;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      gap: 12px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .recording-indicator {
      width: 14px;
      height: 14px;
      background: #ff4444;
      border-radius: 50%;
      animation: pulse 1.5s ease-in-out infinite;
      box-shadow: 0 0 10px rgba(255, 68, 68, 0.5);
    }
    @keyframes pulse {
      0%, 100% {
        opacity: 1;
        transform: scale(1);
      }
      50% {
        opacity: 0.6;
        transform: scale(0.9);
      }
    }
    .content {
      color: white;
    }
    .text {
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 2px;
    }
    .timer {
      font-size: 11px;
      opacity: 0.7;
      font-variant-numeric: tabular-nums;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="recording-indicator"></div>
    <div class="content">
      <div class="text">Recording...</div>
      <div class="timer" id="timer">00:00</div>
    </div>
  </div>
  <script>
    let seconds = 0;
    const timerEl = document.getElementById('timer');

    setInterval(() => {
      seconds++;
      const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
      const secs = (seconds % 60).toString().padStart(2, '0');
      timerEl.textContent = mins + ':' + secs;
    }, 1000);
  </script>
</body>
</html>
    `;
  }

  show() {
    if (this.window) {
      // Reset timer by reloading
      this.window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(this.getOverlayHTML())}`);
      this.window.show();
    }
  }

  hide() {
    if (this.window) {
      this.window.hide();
    }
  }

  destroy() {
    if (this.window) {
      this.window.destroy();
      this.window = null;
    }
  }
}

module.exports = OverlayWindow;
