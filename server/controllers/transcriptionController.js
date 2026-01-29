const transcriptionService = require('../services/transcriptionService');

class TranscriptionController {
  async transcribe(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No audio file provided' });
      }

      // Get provider from query parameter or body (default: openai)
      const provider = req.query.provider || req.body.provider || 'openai';

      // Validate API key based on provider
      if (provider === 'assemblyai') {
        if (!process.env.ASSEMBLYAI_API_KEY) {
          return res.status(500).json({
            error: 'AssemblyAI API key is not configured',
            message: 'Please set ASSEMBLYAI_API_KEY in your .env file'
          });
        }
      } else {
        if (!process.env.OPENAI_API_KEY) {
          return res.status(500).json({
            error: 'OpenAI API key is not configured',
            message: 'Please set OPENAI_API_KEY in your .env file'
          });
        }
      }

      const result = await transcriptionService.createTranscription(
        req.file.buffer,
        req.file.originalname || 'recording.webm',
        req.file.mimetype || 'audio/webm',
        provider
      );

      res.json({
        success: true,
        text: result.text,
        transcriptionId: result.id,
      });
    } catch (error) {
      console.error('Transcription controller error:', error);
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error details:', error.response?.data || 'No response data');
      console.error('Error status:', error.response?.status || 'No status');
      if (error.stack) {
        console.error('Error stack:', error.stack);
      }

      let errorMessage = 'Failed to transcribe audio';
      if (error.response?.data?.error) {
        errorMessage = error.response.data.error.message || errorMessage;
      } else if (error.message) {
        errorMessage = error.message;
      }

      res.status(500).json({
        error: 'Failed to transcribe audio',
        message: errorMessage,
      });
    }
  }

  async getAll(req, res) {
    try {
      const transcriptions = await transcriptionService.getAllTranscriptions();
      res.json(transcriptions);
    } catch (error) {
      console.error('Get all transcriptions error:', error);
      res.status(500).json({ error: 'Failed to fetch transcriptions' });
    }
  }

  async delete(req, res) {
    try {
      const result = await transcriptionService.deleteTranscription(req.params.id);
      res.json(result);
    } catch (error) {
      console.error('Delete transcription error:', error);
      res.status(500).json({ error: 'Failed to delete transcription' });
    }
  }

  async summarize(req, res) {
    try {
      const { id } = req.params;
      const transcription = await transcriptionService.getTranscriptionById(id);
      
      if (!transcription) {
        return res.status(404).json({ error: 'Transcription not found' });
      }

      const summary = await transcriptionService.summarizeTranscription(transcription.text);
      
      res.json({
        success: true,
        summary,
      });
    } catch (error) {
      console.error('Summarize transcription error:', error);
      res.status(500).json({ 
        error: 'Failed to summarize transcription',
        message: error.message 
      });
    }
  }

  async export(req, res) {
    try {
      const { id } = req.params;
      const { format } = req.query; // 'txt' or 'docx'
      
      const transcription = await transcriptionService.getTranscriptionById(id);
      
      if (!transcription) {
        return res.status(404).json({ error: 'Transcription not found' });
      }

      if (format === 'txt') {
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', `attachment; filename="transcription-${id}.txt"`);
        res.send(transcription.text);
      } else if (format === 'docx') {
        const docxBuffer = await transcriptionService.exportToDocx(transcription.text, id);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        res.setHeader('Content-Disposition', `attachment; filename="transcription-${id}.docx"`);
        res.send(docxBuffer);
      } else {
        return res.status(400).json({ error: 'Invalid format. Use txt or docx' });
      }
    } catch (error) {
      console.error('Export transcription error:', error);
      res.status(500).json({ 
        error: 'Failed to export transcription',
        message: error.message 
      });
    }
  }

  async saveFreeTranscription(req, res) {
    try {
      const { text } = req.body;
      
      if (!text || text.trim().length === 0) {
        return res.status(400).json({ error: 'Text is required' });
      }

      const result = await transcriptionService.saveFreeTranscription(text);
      
      res.json({
        success: true,
        text: result.text,
        transcriptionId: result.id,
      });
    } catch (error) {
      console.error('Save free transcription error:', error);
      res.status(500).json({ 
        error: 'Failed to save transcription',
        message: error.message 
      });
    }
  }
}

module.exports = new TranscriptionController();

