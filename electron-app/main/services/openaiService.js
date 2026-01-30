const { OpenAI } = require('openai');
const fs = require('fs');
const path = require('path');
const os = require('os');

class OpenAIService {
  constructor(apiKey) {
    this.openai = null;
    if (apiKey) {
      this.initialize(apiKey);
    }
  }

  initialize(apiKey) {
    if (!apiKey || apiKey.length < 20) {
      console.error('Invalid OpenAI API key');
      return;
    }

    this.openai = new OpenAI({
      apiKey: apiKey.trim(),
      timeout: 60000,
      maxRetries: 2,
    });

    console.log('OpenAI service initialized');
  }

  updateApiKey(apiKey) {
    this.initialize(apiKey);
  }

  async transcribe(audioBuffer, filename = 'recording.webm') {
    if (!this.openai) {
      throw new Error('OpenAI API key not configured. Please add your API key in Settings.');
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('No audio data to transcribe');
    }

    let tempFilePath = null;

    try {
      // Create temporary file
      const tempDir = os.tmpdir();
      const uniqueFileName = `whisperflow-${Date.now()}-${Math.random().toString(36).substring(7)}.webm`;
      tempFilePath = path.join(tempDir, uniqueFileName);

      // Write buffer to temp file
      fs.writeFileSync(tempFilePath, audioBuffer);

      const fileStats = fs.statSync(tempFilePath);
      console.log(`Transcribing audio: ${fileStats.size} bytes`);

      // Check file size (OpenAI limit is 25MB)
      if (fileStats.size > 25 * 1024 * 1024) {
        throw new Error('Audio file too large. Maximum size is 25MB.');
      }

      // Create read stream for OpenAI
      const audioFile = fs.createReadStream(tempFilePath);

      // Call Whisper API
      const transcription = await this.openai.audio.transcriptions.create({
        file: audioFile,
        model: 'whisper-1',
        language: 'en',
        response_format: 'text',
      });

      console.log('Transcription successful');
      return transcription;

    } catch (error) {
      console.error('Transcription error:', error);

      // Handle specific error codes
      const statusCode = error.status || error.response?.status;
      let errorMessage = error.message;

      if (statusCode === 401) {
        errorMessage = 'Invalid OpenAI API key. Please check your API key in Settings.';
      } else if (statusCode === 429) {
        errorMessage = 'OpenAI quota exceeded. Please check your billing at platform.openai.com';
      } else if (statusCode === 400) {
        errorMessage = 'Invalid audio format. Please try again.';
      } else if (statusCode === 500 || statusCode === 503) {
        errorMessage = 'OpenAI service temporarily unavailable. Please try again.';
      }

      throw new Error(errorMessage);

    } finally {
      // Cleanup temp file
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch (cleanupError) {
          console.error('Error cleaning up temp file:', cleanupError);
        }
      }
    }
  }
}

module.exports = OpenAIService;
