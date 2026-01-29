const mongoose = require('mongoose');

const transcriptionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
}, { timestamps: true });

const Transcription = mongoose.model('Transcription', transcriptionSchema);

module.exports = Transcription;

