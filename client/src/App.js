import React, { useState, useEffect } from 'react';
import './App.css';
import SpeechRecorder from './components/SpeechRecorder';
import FreeSpeechRecorder from './components/FreeSpeechRecorder';
import TranscriptionList from './components/TranscriptionList';

function App() {
  const [transcriptions, setTranscriptions] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [apiProvider, setApiProvider] = useState('free');

  useEffect(() => {
    fetchTranscriptions();
  }, []);

  const fetchTranscriptions = async () => {
    try {
      const response = await fetch('/api/transcriptions');
      const data = await response.json();
      setTranscriptions(data);
    } catch (error) {
      console.error('Error fetching transcriptions:', error);
    }
  };

  const handleTranscriptionComplete = (newTranscription) => {
    setTranscriptions([newTranscription, ...transcriptions]);
  };

  const handleDeleteTranscription = async (id) => {
    try {
      await fetch(`/api/transcriptions/${id}`, {
        method: 'DELETE',
      });
      setTranscriptions(transcriptions.filter(t => t._id !== id));
    } catch (error) {
      console.error('Error deleting transcription:', error);
    }
  };

  return (
    <div className="App">
      <div className="container">
        {/* Premium Header */}
        <header className="header">
          <div className="logo-container">
            <span className="logo-icon">🎙️</span>
          </div>
          <h1>WhisperFlow</h1>
          <p>Premium Speech-to-Text Transcription</p>
        </header>

        {/* Provider Selection Card */}
        <div className="provider-card">
          <h3>Select Transcription Engine</h3>
          <div className="provider-buttons">
            <button
              onClick={() => setApiProvider('free')}
              className={`provider-btn free ${apiProvider === 'free' ? 'active' : ''}`}
            >
              <span className="provider-btn-icon">🆓</span>
              <span className="provider-btn-text">
                <span className="provider-btn-label">Browser API</span>
                <span className="provider-btn-sublabel">Free & Instant</span>
              </span>
            </button>
            <button
              onClick={() => setApiProvider('assemblyai')}
              className={`provider-btn assemblyai ${apiProvider === 'assemblyai' ? 'active' : ''}`}
            >
              <span className="provider-btn-icon">🎯</span>
              <span className="provider-btn-text">
                <span className="provider-btn-label">AssemblyAI</span>
                <span className="provider-btn-sublabel">5hr Free/Month</span>
              </span>
            </button>
            <button
              onClick={() => setApiProvider('openai')}
              className={`provider-btn openai ${apiProvider === 'openai' ? 'active' : ''}`}
            >
              <span className="provider-btn-icon">✨</span>
              <span className="provider-btn-text">
                <span className="provider-btn-label">OpenAI Whisper</span>
                <span className="provider-btn-sublabel">Best Accuracy</span>
              </span>
            </button>
          </div>

          {/* Provider Info */}
          <div className={`provider-info ${apiProvider}`}>
            {apiProvider === 'free' && '✅ No API key required • Works in Chrome & Edge • Real-time transcription'}
            {apiProvider === 'assemblyai' && '🎯 High accuracy • 5 hours free monthly • Requires API key'}
            {apiProvider === 'openai' && '✨ Industry-leading accuracy • Best for accents • Requires API credits'}
          </div>
        </div>

        {/* Recorder Section */}
        <div className="recorder-section">
          {apiProvider === 'free' ? (
            <FreeSpeechRecorder
              isRecording={isRecording}
              setIsRecording={setIsRecording}
              onTranscriptionComplete={handleTranscriptionComplete}
            />
          ) : (
            <SpeechRecorder
              isRecording={isRecording}
              setIsRecording={setIsRecording}
              onTranscriptionComplete={handleTranscriptionComplete}
              provider={apiProvider}
            />
          )}
        </div>

        {/* Transcriptions Section */}
        <div className="transcriptions-section">
          <TranscriptionList
            transcriptions={transcriptions}
            onDelete={handleDeleteTranscription}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
