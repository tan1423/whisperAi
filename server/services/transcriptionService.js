const Transcription = require('../models/Transcription');
const openaiService = require('./openaiService');
const assemblyaiService = require('./assemblyaiService');
const whisperLocalService = require('./whisperLocalService');

class TranscriptionService {
  async createTranscription(audioBuffer, filename, mimeType, provider = 'local') {
    try {
      let transcribedText;

      // Choose transcription provider
      if (provider === 'assemblyai') {
        // Transcribe audio using AssemblyAI
        transcribedText = await assemblyaiService.transcribeAudio(
          audioBuffer,
          filename,
          mimeType
        );
      } else if (provider === 'openai') {
        // Transcribe audio using OpenAI API (requires API key)
        transcribedText = await openaiService.transcribeAudio(
          audioBuffer,
          filename,
          mimeType
        );
      } else {
        // Default: Local Whisper (no API key required)
        transcribedText = await whisperLocalService.transcribeAudio(
          audioBuffer,
          filename,
          mimeType
        );
      }

      // Save to database
      const savedTranscription = await Transcription.create({
        text: transcribedText,
      });

      return {
        id: savedTranscription._id,
        text: transcribedText,
      };
    } catch (error) {
      console.error('Transcription service error:', error);
      throw error;
    }
  }

  async getAllTranscriptions(limit = 100) {
    try {
      const transcriptions = await Transcription.find()
        .sort({ timestamp: -1 })
        .limit(limit);
      return transcriptions;
    } catch (error) {
      console.error('Error fetching transcriptions:', error);
      throw new Error('Failed to fetch transcriptions');
    }
  }

  async deleteTranscription(id) {
    try {
      await Transcription.findByIdAndDelete(id);
      return { success: true, message: 'Transcription deleted' };
    } catch (error) {
      console.error('Error deleting transcription:', error);
      throw new Error('Failed to delete transcription');
    }
  }

  async getTranscriptionById(id) {
    try {
      const transcription = await Transcription.findById(id);
      return transcription;
    } catch (error) {
      console.error('Error fetching transcription:', error);
      throw new Error('Failed to fetch transcription');
    }
  }

  async summarizeTranscription(text) {
    try {
      const openaiService = require('./openaiService');
      const summary = await openaiService.summarizeText(text);
      return summary;
    } catch (error) {
      console.error('Error summarizing transcription:', error);
      throw error;
    }
  }

  async saveFreeTranscription(text) {
    try {
      // Save free transcription directly to database (no OpenAI needed)
      const savedTranscription = await Transcription.create({
        text: text.trim(),
      });

      return {
        id: savedTranscription._id,
        text: savedTranscription.text,
      };
    } catch (error) {
      console.error('Error saving free transcription:', error);
      throw new Error('Failed to save transcription');
    }
  }

  async exportToDocx(text, id) {
    try {
      // Dynamic import for docx library (v8+)
      const { Document, Packer, Paragraph, TextRun, HeadingLevel } = require('docx');
      
      const doc = new Document({
        sections: [{
          properties: {},
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: 'Transcription',
                  bold: true,
                  size: 32, // Size in half-points (32 = 16pt)
                }),
              ],
              heading: HeadingLevel.HEADING_1,
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `ID: ${id}`,
                  size: 20, // 10pt
                  color: '666666',
                }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `Date: ${new Date().toLocaleString()}`,
                  size: 20, // 10pt
                  color: '666666',
                }),
              ],
            }),
            new Paragraph({
              text: '',
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: text,
                  size: 24, // 12pt
                }),
              ],
            }),
          ],
        }],
      });

      const buffer = await Packer.toBuffer(doc);
      return buffer;
    } catch (error) {
      console.error('Error creating DOCX:', error);
      // If docx library is not available, provide helpful error
      if (error.code === 'MODULE_NOT_FOUND') {
        throw new Error('DOCX export requires docx package. Run: npm install docx');
      }
      throw new Error('Failed to create DOCX file');
    }
  }
}

module.exports = new TranscriptionService();

