const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

// FFmpeg for audio conversion
const ffmpegPath = require('ffmpeg-static');

// Transformers.js for running Whisper locally
let pipeline = null;
let transcriber = null;

class WhisperLocalService {
  constructor() {
    this.modelId = 'Xenova/whisper-small'; // Better multilingual model for Hindi translation
    this.initialized = false;
    this.initializing = false;
  }

  async initialize() {
    if (this.initialized) return true;
    if (this.initializing) {
      // Wait for initialization to complete
      while (this.initializing) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return this.initialized;
    }

    this.initializing = true;
    try {
      console.log('Loading Whisper model (this may take a moment on first run)...');
      console.log('Model:', this.modelId);

      // Dynamic import for ES module
      const { pipeline: pipelineFn } = await import('@xenova/transformers');
      pipeline = pipelineFn;

      // Create transcription pipeline
      transcriber = await pipeline('automatic-speech-recognition', this.modelId, {
        quantized: true,
      });

      this.initialized = true;
      this.initializing = false;
      console.log('Whisper Local Service initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize Whisper:', error);
      this.initializing = false;
      return false;
    }
  }

  // Convert webm/any audio to WAV 16kHz mono PCM
  convertToWav(inputPath, outputPath) {
    try {
      const command = `"${ffmpegPath}" -i "${inputPath}" -ar 16000 -ac 1 -c:a pcm_s16le -y "${outputPath}"`;
      execSync(command, { stdio: 'pipe' });
      return true;
    } catch (error) {
      console.error('FFmpeg conversion error:', error.message);
      throw new Error('Failed to convert audio format');
    }
  }

  // Read WAV file and return Float32Array for Whisper
  readWavAsFloat32(wavPath) {
    const buffer = fs.readFileSync(wavPath);

    // Parse WAV header
    // WAV format: RIFF header (44 bytes) + PCM data
    const dataOffset = 44; // Standard WAV header size
    const pcmData = buffer.subarray(dataOffset);

    // Convert 16-bit PCM to Float32
    const samples = new Float32Array(pcmData.length / 2);
    for (let i = 0; i < samples.length; i++) {
      // Read 16-bit signed integer (little-endian)
      const sample = pcmData.readInt16LE(i * 2);
      // Normalize to [-1, 1]
      samples[i] = sample / 32768.0;
    }

    return samples;
  }

  async transcribe(audioBuffer, filename = 'recording.webm') {
    if (!this.initialized) {
      const initResult = await this.initialize();
      if (!initResult) {
        throw new Error('Whisper model not loaded. Please wait for initialization.');
      }
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('No audio data to transcribe');
    }

    let tempInputPath = null;
    let tempWavPath = null;

    try {
      const tempDir = os.tmpdir();
      const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

      // Save input audio
      const ext = filename.split('.').pop() || 'webm';
      tempInputPath = path.join(tempDir, `whisper-input-${uniqueId}.${ext}`);
      fs.writeFileSync(tempInputPath, audioBuffer);

      // Convert to WAV
      tempWavPath = path.join(tempDir, `whisper-input-${uniqueId}.wav`);
      console.log('Converting audio to WAV format...');
      this.convertToWav(tempInputPath, tempWavPath);

      // Read WAV as Float32Array
      console.log('Reading audio samples...');
      const audioSamples = this.readWavAsFloat32(tempWavPath);
      console.log(`Audio samples: ${audioSamples.length} (${(audioSamples.length / 16000).toFixed(1)}s)`);

      // Transcribe using transformers.js with raw audio data
      console.log('Transcribing...');
      const result = await transcriber(audioSamples, {
        chunk_length_s: 30,
        stride_length_s: 5,
        task: 'translate', // Translate any language to English
        return_timestamps: false,
      });

      const text = result.text.trim();
      console.log('Transcription successful:', text.substring(0, 50) + (text.length > 50 ? '...' : ''));

      return text;

    } catch (error) {
      console.error('Transcription error:', error);
      throw new Error(error.message);
    } finally {
      // Cleanup temp files
      if (tempInputPath && fs.existsSync(tempInputPath)) {
        try { fs.unlinkSync(tempInputPath); } catch (e) {}
      }
      if (tempWavPath && fs.existsSync(tempWavPath)) {
        try { fs.unlinkSync(tempWavPath); } catch (e) {}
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
    };

    const newModelId = modelMap[modelType];
    if (!newModelId) {
      throw new Error(`Unknown model type: ${modelType}`);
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

  async downloadModel(modelType, onProgress) {
    await this.setModel(modelType);
    if (onProgress) {
      onProgress({ progress: 100, downloaded: 100, total: 100 });
    }
    return true;
  }

  async checkDependencies() {
    return {
      transformers: true,
      ffmpeg: !!ffmpegPath,
      model: this.initialized,
    };
  }
}

module.exports = WhisperLocalService;
