import React, { useState, useEffect } from 'react';
import './Settings.css';

function Settings() {
  const [settings, setSettings] = useState({
    openaiApiKey: '',
    hotkey: 'Ctrl+Shift+Space',
    autoType: true,
    useClipboard: true,
  });
  const [saved, setSaved] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const loaded = await window.electronAPI?.getSettings();
      if (loaded) {
        setSettings(loaded);
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const handleSave = async () => {
    try {
      await window.electronAPI?.saveSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  const handleChange = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  return (
    <div className="settings">
      <h2>Settings</h2>

      <div className="settings-section">
        <h3>API Configuration</h3>

        <div className="setting-item">
          <label>OpenAI API Key</label>
          <div className="api-key-input">
            <input
              type={showApiKey ? 'text' : 'password'}
              value={settings.openaiApiKey}
              onChange={(e) => handleChange('openaiApiKey', e.target.value)}
              placeholder="sk-..."
            />
            <button
              className="toggle-visibility"
              onClick={() => setShowApiKey(!showApiKey)}
            >
              {showApiKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <span className="hint">
            Get your API key from{' '}
            <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">
              platform.openai.com
            </a>
          </span>
        </div>
      </div>

      <div className="settings-section">
        <h3>Dictation Settings</h3>

        <div className="setting-item">
          <label>Global Hotkey</label>
          <input
            type="text"
            value={settings.hotkey}
            readOnly
            className="hotkey-display"
          />
          <span className="hint">
            Press this key combination anywhere to start/stop dictation
          </span>
        </div>

        <div className="setting-item checkbox">
          <label>
            <input
              type="checkbox"
              checked={settings.autoType}
              onChange={(e) => handleChange('autoType', e.target.checked)}
            />
            <span className="checkbox-label">Auto-type transcription at cursor</span>
          </label>
          <span className="hint">
            Automatically type the transcribed text wherever your cursor is
          </span>
        </div>

        <div className="setting-item checkbox">
          <label>
            <input
              type="checkbox"
              checked={settings.useClipboard}
              onChange={(e) => handleChange('useClipboard', e.target.checked)}
            />
            <span className="checkbox-label">Use clipboard for pasting</span>
          </label>
          <span className="hint">
            Paste text using Ctrl+V (more reliable than direct typing)
          </span>
        </div>
      </div>

      <div className="settings-actions">
        <button
          className={`save-button ${saved ? 'saved' : ''}`}
          onClick={handleSave}
        >
          {saved ? 'Saved!' : 'Save Settings'}
        </button>
      </div>

      <div className="settings-section info-section">
        <h3>How to Use</h3>
        <ol>
          <li>Add your OpenAI API key above</li>
          <li>Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> in any app</li>
          <li>Speak your text</li>
          <li>Press the hotkey again to stop and transcribe</li>
          <li>Text will be typed at your cursor position</li>
        </ol>
      </div>
    </div>
  );
}

export default Settings;
