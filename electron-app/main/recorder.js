const { desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

class AudioRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.isRecording = false;
    this.stream = null;
  }

  async start() {
    return new Promise(async (resolve, reject) => {
      try {
        this.audioChunks = [];
        this.isRecording = true;

        // For Electron, we use a different approach
        // We'll create a hidden renderer to capture audio
        // For now, we use a simpler approach with navigator.mediaDevices

        // Note: In Electron main process, we don't have direct access to mediaDevices
        // This will be handled through IPC with the renderer process
        // For the MVP, we'll use a file-based approach with external recorder

        console.log('Audio recording started (waiting for audio data)');
        resolve();
      } catch (error) {
        this.isRecording = false;
        reject(error);
      }
    });
  }

  async stop() {
    return new Promise((resolve) => {
      this.isRecording = false;

      // If we have audio chunks, combine them
      if (this.audioChunks.length > 0) {
        const audioBuffer = Buffer.concat(this.audioChunks);
        const tempPath = path.join(os.tmpdir(), `whisperflow-${Date.now()}.webm`);

        fs.writeFileSync(tempPath, audioBuffer);

        resolve({
          buffer: audioBuffer,
          tempPath: tempPath,
          filename: 'recording.webm'
        });
      } else {
        // Return empty result
        resolve({
          buffer: Buffer.alloc(0),
          tempPath: null,
          filename: 'recording.webm'
        });
      }
    });
  }

  addAudioChunk(chunk) {
    if (this.isRecording) {
      this.audioChunks.push(Buffer.from(chunk));
    }
  }

  getRecordingState() {
    return this.isRecording;
  }
}

module.exports = AudioRecorder;
