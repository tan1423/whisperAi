import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import Settings from './components/Settings';
import History from './components/History';

function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastTranscription, setLastTranscription] = useState(null);
  const [error, setError] = useState(null);
  const [hotkey, setHotkey] = useState('Ctrl+Shift+Space');

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const streamRef = useRef(null);

  // Load settings to get current hotkey
  useEffect(() => {
    const loadHotkey = async () => {
      try {
        const settings = await window.electronAPI?.getSettings();
        if (settings?.hotkey) {
          setHotkey(settings.hotkey);
        }
      } catch (err) {
        console.error('Failed to load hotkey:', err);
      }
    };
    loadHotkey();
  }, [activeTab]); // Reload when switching tabs (in case settings changed)

  // Audio recording functions
  const startAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });

      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      console.log('Audio recording started');
    } catch (err) {
      console.error('Error starting audio recording:', err);
      setError('Microphone access denied. Please allow microphone access.');
    }
  };

  const stopAudioRecording = async () => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current) {
        resolve(null);
        return;
      }

      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const arrayBuffer = await audioBlob.arrayBuffer();
        const uint8Array = new Uint8Array(arrayBuffer);

        // Stop stream tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
        }

        console.log('Audio recording stopped, size:', uint8Array.length);
        resolve(Array.from(uint8Array));
      };

      mediaRecorderRef.current.stop();
    });
  };

  useEffect(() => {
    // Listen for recording state changes (from global hotkey)
    const unsubscribeRecording = window.electronAPI?.onRecordingState(async (data) => {
      setIsRecording(data.recording);
      setIsProcessing(data.processing || false);

      // Handle commands from main process
      if (data.command === 'start') {
        await startAudioRecording();
      } else if (data.command === 'stop') {
        const audioData = await stopAudioRecording();
        if (audioData && audioData.length > 0) {
          try {
            const result = await window.electronAPI.sendAudioData(audioData);
            if (result.text) {
              setLastTranscription(result.text);
            }
          } catch (err) {
            setError(err.message || 'Transcription failed');
            setTimeout(() => setError(null), 5000);
          }
        }
        setIsProcessing(false);
      }
    });

    // Listen for transcription complete
    const unsubscribeTranscription = window.electronAPI?.onTranscriptionComplete((data) => {
      setLastTranscription(data.text);
      setError(null);
    });

    // Listen for errors
    const unsubscribeError = window.electronAPI?.onError((data) => {
      setError(data.message);
      setTimeout(() => setError(null), 5000);
    });

    return () => {
      unsubscribeRecording?.();
      unsubscribeTranscription?.();
      unsubscribeError?.();
    };
  }, []);

  const handleToggleRecording = async () => {
    if (isRecording) {
      // Stop recording
      setIsRecording(false);
      setIsProcessing(true);
      const audioData = await stopAudioRecording();
      if (audioData && audioData.length > 0) {
        try {
          const result = await window.electronAPI.sendAudioData(audioData);
          if (result.text) {
            setLastTranscription(result.text);
          }
        } catch (err) {
          setError(err.message || 'Transcription failed');
          setTimeout(() => setError(null), 5000);
        }
      }
      setIsProcessing(false);
    } else {
      // Start recording
      setIsRecording(true);
      await startAudioRecording();
    }

    // Also notify main process (for tray/overlay sync)
    window.electronAPI?.toggleRecording();
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'settings':
        return <Settings />;
      case 'history':
        return <History />;
      default:
        return (
          <div className="home-content">
            <div className="logo-section">
              <div className="logo">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2C10.3431 2 9 3.34315 9 5V12C9 13.6569 10.3431 15 12 15C13.6569 15 15 13.6569 15 12V5C15 3.34315 13.6569 2 12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M19 10V12C19 15.866 15.866 19 12 19C8.13401 19 5 15.866 5 12V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M12 19V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M8 22H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h1>WhisperFlow</h1>
              <p className="tagline">Global Dictation Powered by OpenAI Whisper</p>
            </div>

            <div className="status-section">
              {error && (
                <div className="error-message">
                  {error}
                </div>
              )}

              {isProcessing ? (
                <div className="status processing">
                  <div className="spinner"></div>
                  <span>Processing transcription...</span>
                </div>
              ) : isRecording ? (
                <div className="status recording">
                  <div className="recording-dot"></div>
                  <span>Recording...</span>
                </div>
              ) : (
                <div className="status idle">
                  <span>Ready to dictate</span>
                </div>
              )}
            </div>

            <button
              className={`record-button ${isRecording ? 'recording' : ''} ${isProcessing ? 'processing' : ''}`}
              onClick={handleToggleRecording}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <span>Processing...</span>
              ) : isRecording ? (
                <span>Stop Recording</span>
              ) : (
                <span>Start Recording</span>
              )}
            </button>

            <div className="hotkey-hint">
              Press {hotkey.split('+').map((key, i) => (
                <span key={i}>
                  {i > 0 && ' + '}
                  <kbd>{key}</kbd>
                </span>
              ))} anywhere to dictate
            </div>

            {lastTranscription && (
              <div className="last-transcription">
                <h3>Last Transcription</h3>
                <p>{lastTranscription}</p>
                <button
                  className="copy-button"
                  onClick={() => window.electronAPI?.copyToClipboard(lastTranscription)}
                >
                  Copy to Clipboard
                </button>
              </div>
            )}
          </div>
        );
    }
  };

  return (
    <div className="app">
      <nav className="nav">
        <button
          className={`nav-button ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => setActiveTab('home')}
        >
          Home
        </button>
        <button
          className={`nav-button ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          History
        </button>
        <button
          className={`nav-button ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          Settings
        </button>
      </nav>

      <main className="main-content">
        {renderContent()}
      </main>

      <footer className="footer">
        <button className="minimize-button" onClick={() => window.electronAPI?.minimizeToTray()}>
          Minimize to Tray
        </button>
      </footer>
    </div>
  );
}

export default App;
