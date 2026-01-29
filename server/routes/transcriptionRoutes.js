const express = require('express');
const router = express.Router();
const transcriptionController = require('../controllers/transcriptionController');
const upload = require('../config/multer');

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Transcribe audio
router.post('/transcribe', upload.single('audio'), async (req, res) => {
  await transcriptionController.transcribe(req, res);
});

// Get all transcriptions
router.get('/transcriptions', async (req, res) => {
  await transcriptionController.getAll(req, res);
});

// Delete a transcription
router.delete('/transcriptions/:id', async (req, res) => {
  await transcriptionController.delete(req, res);
});

// Summarize a transcription
router.post('/transcriptions/:id/summarize', async (req, res) => {
  await transcriptionController.summarize(req, res);
});

// Export a transcription
router.get('/transcriptions/:id/export', async (req, res) => {
  await transcriptionController.export(req, res);
});

// Save free transcription (from browser SpeechRecognition API)
router.post('/transcriptions/free', async (req, res) => {
  await transcriptionController.saveFreeTranscription(req, res);
});

module.exports = router;

