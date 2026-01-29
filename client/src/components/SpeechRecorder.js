import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import './SpeechRecorder.css';

const SpeechRecorder = ({ isRecording, setIsRecording, onTranscriptionComplete, provider = 'openai' }) => {
  const [audioBlob, setAudioBlob] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    if (isRecording) {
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
  }, [isRecording]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(audioBlob);
        await processAudio(audioBlob);

        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      let errorMessage = 'Error accessing microphone. ';

      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage += 'Please allow microphone access in your browser settings.';
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage += 'No microphone found. Please connect a microphone.';
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage += 'Microphone is already in use by another application.';
      } else {
        errorMessage += 'Please check your browser permissions and try again.';
      }

      alert(errorMessage);
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processAudio = async (blob) => {
    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append('audio', blob, 'recording.webm');

      const response = await axios.post(`/api/transcribe?provider=${provider}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 120000,
      });

      if (response.data.success) {
        onTranscriptionComplete({
          _id: response.data.transcriptionId,
          text: response.data.text,
          timestamp: new Date(),
        });
      } else {
        throw new Error(response.data.message || 'Transcription failed');
      }
    } catch (error) {
      console.error('Error transcribing audio:', error);
      let errorMessage = 'Error transcribing audio. Please try again.';

      if (error.response) {
        errorMessage = error.response.data?.message || error.response.data?.error || errorMessage;
      } else if (error.request) {
        errorMessage = 'No response from server. Please check your connection.';
      } else if (error.code === 'ECONNABORTED') {
        errorMessage = 'Request timeout. The audio file might be too large.';
      }

      alert(errorMessage);
    } finally {
      setIsProcessing(false);
      setAudioBlob(null);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getProviderName = () => {
    return provider === 'assemblyai' ? 'AssemblyAI' : 'OpenAI Whisper';
  };

  return (
    <div className="speech-recorder">
      <div className="recorder-controls">
        {/* Status Badge */}
        {!isProcessing && (
          <div className={`status-badge ${isRecording ? 'recording' : 'ready'}`}>
            <span className="status-dot"></span>
            {isRecording ? 'Recording...' : 'Ready to record'}
          </div>
        )}

        {/* Record Button */}
        {!isRecording ? (
          <button
            className="record-button start"
            onClick={startRecording}
            disabled={isProcessing}
          >
            <span className="mic-icon">🎙️</span>
            <span className="button-text">Start Recording</span>
          </button>
        ) : (
          <button
            className="record-button stop"
            onClick={stopRecording}
          >
            {isRecording && <div className="recording-ring"></div>}
            <span className="stop-icon">⏹️</span>
            <span className="button-text">Stop Recording</span>
            <span className="timer">{formatTime(recordingTime)}</span>
          </button>
        )}

        {/* Waveform Animation (when recording) */}
        {isRecording && (
          <div className="waveform">
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
            <div className="waveform-bar"></div>
          </div>
        )}

        {/* Processing Indicator */}
        {isProcessing && (
          <div className="processing-indicator">
            <div className="spinner"></div>
            <span>Processing with {getProviderName()}...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default SpeechRecorder;
