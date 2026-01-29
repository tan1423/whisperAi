const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const connectDB = require('./config/database');
const transcriptionRoutes = require('./routes/transcriptionRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Rate limiting middleware
// For local development: use req.ip directly
// For production behind proxy: set app.set('trust proxy', true) and use default keyGenerator
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  // Use custom keyGenerator to avoid X-Forwarded-For validation issues in local dev
  keyGenerator: (req) => {
    // Use req.ip directly (works for local development)
    // In production with proxy, this will use the proxy's IP
    return req.ip || req.connection.remoteAddress || 'unknown';
  },
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api/', limiter); // Apply rate limiting to all API routes

// Database connection
connectDB();

// Routes
app.use('/api', transcriptionRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
