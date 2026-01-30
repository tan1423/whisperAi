import React, { useState, useEffect, useCallback } from 'react';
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
  const [isRecordingHotkey, setIsRecordingHotkey] = useState(false);
  const [hotkeyError, setHotkeyError] = useState('');

  useEffect(() => {
    loadSettings();
  }, []);

  // Handle hotkey recording
  const handleHotkeyCapture = useCallback((e) => {
    if (!isRecordingHotkey) return;

    e.preventDefault();
    e.stopPropagation();

    // Ignore single modifier keys
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
      return;
    }

    // Build the hotkey string
    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');

    // Get the key name
    let key = e.key;
    if (key === ' ') key = 'Space';
    else if (key.length === 1) key = key.toUpperCase();

    parts.push(key);

    const newHotkey = parts.join('+');

    // Require at least one modifier
    if (!e.ctrlKey && !e.shiftKey && !e.altKey) {
      setHotkeyError('Hotkey must include Ctrl, Shift, or Alt');
      return;
    }

    // Test if hotkey is available
    testAndSetHotkey(newHotkey);
  }, [isRecordingHotkey]);

  const testAndSetHotkey = async (newHotkey) => {
    try {
      const result = await window.electronAPI?.testHotkey(newHotkey);
      if (result?.available) {
        handleChange('hotkey', newHotkey);
        setHotkeyError('');
        setIsRecordingHotkey(false);
      } else {
        setHotkeyError(result?.error || 'Hotkey unavailable');
      }
    } catch (error) {
      setHotkeyError('Failed to test hotkey');
    }
  };

  useEffect(() => {
    if (isRecordingHotkey) {
      window.addEventListener('keydown', handleHotkeyCapture);
      return () => window.removeEventListener('keydown', handleHotkeyCapture);
    }
  }, [isRecordingHotkey, handleHotkeyCapture]);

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
          <div className="hotkey-input-wrapper">
            <input
              type="text"
              value={isRecordingHotkey ? 'Press new hotkey...' : settings.hotkey}
              readOnly
              className={`hotkey-display ${isRecordingHotkey ? 'recording' : ''}`}
            />
            <button
              className={`hotkey-change-btn ${isRecordingHotkey ? 'cancel' : ''}`}
              onClick={() => {
                setIsRecordingHotkey(!isRecordingHotkey);
                setHotkeyError('');
              }}
            >
              {isRecordingHotkey ? 'Cancel' : 'Change'}
            </button>
          </div>
          {hotkeyError && <span className="hotkey-error">{hotkeyError}</span>}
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
          <li>Press {settings.hotkey.split('+').map((key, i) => (
            <span key={i}>{i > 0 && '+'}<kbd>{key}</kbd></span>
          ))} in any app</li>
          <li>Speak your text</li>
          <li>Press the hotkey again to stop and transcribe</li>
          <li>Text will be typed at your cursor position</li>
        </ol>
      </div>
    </div>
  );
}

export default Settings;
