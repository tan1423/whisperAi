const fs = require('fs');
const path = require('path');
const os = require('os');
const { AssemblyAI } = require('assemblyai');
require('dotenv').config();

class AssemblyAIService {
  constructor() {
    this.client = null;
    this.initialize();
  }

  initialize() {
    if (process.env.ASSEMBLYAI_API_KEY) {
      const apiKey = process.env.ASSEMBLYAI_API_KEY.trim();

      if (!apiKey || apiKey.length < 20) {
        console.error('Warning: AssemblyAI API key seems invalid (too short)');
        return;
      }

      // Initialize the main AssemblyAI client
      this.client = new AssemblyAI({ apiKey });

      console.log('AssemblyAI service initialized successfully');
    } else {
      console.log('INFO: ASSEMBLYAI_API_KEY not found. AssemblyAI service will not be available.');
    }
  }

  async transcribeAudio(audioBuffer, filename = 'recording.webm', mimeType = 'audio/webm') {
    try {
      if (!this.client) {
        throw new Error('AssemblyAI API key is not configured. Please set ASSEMBLYAI_API_KEY in your .env file.');
      }

      // Validate buffer
      if (!audioBuffer || audioBuffer.length === 0) {
        throw new Error('Audio buffer is empty');
      }

      console.log('Audio buffer received:', {
        type: audioBuffer.constructor.name,
        length: audioBuffer.length,
        isBuffer: Buffer.isBuffer(audioBuffer)
      });

      // Convert to Buffer if needed
      let buffer;
      if (Buffer.isBuffer(audioBuffer)) {
        buffer = audioBuffer;
      } else if (audioBuffer instanceof ArrayBuffer) {
        buffer = Buffer.from(audioBuffer);
      } else if (audioBuffer instanceof Uint8Array) {
        buffer = Buffer.from(audioBuffer);
      } else if (typeof audioBuffer === 'object' && audioBuffer.data) {
        buffer = Buffer.from(audioBuffer.data);
      } else {
        throw new Error(`Unsupported audio buffer type: ${audioBuffer.constructor.name}`);
      }

      console.log('Buffer size:', buffer.length, 'bytes');

      // Check file size
      if (buffer.length === 0) {
        throw new Error('Audio buffer is empty (0 bytes)');
      }

      if (buffer.length > 25 * 1024 * 1024) {
        throw new Error('Audio file is too large. Maximum size is 25MB');
      }

      // Write buffer to temporary file
      const tempDir = os.tmpdir();
      const tempFilePath = path.join(tempDir, `assemblyai-audio-${Date.now()}.webm`);

      console.log('Writing audio to temp file:', tempFilePath);
      fs.writeFileSync(tempFilePath, buffer);

      try {
        // Step 1: Upload the file using client.files.upload()
        console.log('Uploading file to AssemblyAI...');
        const uploadUrl = await this.client.files.upload(tempFilePath);
        console.log('File uploaded successfully:', uploadUrl);

        // Step 2: Create transcription using client.transcripts.create()
        console.log('Creating transcription job...');
        const transcript = await this.client.transcripts.create({
          audio_url: uploadUrl,
          language_code: 'en',
          punctuate: true,
          format_text: true
        });
        console.log('Transcription job created, ID:', transcript.id);

        // Step 3: Wait for completion - poll manually for better control
        console.log('Waiting for transcription to complete...');
        let completedTranscript = transcript;
        let attempts = 0;
        const maxAttempts = 60; // 2 minutes max (2 sec intervals)

        while (completedTranscript.status !== 'completed' &&
               completedTranscript.status !== 'error' &&
               attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
          completedTranscript = await this.client.transcripts.get(transcript.id);
          attempts++;
          console.log(`Polling attempt ${attempts}/${maxAttempts}, status: ${completedTranscript.status}`);
        }

        if (attempts >= maxAttempts) {
          throw new Error('Transcription timed out after 2 minutes');
        }

        // Check for errors
        if (completedTranscript.status === 'error') {
          throw new Error(`AssemblyAI transcription error: ${completedTranscript.error || 'Unknown error'}`);
        }

        if (!completedTranscript.text) {
          throw new Error('Empty transcription response from AssemblyAI');
        }

        console.log('AssemblyAI transcription successful:', completedTranscript.text.substring(0, 100) + '...');
        return completedTranscript.text;

      } finally {
        // Clean up temp file
        if (fs.existsSync(tempFilePath)) {
          try {
            fs.unlinkSync(tempFilePath);
            console.log('Temp file cleaned up');
          } catch (cleanupError) {
            console.error('Error cleaning up temp file:', cleanupError.message);
          }
        }
      }

    } catch (error) {
      console.error('AssemblyAI transcription error:', error);

      // Provide more detailed error information
      let errorMessage = error.message;

      if (error.message?.includes('401') || error.message?.includes('Unauthorized') || error.message?.includes('authentication')) {
        errorMessage = 'Invalid AssemblyAI API key. Please check your ASSEMBLYAI_API_KEY in the .env file.';
      } else if (error.message?.includes('429') || error.message?.includes('rate limit')) {
        errorMessage = 'AssemblyAI API rate limit exceeded. Please wait a moment and try again.';
      } else if (error.message?.includes('402') || error.message?.includes('quota') || error.message?.includes('insufficient')) {
        errorMessage = 'AssemblyAI API quota exceeded. You may have used your free tier hours (5 hours/month).';
      } else if (error.message?.includes('400') || error.message?.includes('bad request')) {
        errorMessage = 'Invalid request to AssemblyAI API. Please check the audio file format.';
      } else if (error.message?.includes('ENOTFOUND') || error.message?.includes('network') || error.message?.includes('ECONNREFUSED')) {
        errorMessage = 'Could not connect to AssemblyAI API. Check your internet connection.';
      } else if (error.message?.includes('timeout') || error.message?.includes('Timeout')) {
        errorMessage = 'AssemblyAI transcription timed out. Please try again with a shorter recording.';
      }

      throw new Error(`Failed to transcribe audio with AssemblyAI: ${errorMessage}`);
    }
  }
}

module.exports = new AssemblyAIService();
