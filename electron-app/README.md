# WhisperFlow Desktop

Global Dictation App powered by OpenAI Whisper. Type transcribed text anywhere on your system!

## Features

- **Global Hotkey** (`Ctrl+Shift+Space`) - Start/stop recording from anywhere
- **Type Anywhere** - Automatically types transcribed text at cursor position
- **System Tray** - Runs in background with tray icon
- **Recording Overlay** - Shows recording indicator

## Setup

### 1. Install Dependencies

```bash
cd electron-app
npm install
cd renderer
npm install
cd ..
```

### 2. Build React UI

```bash
npm run build:renderer
```

### 3. Run the App

```bash
npm start
```

## Configuration

1. Open Settings in the app
2. Add your OpenAI API key (get from https://platform.openai.com/api-keys)
3. Configure auto-type and clipboard settings

## How to Use

1. Press `Ctrl+Shift+Space` in any application
2. Speak your text
3. Press `Ctrl+Shift+Space` again to stop
4. Text will be automatically typed/pasted at cursor position

## Building for Distribution

```bash
npm run build
```

This creates installers in the `dist/` folder.

## Requirements

- Windows 10/11
- Node.js 18+
- OpenAI API key

## Troubleshooting

- **Microphone not working**: Allow microphone access in Windows Settings > Privacy > Microphone
- **Hotkey not working**: Make sure no other app is using `Ctrl+Shift+Space`
- **Text not typing**: Enable "Use clipboard for pasting" in Settings
