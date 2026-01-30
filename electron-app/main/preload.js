const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Recording controls
  toggleRecording: () => ipcRenderer.invoke('toggle-recording'),
  getRecordingState: () => ipcRenderer.invoke('get-recording-state'),
  sendAudioData: (audioData) => ipcRenderer.invoke('audio-data', audioData),

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  testHotkey: (hotkey) => ipcRenderer.invoke('test-hotkey', hotkey),

  // History
  getHistory: () => ipcRenderer.invoke('get-history'),
  clearHistory: () => ipcRenderer.invoke('clear-history'),
  deleteHistoryItem: (id) => ipcRenderer.invoke('delete-history-item', id),
  copyToClipboard: (text) => ipcRenderer.invoke('copy-to-clipboard', text),

  // Window controls
  minimizeToTray: () => ipcRenderer.invoke('minimize-to-tray'),
  quit: () => ipcRenderer.invoke('quit'),

  // Event listeners
  onRecordingState: (callback) => {
    ipcRenderer.on('recording-state', (event, data) => callback(data));
    return () => ipcRenderer.removeListener('recording-state', callback);
  },
  onTranscriptionComplete: (callback) => {
    ipcRenderer.on('transcription-complete', (event, data) => callback(data));
    return () => ipcRenderer.removeListener('transcription-complete', callback);
  },
  onError: (callback) => {
    ipcRenderer.on('error', (event, data) => callback(data));
    return () => ipcRenderer.removeListener('error', callback);
  },
});
