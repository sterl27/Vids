# Video Intelligence & AI Analysis Studio

A high-performance, full-stack video analysis platform leveraging the power of Google Cloud Video Intelligence API, Firebase, and Google Workspace. This application provides real-time object tracking, facial detection, OCR, and advanced chronological diffing interfaces designed for video researchers, editors, and security analysts.

---

## 🚀 Key Features

### 🎬 Advanced Video Playback & Tracking Overlays
- **Multi-Feature Overlays**: Toggle visualization layers for object tracking, face detection, person tracking (with apparel tags), text detection (OCR), logo recognition, and speech transcriptions.
- **Dynamic Density Heatmaps**: Cumulative and live activity intensity grids that paint visual movement densities directly over the video frames.

### ⏱️ Interactive Event Timeline & Scrub Bar
- **Chronological Keyframe Markers**: Interactive visual markers placed on a customizable timeline corresponding directly to detection events.
- **Micro-Animations & Tooltips**: Hover over keyframe nodes to see immediate event tags (e.g., specific objects, faces, or detected text) at that instant.
- **Quick Sequencer**: Skip between previous or next keyframe events with precision single-click navigation controls.

### 🌓 Side-by-Side Bounding Box Diff Mode
- **Split Screen Interpolation**: Side-by-side consecutive frame diffing (`Frame A` vs. `Frame B`) matching tracking timestamps.
- **Vector Motion Arrows**: Interactive SVG-rendered displacement arrows connecting coordinates between current and subsequent tracking positions.
- **Ghost Tracking Layouts**: Dashed boundary templates plotting previous positions on Frame B and next positions on Frame A.
- **Tracking Vector Log**: Real-time delta calculations showing center displacement coordinates $(dX, dY)$ and percentage changes in bounding area size.

### 💼 Google Workspace & Task Integrations
- **Google Tasks Integrator**: Direct task generator exporting analysis insights directly to users' Google Tasks lists.
- **Google Docs & Sheets Exporters**: Export full executive summaries, timelines, and raw metadata into dynamically structured Google Docs or spreadsheets.
- **Collaboration Panels**: Integrated Google Meet and Google Chat visual workspace modules for team reviews.

### 💾 Backup & Local Exports
- **Download as JSON**: Backup raw, nested Video Intelligence telemetry datasets with a single click.
- **Download as CSV**: Tabular spreadsheet exports for quick data ingestion.

---

## 📁 Project Architecture

```bash
├── src/
│   ├── components/
│   │   ├── VideoOverlayPlayer.tsx        # High-performance canvas overlays, Diff Mode, Timeline scrub bar
│   │   ├── AnalysisResultsDisplay.tsx    # Details log, CSV/JSON backups, and exporters
│   │   ├── GoogleTasksIntegrator.tsx     # Firebase Auth proxied Google Tasks interface
│   │   ├── GoogleDocsExporter.tsx        # Document assembler
│   │   ├── GoogleSheetsExporter.tsx      # Spreadsheet creator
│   │   ├── GoogleMeetPanel.tsx           # Collaborative meetings component
│   │   └── GoogleChatPanel.tsx           # Group discussions and sharing
│   ├── lib/
│   │   └── firebaseAuth.ts               # Google OAuth & Firebase auth initialization
│   ├── types.ts                          # Shared TypeScript models and definitions
│   └── App.tsx                           # App entry point, layout assembly
├── server.ts                             # Express server proxying API calls
└── package.json                          # Applet configuration and dependencies
```

---

## 🛠️ Getting Started & Local Development

### 1. Configure Secrets
Ensure you have created a `.env` file at the root containing your credentials. See `.env.example` for references:
```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key_here
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Run Development Server
```bash
npm run dev
```
The dev server launches on `http://localhost:3000`.

### 4. Build for Production
```bash
npm run build
npm start
```

---

## 🎨 Styling & Design Language
The interface utilizes an elegant **Space Slate / Cosmic Slate** theme pairing deep charcoal backgrounds with high-contrast emerald and amber indicators, structured on a Desktop-First bento-grid layout with smooth motion entering transitions.
