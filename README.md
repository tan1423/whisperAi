# WhisperFlow - Production-Ready Speech-to-Text Application

A production-ready MERN stack application that converts speech to text using OpenAI's Whisper API. Built with best practices for scalability, security, and maintainability.

## 🎯 Features

- 🎤 **Real-time Speech Recording** - Record audio directly in the browser using MediaRecorder API
- 🤖 **OpenAI Whisper Integration** - High-accuracy transcription supporting multiple accents (especially Indian English)
- 📝 **Transcription Management** - View, manage, and organize all your transcriptions
- 📊 **AI Summarization** - Generate concise summaries of transcriptions using GPT-3.5
- 📥 **Export Functionality** - Export transcriptions as TXT or DOCX files
- 💾 **MongoDB Storage** - Persistent storage with timestamps and metadata
- 🎨 **Modern UI/UX** - Beautiful, responsive interface with loading states and error handling
- 🔒 **Security** - API keys secured on backend, rate limiting, input validation
- ⚡ **Performance** - Optimized for production with proper error handling

## 🛠 Tech Stack

### Frontend
- **React.js** - UI framework (Create React App)
- **Axios** - HTTP client for API requests
- **MediaRecorder API** - Browser-native audio recording
- **CSS3** - Modern styling with animations

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - NoSQL database with Mongoose ODM
- **Multer** - File upload handling
- **OpenAI SDK** - Whisper API integration
- **express-rate-limit** - Rate limiting middleware
- **docx** - DOCX file generation

### Infrastructure
- **MongoDB** - Database (local or Atlas)
- **OpenAI Whisper API** - Speech-to-text engine

## 📋 Prerequisites

- **Node.js** v14 or higher
- **MongoDB** (local installation or MongoDB Atlas account)
- **OpenAI API Key** with billing enabled
- **npm** or **yarn** package manager

## 🚀 Installation

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd "wispher ai"
```

### 2. Install Dependencies
```bash
# Install root dependencies
npm install

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

Or use the convenience script:
```bash
npm run install-all
```

### 3. Environment Setup

1. Copy the example environment file:
```bash
cd server
cp .env.example .env
```

2. Edit `.env` and add your configuration:
```env
PORT=5000
NODE_ENV=development

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/whisper-ai
# Or for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/whisper-ai

# OpenAI API Key (REQUIRED)
OPENAI_API_KEY=sk-your-api-key-here
```

### 4. Get OpenAI API Key

1. Visit [OpenAI Platform](https://platform.openai.com)
2. Sign up or log in
3. Navigate to [API Keys](https://platform.openai.com/api-keys)
4. Click "Create new secret key"
5. **Important**: Copy the key immediately (starts with `sk-`)
6. Set up billing at [Billing](https://platform.openai.com/account/billing)
   - Whisper API costs ~$0.006 per minute of audio
7. Add the key to your `.env` file

## 🏃 Running the Application

### Development Mode

Start both server and client concurrently:
```bash
npm run dev
```

Or start them separately:
```bash
# Terminal 1 - Backend Server
npm run server

# Terminal 2 - Frontend Client
npm run client
```

### Production Mode

1. Build the React app:
```bash
cd client
npm run build
```

2. Start the server:
```bash
cd server
npm start
```

3. Serve the built files (you may need to configure Express to serve static files)

## 📖 Usage

1. **Start Recording**: Click the "Start Recording" button
   - Grant microphone permissions if prompted
   - Speak clearly into your microphone
   - The timer shows recording duration

2. **Stop Recording**: Click "Stop Recording" when finished
   - Audio is automatically sent to the backend
   - Processing indicator shows transcription progress

3. **View Transcription**: The transcribed text appears in the list below

4. **Additional Features**:
   - **Summarize**: Click "📝 Summarize" to generate an AI summary
   - **Export TXT**: Click "📥 TXT" to download as text file
   - **Export DOCX**: Click "📄 DOCX" to download as Word document
   - **Delete**: Click "🗑️" to remove a transcription

## 🏗 Architecture & Flow

### System Architecture

```
┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│   Browser   │────────▶│   Express   │────────▶│   MongoDB   │
│   (React)   │         │   Server    │         │  Database   │
└─────────────┘         └─────────────┘         └─────────────┘
      │                        │
      │                        │
      │                        ▼
      │                 ┌─────────────┐
      │                 │   OpenAI    │
      │                 │ Whisper API │
      │                 └─────────────┘
      │
      ▼
┌─────────────┐
│ MediaRecorder│
│     API     │
└─────────────┘
```

### Speech-to-Text Flow

1. **User Initiates Recording**
   - Frontend: `SpeechRecorder.js` calls `navigator.mediaDevices.getUserMedia()`
   - Browser requests microphone permission
   - `MediaRecorder` API starts capturing audio chunks

2. **Audio Capture**
   - Audio chunks stored in memory as `Blob` objects
   - Format: WebM with Opus codec (browser-native)

3. **Stop Recording**
   - `MediaRecorder.stop()` is called
   - All chunks combined into a single `Blob`
   - Blob converted to `FormData` for upload

4. **Upload to Backend**
   - POST request to `/api/transcribe`
   - Multer middleware receives file in memory
   - File validated (size, type)

5. **OpenAI Whisper Processing**
   - Audio buffer written to temporary file
   - File sent to OpenAI Whisper API (`whisper-1` model)
   - API returns transcribed text

6. **Database Storage**
   - Transcription saved to MongoDB
   - Includes text, timestamp, and metadata

7. **Response to Frontend**
   - JSON response with transcription text and ID
   - Frontend displays result and updates UI

### Why Use Whisper API Instead of Browser SpeechRecognition?

1. **Accuracy**: Whisper API provides significantly higher accuracy, especially for:
   - Multiple accents (Indian English, British, Australian, etc.)
   - Background noise handling
   - Technical terminology
   - Multiple languages

2. **Reliability**: 
   - Browser SpeechRecognition API is inconsistent across browsers
   - Chrome-only feature (not available in Firefox, Safari)
   - Requires constant internet connection
   - Limited language support

3. **Production Ready**:
   - Consistent results across all browsers
   - Better error handling
   - Scalable architecture
   - Professional-grade transcription

4. **Features**:
   - Supports 99+ languages
   - Handles long-form audio (up to 25MB)
   - Better punctuation and formatting
   - Context-aware transcription

## 🔒 Security Considerations

### API Key Security
- ✅ **API keys stored on backend only** - Never exposed to frontend
- ✅ **Environment variables** - Keys stored in `.env` file (not committed to git)
- ✅ **Server-side processing** - All OpenAI API calls happen on the server

### Input Validation
- ✅ **File type validation** - Only audio files accepted
- ✅ **File size limits** - 25MB maximum (OpenAI limit)
- ✅ **MIME type checking** - Validates audio file formats

### Rate Limiting
- ✅ **express-rate-limit** - Prevents API abuse
- ✅ **100 requests per 15 minutes** per IP address
- ✅ **Protects against DDoS** and excessive usage

### Data Security
- ✅ **Temporary file cleanup** - Audio files deleted after processing
- ✅ **No sensitive data in URLs** - All data in request body
- ✅ **CORS configuration** - Controlled cross-origin requests

### Best Practices
- ✅ **Error messages** - Don't expose internal errors to clients
- ✅ **Input sanitization** - All user inputs validated
- ✅ **HTTPS in production** - Encrypt data in transit

## 📈 Scalability Considerations

### Current Architecture
- **Stateless backend** - Can scale horizontally
- **MongoDB** - Handles large datasets efficiently
- **In-memory file processing** - Fast but limited by server RAM

### Scaling Strategies

1. **Horizontal Scaling**
   - Deploy multiple server instances
   - Use load balancer (nginx, AWS ELB)
   - Session management with Redis (if needed)

2. **Database Optimization**
   - Index frequently queried fields
   - Implement pagination for large result sets
   - Consider read replicas for high read traffic

3. **File Storage**
   - Move to cloud storage (AWS S3, Google Cloud Storage)
   - Implement file streaming for large files
   - Add CDN for static assets

4. **Caching**
   - Redis for frequently accessed transcriptions
   - Cache API responses where appropriate
   - Reduce database queries

5. **Queue System**
   - Use message queue (RabbitMQ, AWS SQS) for transcription jobs
   - Process transcriptions asynchronously
   - Better handling of high traffic

6. **Monitoring**
   - Application performance monitoring (APM)
   - Error tracking (Sentry)
   - Log aggregation (ELK stack)

## 📡 API Endpoints

### Health Check
```
GET /api/health
```
Returns server status.

**Response:**
```json
{
  "status": "OK",
  "message": "Server is running"
}
```

### Transcribe Audio
```
POST /api/transcribe
Content-Type: multipart/form-data
```
Upload audio file for transcription.

**Request:**
- `audio`: Audio file (WebM, MP3, WAV, etc.)
- Max size: 25MB

**Response:**
```json
{
  "success": true,
  "text": "Transcribed text here...",
  "transcriptionId": "507f1f77bcf86cd799439011"
}
```

### Get All Transcriptions
```
GET /api/transcriptions
```
Retrieve all saved transcriptions.

**Response:**
```json
[
  {
    "_id": "507f1f77bcf86cd799439011",
    "text": "Transcribed text...",
    "timestamp": "2024-01-15T10:30:00.000Z",
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
]
```

### Delete Transcription
```
DELETE /api/transcriptions/:id
```
Delete a specific transcription.

**Response:**
```json
{
  "success": true,
  "message": "Transcription deleted"
}
```

### Summarize Transcription
```
POST /api/transcriptions/:id/summarize
```
Generate AI summary of a transcription.

**Response:**
```json
{
  "success": true,
  "summary": "Concise summary of the transcription..."
}
```

### Export Transcription
```
GET /api/transcriptions/:id/export?format=txt
GET /api/transcriptions/:id/export?format=docx
```
Export transcription as file.

**Query Parameters:**
- `format`: `txt` or `docx`

**Response:**
- File download (TXT or DOCX format)

## 📁 Project Structure

```
whisper-ai/
├── client/                      # React Frontend
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/
│   │   │   ├── SpeechRecorder.js      # Audio recording component
│   │   │   ├── SpeechRecorder.css
│   │   │   ├── TranscriptionList.js   # Transcription display & management
│   │   │   └── TranscriptionList.css
│   │   ├── App.js                     # Main app component
│   │   ├── App.css
│   │   ├── index.js                   # React entry point
│   │   └── index.css
│   ├── package.json
│   └── package-lock.json
│
├── server/                      # Express Backend
│   ├── config/
│   │   ├── database.js          # MongoDB connection
│   │   └── multer.js            # File upload configuration
│   ├── controllers/
│   │   └── transcriptionController.js  # Request handlers
│   ├── models/
│   │   └── Transcription.js     # MongoDB schema
│   ├── routes/
│   │   └── transcriptionRoutes.js     # API routes
│   ├── services/
│   │   ├── openaiService.js    # OpenAI API integration
│   │   └── transcriptionService.js    # Business logic
│   ├── index.js                # Express server setup
│   ├── package.json
│   ├── .env                     # Environment variables (not in git)
│   └── .env.example             # Example environment file
│
├── package.json                 # Root package.json
├── README.md                    # This file
└── .gitignore
```

## 🎓 Interview Explanation Guide

### Full Speech-to-Text Flow

1. **Frontend Recording**:
   - User clicks "Start Recording"
   - Browser requests microphone access via `getUserMedia()`
   - `MediaRecorder` API captures audio in chunks
   - Audio encoded as WebM format with Opus codec

2. **Audio Processing**:
   - When user stops recording, chunks are combined into a Blob
   - Blob is converted to FormData for HTTP upload
   - POST request sent to `/api/transcribe` endpoint

3. **Backend Processing**:
   - Multer middleware receives file in memory buffer
   - File validated (size ≤ 25MB, audio MIME type)
   - Audio buffer written to temporary file system

4. **OpenAI Whisper API**:
   - Temporary file sent to OpenAI Whisper API
   - Model: `whisper-1` (supports 99+ languages)
   - API processes audio and returns transcribed text
   - Temporary file deleted after processing

5. **Database Storage**:
   - Transcription saved to MongoDB with timestamp
   - Returns transcription ID and text to frontend

6. **Frontend Display**:
   - Transcription displayed in UI
   - User can export, summarize, or delete

### Why APIs Are Required

1. **Browser Limitations**:
   - Browser SpeechRecognition API is Chrome-only
   - Inconsistent accuracy across browsers
   - Limited language support
   - Requires constant internet connection

2. **Production Requirements**:
   - Need consistent, high-accuracy transcription
   - Support for multiple accents and languages
   - Professional-grade results
   - Scalable architecture

3. **Advanced Features**:
   - Better noise handling
   - Context-aware transcription
   - Punctuation and formatting
   - Long-form audio support

### Security Considerations

1. **API Key Protection**:
   - Keys stored only on backend (never in frontend)
   - Environment variables for configuration
   - `.env` file excluded from version control

2. **Input Validation**:
   - File type and size validation
   - MIME type checking
   - Rate limiting to prevent abuse

3. **Data Privacy**:
   - Temporary files deleted after processing
   - No sensitive data in URLs
   - Secure data transmission (HTTPS in production)

### Scalability Considerations

1. **Horizontal Scaling**:
   - Stateless backend design
   - Can deploy multiple instances
   - Load balancer for distribution

2. **Database**:
   - MongoDB handles large datasets
   - Indexing for performance
   - Pagination for large result sets

3. **Future Improvements**:
   - Message queue for async processing
   - Cloud storage for files
   - Caching layer (Redis)
   - CDN for static assets

## 🐛 Troubleshooting

### Common Issues

1. **Microphone Permission Denied**
   - Check browser settings
   - Ensure HTTPS in production (required for getUserMedia)
   - Clear browser cache and permissions

2. **OpenAI API Errors**
   - Verify API key is correct
   - Check billing is enabled
   - Ensure sufficient credits

3. **MongoDB Connection Issues**
   - Verify MongoDB is running (local)
   - Check connection string in `.env`
   - Ensure network access (for Atlas)

4. **File Upload Errors**
   - Check file size (max 25MB)
   - Verify audio file format
   - Check server disk space

## 📝 Resume-Ready Project Description

**WhisperFlow - Production-Ready Speech-to-Text Application**

Built a full-stack MERN application for real-time speech-to-text transcription using OpenAI Whisper API. Implemented secure audio recording in the browser using MediaRecorder API, processed audio files on the backend with Express.js and Multer, and integrated OpenAI Whisper API for high-accuracy transcription supporting multiple accents. Added features including AI-powered summarization, export functionality (TXT/DOCX), and MongoDB storage for transcription history. Implemented security best practices including API key protection, rate limiting, input validation, and proper error handling. Designed scalable architecture with stateless backend, efficient database queries, and production-ready error handling. Technologies: React.js, Node.js, Express.js, MongoDB, OpenAI API, Multer, MediaRecorder API.

## 📄 License

ISC

## 🙏 Acknowledgments

- OpenAI for the Whisper API
- React and Express.js communities
- MongoDB for database solutions

---

**Built with ❤️ using the MERN stack**
