const { OpenAI } = require('openai');
const fs = require('fs');
const path = require('path');
const os = require('os');
require('dotenv').config();

class OpenAIService {
  constructor() {
    this.openai = null;
    this.initialize();
  }

  initialize() {
    if (process.env.OPENAI_API_KEY) {
      const apiKey = process.env.OPENAI_API_KEY.trim();
      if (!apiKey || apiKey.length < 20) {
        console.error('Warning: OpenAI API key seems invalid (too short)');
      }
      this.openai = new OpenAI({
        apiKey: apiKey,
        timeout: 60000, // 60 seconds timeout for large audio files
        maxRetries: 0, // We handle retries manually
      });
      console.log('OpenAI client initialized successfully');
    } else {
      console.error('ERROR: OPENAI_API_KEY not found in environment variables');
    }
  }

  async transcribeAudio(audioBuffer, filename = 'recording.webm', mimeType = 'audio/webm') {
    let tempFilePath = null;
    
    try {
      if (!this.openai) {
        throw new Error('OpenAI API key is not configured');
      }

      // Validate buffer
      if (!audioBuffer || audioBuffer.length === 0) {
        throw new Error('Audio buffer is empty');
      }

      // Create a temporary file
      const tempDir = os.tmpdir();
      const uniqueFileName = `audio-${Date.now()}-${Math.random().toString(36).substring(7)}.webm`;
      tempFilePath = path.join(tempDir, uniqueFileName);
      
      // Write buffer to temporary file
      fs.writeFileSync(tempFilePath, audioBuffer);
      
      const fileStats = fs.statSync(tempFilePath);
      console.log(`Sending audio file: ${filename}, size: ${fileStats.size} bytes, type: ${mimeType}`);

      // Check file size (OpenAI limit is 25MB)
      if (fileStats.size > 25 * 1024 * 1024) {
        throw new Error('Audio file is too large. Maximum size is 25MB');
      }

      // Create a File object for OpenAI SDK
      // OpenAI SDK v4+ accepts File objects (Node.js 18+) or ReadStream
      let audioFile;
      try {
        // Try using File API (Node.js 18+)
        if (typeof File !== 'undefined') {
          const buffer = Buffer.isBuffer(audioBuffer) ? audioBuffer : Buffer.from(audioBuffer);
          audioFile = new File([buffer], filename, { type: mimeType });
        } else {
          // Fallback: use ReadStream (more compatible)
          audioFile = fs.createReadStream(tempFilePath);
        }
      } catch (fileError) {
        // If File creation fails, use ReadStream
        audioFile = fs.createReadStream(tempFilePath);
      }

      // Call Whisper API with timeout
      const transcription = await Promise.race([
        this.openai.audio.transcriptions.create({
          file: audioFile,
          model: 'whisper-1',
          language: 'en', // Optional: specify language for better accuracy (supports Indian English)
          response_format: 'text', // Returns plain text
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout after 60 seconds')), 60000)
        )
      ]);

      if (!transcription || !transcription.text) {
        throw new Error('Empty transcription response from OpenAI');
      }

      console.log('Transcription successful:', transcription.text.substring(0, 50) + '...');
      return transcription.text;
    } catch (error) {
            
      if (error.response) {
        console.error('Error response status:', error.response.status);
        console.error('Error response data:', error.response.data);
      }
      
      if (error.stack) {
        console.error('Error stack:', error.stack);
      }
      
      // Provide more detailed error information with user-friendly messages
      let errorMessage = error.message;
      const statusCode = error.response?.status || error.status;
      const errorData = error.response?.data?.error || error.response?.data;
      
      // Handle specific error codes with user-friendly messages
      if (statusCode === 429) {
        errorMessage = 'OpenAI API quota exceeded. Please check your billing and plan details at https://platform.openai.com/account/billing. You may need to add credits or upgrade your plan.';
      } else if (statusCode === 401) {
        errorMessage = 'Invalid OpenAI API key. Please check your OPENAI_API_KEY in the .env file.';
      } else if (statusCode === 400) {
        errorMessage = errorData?.message || 'Invalid request to OpenAI API. Please check the audio file format and size.';
      } else if (statusCode === 500 || statusCode === 503) {
        errorMessage = 'OpenAI API is temporarily unavailable. Please try again later.';
      } else if (errorData?.message) {
        errorMessage = errorData.message;
      } else if (error.cause) {
        errorMessage = `${errorMessage} (${error.cause.message || error.cause})`;
      }
      
      throw new Error(`Failed to transcribe audio: ${errorMessage}`);
    } finally {
      // Clean up temporary file
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch (cleanupError) {
          console.error('Error cleaning up temp file:', cleanupError);
        }
      }
    }
  }

  /**
   * Generate a summary of transcribed text using OpenAI GPT
   * @param {string} text - The transcribed text to summarize
   * @returns {Promise<string>} - The summarized text
   */
  async summarizeText(text) {
    try {
      if (!this.openai) {
        throw new Error('OpenAI API key is not configured');
      }

      if (!text || text.trim().length === 0) {
        throw new Error('Text is empty');
      }

      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that creates concise summaries of transcribed speech. Focus on key points and main ideas.'
          },
          {
            role: 'user',
            content: `Please provide a concise summary of the following transcribed text:\n\n${text}`
          }
        ],
        max_tokens: 200,
        temperature: 0.7,
      });

      if (!response.choices || !response.choices[0] || !response.choices[0].message) {
        throw new Error('Invalid response from OpenAI');
      }

      return response.choices[0].message.content.trim();
    } catch (error) {
      console.error('OpenAI summarization error:', error);
      
      // Handle specific error codes with user-friendly messages
      const statusCode = error.response?.status || error.status;
      const errorData = error.response?.data?.error || error.response?.data;
      let errorMessage = error.message;
      
      if (statusCode === 429) {
        errorMessage = 'OpenAI API quota exceeded. Please check your billing and plan details at https://platform.openai.com/account/billing.';
      } else if (statusCode === 401) {
        errorMessage = 'Invalid OpenAI API key. Please check your OPENAI_API_KEY in the .env file.';
      } else if (errorData?.message) {
        errorMessage = errorData.message;
      }
      
      throw new Error(`Failed to summarize text: ${errorMessage}`);
    }
  }
}

module.exports = new OpenAIService();

