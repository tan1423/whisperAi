const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  try {
    // Removed deprecated options: useNewUrlParser and useUnifiedTopology
    // These are no longer needed in Mongoose 6+ and Node.js Driver 4+
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/whisper-ai');
    console.log('MongoDB connected successfully');
  } catch (err) {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  }
};

module.exports = connectDB;

