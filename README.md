# Dry Clean POS Application

AI-powered desktop application for managing dry cleaning operations with intelligent clothing identification and voice input.

## Features

- Customer management (create, edit, search customers)
- Ticket creation and processing
- Order tracking and status management
- Pricing configuration
- Database-backed storage (SQLite)
- Electron-based desktop application

## Installation

1. Install dependencies:
   ```bash
   npm install
   ```

## Running the Application

### Development Mode
```bash
npm run dev
```

This will start the application with developer tools enabled.

### Production Mode
```bash
npm start
```

## Building

Build for your current platform:
```bash
npm run build
```

Build for specific platforms:
```bash
npm run build:win   # Windows
npm run build:mac   # macOS
npm run build:linux # Linux
```

## Project Structure

```
Pos-V2/
├── src/
│   ├── main/          # Electron main process
│   │   ├── database/  # Database services
│   │   ├── index.js   # Main entry point
│   │   ├── preload.js # IPC bridge
│   │   └── ipc-handlers.js
│   └── renderer/      # UI layer
│       ├── js/        # JavaScript modules
│       └── styles/    # CSS stylesheets
├── assets/            # Icons and resources
└── package.json
```

## Technologies

- **Electron**: Desktop application framework
- **SQLite**: Local database (better-sqlite3)
- **Vanilla JavaScript**: No framework dependencies
- **CSS**: Custom styling

## Current Status

**Core Features Implemented:**
- Home screen with navigation
- Customer management (CRUD operations)
- Ticket creation and item management
- Order tracking and status updates
- Settings management (pricing configuration)
- Database layer with full schema

**Future Features (Planned):**
- Camera integration for clothing capture
- AI vision model for clothing identification
- Voice recognition for material and notes input
- Voice commands for workflow control
- Barcode/QR code generation
- Receipt printing
- Delivery route planning
- Customer notifications

## Documentation

See the following files for more information:
- `SPECIFICATIONS.md` - Detailed application specifications
- `PROJECT_PLAN.md` - Project architecture and planning
- `TASKS.md` - Implementation task breakdown
- `STATE.md` - Development progress tracker

## License

MIT
