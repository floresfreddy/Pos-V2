# CLAUDE.md — Agent Instructions for Pos-V2

## Project Overview
Electron desktop POS for dry cleaning. Vanilla JS, SQLite (better-sqlite3), no framework.

## Architecture
- `src/main/` — Electron main process (Node.js). Database, IPC handlers.
- `src/renderer/` — UI layer (vanilla JS, DOM manipulation). No React/Vue.
- IPC bridge via `preload.js` using contextBridge.
- `src/main/database/` — Service classes for each domain entity.
- `src/main/services/` — AI inference (ONNX), image storage, training data.
- `src/main/ipc/` — Domain-specific IPC handler files, registered by `ipc-handlers.js`.

## Key Conventions
- All database operations go through `src/main/database/` service files
- IPC channels follow pattern: `entity:action` (e.g., `customer:create`)
- IPC handlers are split by domain in `src/main/ipc/` and aggregated by `src/main/ipc-handlers.js`
- CSS uses BEM naming: `.block__element--modifier`
- No npm packages for UI — vanilla JS only
- All async operations use try/catch with user-facing error messages
- JSDoc types defined in `src/types.js` — use these as contracts

## Data Model
- **Ticket** is the unified entity for both ticket creation and order tracking.
  - Status flow: `draft → pending → processing → ready → out_for_delivery → delivered → completed`
  - `draft` = ticket being created (adding items). `pending` = finalized, awaiting processing.
  - `order_number` is generated on finalization (format: `YYMMDD-XXXX`).
- **ClothingItem** belongs to a Ticket. Stores AI predictions + manual input.
- **Customer** has many Tickets.
- **Settings** is a key-value store for pricing and app config.
- **TrainingCorrections** records AI predictions vs user corrections for model improvement.

## How to Run
- `npm install` then `npm run dev`
- Database auto-creates at `userData/dryclean.db`

## Current State
- [x] Home screen, navigation, keyboard shortcuts
- [x] Customer CRUD with search
- [x] Ticket creation + item management
- [x] Unified ticket/order tracking with status flow
- [x] Settings/pricing configuration
- [x] AI image analysis integration (ONNX)
- [x] Training data collection
- [x] Camera capture UI
- [x] Voice recognition UI (Web Speech API)
- [ ] Barcode/receipt printing
- [ ] Multi-language support

## Testing
- No automated test suite yet
- Manual test: launch app, create customer, create ticket, add items, finalize, track order status
