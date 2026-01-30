const { clipboard } = require('electron');

class KeyboardSimulator {
  constructor() {
    // We'll use clipboard-based approach which is more reliable on Windows
    this.delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  }

  async typeText(text, useClipboard = true) {
    try {
      if (!text || text.trim().length === 0) {
        return { success: false, error: 'Empty text' };
      }

      if (useClipboard) {
        return await this.typeViaClipboard(text);
      } else {
        // For direct typing, we would need robotjs or nut.js
        // For MVP, we use clipboard approach
        return await this.typeViaClipboard(text);
      }
    } catch (error) {
      console.error('Keyboard simulation error:', error);
      return { success: false, error: error.message };
    }
  }

  async typeViaClipboard(text) {
    try {
      // Save current clipboard content
      const previousClipboard = clipboard.readText();

      // Set new text to clipboard
      clipboard.writeText(text);

      // Small delay to ensure clipboard is updated
      await this.delay(100);

      // Simulate Ctrl+V using PowerShell
      // This is a Windows-specific approach
      const { exec } = require('child_process');

      return new Promise((resolve) => {
        // Use PowerShell to send Ctrl+V
        const psScript = `
          Add-Type -AssemblyName System.Windows.Forms
          [System.Windows.Forms.SendKeys]::SendWait("^v")
        `;

        exec(`powershell -Command "${psScript.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`, (error) => {
          if (error) {
            console.error('SendKeys error:', error);
            // Even if there's an error, the text is in clipboard
            resolve({ success: true, method: 'clipboard-only', note: 'Text copied to clipboard. Press Ctrl+V to paste.' });
          } else {
            // Restore previous clipboard after a delay
            setTimeout(() => {
              if (previousClipboard) {
                clipboard.writeText(previousClipboard);
              }
            }, 1000);

            resolve({ success: true, method: 'clipboard-paste' });
          }
        });
      });
    } catch (error) {
      console.error('Clipboard paste error:', error);
      return { success: false, error: error.message };
    }
  }

  // Alternative method using node-key-sender if available
  async typeDirectly(text) {
    try {
      // This would require additional native modules
      // For now, fallback to clipboard
      return await this.typeViaClipboard(text);
    } catch (error) {
      console.error('Direct typing error:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = KeyboardSimulator;
