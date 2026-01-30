const fs = require('fs');
const path = require('path');
const os = require('os');

// Transformers.js for running Whisper locally (pure JavaScript, no external binaries needed)
let pipeline = null;
let transcriber = null;

class WhisperLocalService {
  constructor() {
    this.modelId = 'Xenova/whisper-base.en';
    this.initialized = false;
    this.initializing = false;
  }

  async initialize() {
    if (this.initialized || this.initializing) return this.initialized;

    this.initializing = true;
    try {
      console.log('Loading Whisper model (this may take a moment on first run)...');

      // Dynamic import for ES module
      const { pipeline: pipelineFn } = await import('@xenova/transformers');
      pipeline = pipelineFn;

      // Create transcription pipeline
      transcriber = await pipeline('automatic-speech-recognition', this.modelId, {
        quantized: true, // Use quantized model for faster loading
      });

      this.initialized = true;
      console.log('Whisper Local Service initialized successfully');
      console.log('Model:', this.modelId);
      return true;
    } catch (error) {
      console.error('Failed to initialize Whisper:', error);
      this.initializing = false;
      return false;
    }
  }

  async transcribeAudio(audioBuffer, filename = 'recording.webm', mimeType = 'audio/webm') {
    if (!this.initialized) {
      const initResult = await this.initialize();
      if (!initResult) {
        throw new Error('Whisper model not loaded. Please wait for initialization.');
      }
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('Audio buffer is empty');
    }

    let tempFilePath = null;

    try {
      // Save audio buffer to temp file
      const tempDir = os.tmpdir();
      const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
      const ext = filename.split('.').pop() || 'webm';
      tempFilePath = path.join(tempDir, `whisper-input-${uniqueId}.${ext}`);
      fs.writeFileSync(tempFilePath, audioBuffer);

      console.log(`Transcribing audio: ${audioBuffer.length} bytes`);

      // Transcribe using transformers.js
      const result = await transcriber(tempFilePath, {
        chunk_length_s: 30,
        stride_length_s: 5,
        language: 'english',
        task: 'transcribe',
      });

      const text = result.text.trim();
      console.log('Transcription successful:', text.substring(0, 50) + (text.length > 50 ? '...' : ''));

      return text;

    } catch (error) {
      console.error('Transcription error:', error);
      throw new Error(`Failed to transcribe audio: ${error.message}`);
    } finally {
      // Cleanup temp file
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch (e) {}
      }
    }
  }

  async setModel(modelType) {
    const modelMap = {
      'tiny.en': 'Xenova/whisper-tiny.en',
      'tiny': 'Xenova/whisper-tiny',
      'base.en': 'Xenova/whisper-base.en',
      'base': 'Xenova/whisper-base',
      'small.en': 'Xenova/whisper-small.en',
      'small': 'Xenova/whisper-small',
      'medium.en': 'Xenova/whisper-medium.en',
      'medium': 'Xenova/whisper-medium',
    };

    const newModelId = modelMap[modelType];
    if (!newModelId) {
      throw new Error(`Unknown model type: ${modelType}. Available: ${Object.keys(modelMap).join(', ')}`);
    }

    if (newModelId !== this.modelId) {
      this.modelId = newModelId;
      this.initialized = false;
      transcriber = null;
      await this.initialize();
    }
  }

  getAvailableModels() {
    return [
      { id: 'tiny.en', name: 'Tiny (English)', size: '~40 MB', speed: 'Fastest', quality: 'Basic' },
      { id: 'tiny', name: 'Tiny (Multilingual)', size: '~40 MB', speed: 'Fastest', quality: 'Basic' },
      { id: 'base.en', name: 'Base (English)', size: '~75 MB', speed: 'Fast', quality: 'Good' },
      { id: 'base', name: 'Base (Multilingual)', size: '~75 MB', speed: 'Fast', quality: 'Good' },
      { id: 'small.en', name: 'Small (English)', size: '~250 MB', speed: 'Medium', quality: 'Better' },
      { id: 'small', name: 'Small (Multilingual)', size: '~250 MB', speed: 'Medium', quality: 'Better' },
    ];
  }

  async checkDependencies() {
    return {
      transformers: true, // Always available since it's a npm package
      model: this.initialized,
      ffmpeg: false, // Not required with transformers.js
      whisper: false, // Not required with transformers.js
    };
  }
}

module.exports = new WhisperLocalService();
