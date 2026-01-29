# WhisperFlow Setup Guide

Complete setup instructions for the WhisperFlow Speech-to-Text application.

## Prerequisites

- **Node.js** v14 or higher
- **MongoDB** (local installation or MongoDB Atlas account)
- **npm** or **yarn** package manager

## Quick Start

### 1. Install Dependencies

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

### 2. Configure Environment Variables

Create a `.env` file in the `server/` directory:

```bash
cd server
cp .env.example .env
```

Edit the `.env` file with your configuration:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/whisper-ai
OPENAI_API_KEY=your_openai_api_key_here
ASSEMBLYAI_API_KEY=your_assemblyai_api_key_here
```

### 3. Start the Application

```bash
# From the root directory
npm run dev
```

This starts both the backend (port 5000) and frontend (port 3000) concurrently.

---

## API Keys Setup

### OpenAI API Key (for Whisper transcription + GPT summarization)

1. Go to [OpenAI Platform](https://platform.openai.com/)
2. Sign up or log in
3. Navigate to **API Keys** section
4. Click **Create new secret key**
5. Copy the key and add it to your `.env` file as `OPENAI_API_KEY`

**Cost**: ~$0.006 per minute of audio

### AssemblyAI API Key (alternative transcription)

1. Go to [AssemblyAI](https://www.assemblyai.com/)
2. Sign up for a free account
3. Navigate to your **Dashboard**
4. Copy your API key from the dashboard
5. Add it to your `.env` file as `ASSEMBLYAI_API_KEY`

**Free Tier**: 5 hours of transcription per month

---

## MongoDB Setup

### Option A: Local MongoDB

1. Install MongoDB Community Edition from [mongodb.com](https://www.mongodb.com/try/download/community)
2. Start the MongoDB service
3. Use the default connection string:
   ```
   MONGODB_URI=mongodb://localhost:27017/whisper-ai
   ```

### Option B: MongoDB Atlas (Cloud)

1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a free cluster
3. Set up database access (username/password)
4. Set up network access (allow your IP or 0.0.0.0/0 for development)
5. Get the connection string and update your `.env`:
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/whisper-ai
   ```

---

## Transcription Methods

### 1. Free (Browser API)
- **Cost**: Free
- **Accuracy**: Medium
- **Requirements**: Chrome or Edge browser
- **No API key needed**

### 2. AssemblyAI
- **Cost**: Free tier (5 hours/month), then $0.13/hour
- **Accuracy**: High
- **Requirements**: AssemblyAI API key

### 3. OpenAI Whisper
- **Cost**: ~$0.006/minute (~$0.36/hour)
- **Accuracy**: Very High (best for accents)
- **Requirements**: OpenAI API key with credits

---

## Troubleshooting

### AssemblyAI Errors

| Error | Solution |
|-------|----------|
| "API key not configured" | Add `ASSEMBLYAI_API_KEY` to `.env` file |
| "Invalid API key" | Verify your API key at assemblyai.com dashboard |
| "Quota exceeded" | You've used your free 5 hours. Wait for monthly reset or upgrade. |
| "Unauthorized (401)" | API key is invalid or expired. Generate a new one. |

### OpenAI Errors

| Error | Solution |
|-------|----------|
| "API key not configured" | Add `OPENAI_API_KEY` to `.env` file |
| "Quota exceeded" | Add billing/credits to your OpenAI account |
| "Invalid API key" | Verify your API key at platform.openai.com |

### MongoDB Errors

| Error | Solution |
|-------|----------|
| "ECONNREFUSED" | MongoDB is not running. Start the MongoDB service. |
| "Authentication failed" | Check username/password in connection string |
| "Network timeout" | Check your IP is whitelisted in MongoDB Atlas |

### Browser Microphone Errors

| Error | Solution |
|-------|----------|
| "NotAllowedError" | Allow microphone access in browser settings |
| "NotFoundError" | No microphone detected. Connect a microphone. |
| "NotReadableError" | Microphone is in use by another app. Close other apps. |

---

## Project Structure

```
whispher ai/
├── client/                 # React Frontend (Port 3000)
│   ├── src/
│   │   ├── components/
│   │   │   ├── SpeechRecorder.js      # Premium transcription
│   │   │   ├── FreeSpeechRecorder.js  # Free browser API
│   │   │   └── TranscriptionList.js   # Display & manage
│   │   ├── App.js                     # Main component
│   │   └── index.js                   # Entry point
│   └── package.json
│
├── server/                 # Express Backend (Port 5000)
│   ├── config/
│   │   ├── database.js               # MongoDB connection
│   │   └── multer.js                 # File upload config
│   ├── controllers/
│   │   └── transcriptionController.js
│   ├── models/
│   │   └── Transcription.js          # MongoDB schema
│   ├── routes/
│   │   └── transcriptionRoutes.js
│   ├── services/
│   │   ├── transcriptionService.js   # Business logic
│   │   ├── openaiService.js          # OpenAI integration
│   │   └── assemblyaiService.js      # AssemblyAI integration
│   ├── .env                          # Environment variables
│   ├── .env.example                  # Template
│   └── package.json
│
└── package.json            # Root scripts
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/transcribe` | Transcribe audio (OpenAI/AssemblyAI) |
| POST | `/api/transcriptions/free` | Save browser API transcription |
| GET | `/api/transcriptions` | Get all transcriptions |
| DELETE | `/api/transcriptions/:id` | Delete a transcription |
| POST | `/api/transcriptions/:id/summarize` | Generate AI summary |
| GET | `/api/transcriptions/:id/export` | Export as TXT/DOCX |

---

## Security Best Practices

1. **Never commit `.env` files** - They contain sensitive API keys
2. **Rotate compromised keys immediately** - If keys are exposed, regenerate them
3. **Use environment variables** - Never hardcode API keys in source code
4. **Enable rate limiting** - Already configured (100 requests/15 min)

---

## Running in Production

1. Build the React frontend:
   ```bash
   cd client
   npm run build
   ```

2. Serve the build with Express or a reverse proxy (nginx)

3. Set `NODE_ENV=production` in environment

4. Use a process manager like PM2:
   ```bash
   pm2 start server/index.js --name whisperflow
   ```
