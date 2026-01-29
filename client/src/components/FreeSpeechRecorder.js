import React, { useState, useRef, useEffect } from 'react';
import './SpeechRecorder.css';

const FreeSpeechRecorder = ({ isRecording, setIsRecording, onTranscriptionComplete }) => {
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const streamRef = useRef(null);

  // Check if browser supports SpeechRecognition
  const getSpeechRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return null;
    }
    return new SpeechRecognition();
  };

  useEffect(() => {
    // Check browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Speech Recognition is not supported in this browser. Please use Chrome or Edge browser.');
    }

    // Monitor online/offline status
    const handleOnline = () => {
      setError(null);
    };

    const handleOffline = () => {
      if (isListening) {
        setError('Internet connection lost. Browser Speech Recognition requires internet.');
        stopRecording();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isListening]);

  useEffect(() => {
    if (isListening) {
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRecordingTime(0);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isListening]);

  const startRecording = () => {
    // Check internet connection first
    if (!navigator.onLine) {
      setError('No internet connection. Browser Speech Recognition requires internet. Please check your connection.');
      return;
    }

    const recognition = getSpeechRecognition();
    if (!recognition) {
      setError('Speech Recognition not supported. Please use Chrome or Edge browser.');
      return;
    }

    // Clear previous errors
    setError(null);
    setRetryCount(0);

    // Configure recognition
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN'; // Indian English

    recognition.onstart = () => {
      setIsListening(true);
      setIsRecording(true);
      finalTranscriptRef.current = '';
      setTranscript('');
      setError(null);
      setRetryCount(0); // Reset retry count on successful start
    };

    recognition.onresult = (event) => {
      let interimTranscript = '';
      let finalTranscript = finalTranscriptRef.current;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interimTranscript += transcript;
        }
      }

      finalTranscriptRef.current = finalTranscript;
      setTranscript(finalTranscript + interimTranscript);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      let errorMessage = 'Speech recognition error. ';
      let shouldRetry = false;
      
      if (event.error === 'no-speech') {
        errorMessage = 'No speech detected. Please speak clearly.';
        // Don't stop on no-speech, just continue listening
        return;
      } else if (event.error === 'audio-capture') {
        errorMessage = 'No microphone found. Please check your microphone.';
        setError(errorMessage);
        stopRecording();
        return;
      } else if (event.error === 'not-allowed') {
        errorMessage = 'Microphone permission denied. Please allow microphone access in browser settings.';
        setError(errorMessage);
        stopRecording();
        return;
      } else if (event.error === 'network') {
        errorMessage = 'Network error. Checking connection...';
        setError(errorMessage);
        shouldRetry = true;
      } else if (event.error === 'aborted') {
        // User stopped, don't show error
        return;
      } else {
        errorMessage = `Error: ${event.error}. Please try again.`;
        setError(errorMessage);
      }
      
      // Auto-retry for network errors (max 2 retries)
      if (shouldRetry && retryCount < 2) {
        setRetryCount(prev => prev + 1);
        setTimeout(() => {
          if (recognitionRef.current) {
            try {
              recognitionRef.current.start();
              setError(null);
            } catch (e) {
              console.error('Retry failed:', e);
              setError('Network error. Please check your internet connection and try again.');
              stopRecording();
            }
          }
        }, 2000); // Wait 2 seconds before retry
      } else if (shouldRetry) {
        setError('Network error. Please check your internet connection. You can try Premium option if you have OpenAI API key.');
        stopRecording();
      } else {
        setError(errorMessage);
        stopRecording();
      }
    };

    recognition.onend = async () => {
      setIsListening(false);
      setIsRecording(false);
      
      // Save transcription if we have text
      if (finalTranscriptRef.current.trim()) {
        try {
          // Save to database
          const response = await fetch('/api/transcriptions/free', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              text: finalTranscriptRef.current.trim(),
            }),
          });

          if (response.ok) {
            const data = await response.json();
            const transcription = {
              _id: data.transcriptionId,
              text: data.text,
              timestamp: new Date(),
            };
            onTranscriptionComplete(transcription);
          } else {
            // If save fails, still show the transcription locally
            const transcription = {
              _id: `free-${Date.now()}`,
              text: finalTranscriptRef.current.trim(),
              timestamp: new Date(),
            };
            onTranscriptionComplete(transcription);
          }
        } catch (error) {
          console.error('Error saving transcription:', error);
          // Still show transcription locally even if save fails
          const transcription = {
            _id: `free-${Date.now()}`,
            text: finalTranscriptRef.current.trim(),
            timestamp: new Date(),
          };
          onTranscriptionComplete(transcription);
        }
        
        setTranscript('');
        finalTranscriptRef.current = '';
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.error('Error stopping recognition:', e);
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setIsRecording(false);
    setRetryCount(0);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const isSupported = !!SpeechRecognition;

  return (
    <div className="speech-recorder">
      {!isSupported && (
        <div style={{ 
          background: '#ffebee', 
          padding: '15px', 
          borderRadius: '8px', 
          marginBottom: '20px',
          color: '#c62828'
        }}>
          ⚠️ Browser Speech Recognition is only supported in Chrome and Edge browsers. 
          Please use Chrome or Edge for free transcription.
        </div>
      )}

      {error && (
        <div style={{ 
          background: '#fff3cd', 
          padding: '15px', 
          borderRadius: '8px', 
          marginBottom: '20px',
          color: '#856404',
          border: '1px solid #ffc107'
        }}>
          <strong>⚠️ {error}</strong>
          {error.includes('Network') && (
            <div style={{ marginTop: '10px', fontSize: '0.9rem' }}>
              <p>💡 Tips:</p>
              <ul style={{ marginLeft: '20px', marginTop: '5px' }}>
                <li>Check your internet connection</li>
                <li>Try refreshing the page</li>
                <li>Use Premium option if you have OpenAI API key</li>
                <li>Make sure you're using Chrome or Edge browser</li>
              </ul>
            </div>
          )}
        </div>
      )}
      
      <div className="recorder-controls">
        {!isListening ? (
          <button
            className="record-button start"
            onClick={startRecording}
            disabled={!isSupported}
            style={!isSupported ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
          >
            <span className="mic-icon">🎤</span>
            Start Recording (Free)
          </button>
        ) : (
          <button
            className="record-button stop"
            onClick={stopRecording}
          >
            <span className="stop-icon">⏹</span>
            Stop Recording ({formatTime(recordingTime)})
          </button>
        )}

        {isListening && (
          <div className="processing-indicator">
            <div className="spinner"></div>
            <span>Listening... Speak now (Free Browser API)</span>
            {retryCount > 0 && (
              <span style={{ marginLeft: '10px', fontSize: '0.9rem', color: '#ff9800' }}>
                Retrying... ({retryCount}/2)
              </span>
            )}
          </div>
        )}

        {!navigator.onLine && (
          <div style={{
            marginTop: '15px',
            padding: '10px',
            background: '#ffebee',
            borderRadius: '8px',
            color: '#c62828',
            fontSize: '0.9rem'
          }}>
            ⚠️ No internet connection. Browser Speech Recognition requires internet.
          </div>
        )}

        {transcript && (
          <div style={{
            marginTop: '20px',
            padding: '15px',
            background: '#f5f5f5',
            borderRadius: '8px',
            maxHeight: '200px',
            overflowY: 'auto',
            textAlign: 'left'
          }}>
            <strong>Live Transcript:</strong>
            <p style={{ marginTop: '10px', color: '#333' }}>{transcript}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default FreeSpeechRecorder;

