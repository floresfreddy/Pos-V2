const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');
const fs = require('fs');

let db = null;

function getDatabasePath() {
  const userDataPath = app.getPath('userData');
  if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
  }
  return path.join(userDataPath, 'dryclean.db');
}

function createTables() {
  // Customers table
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      address TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Unified tickets table (merged ticket + order)
  // Status flow: draft → pending → processing → ready → out_for_delivery → delivered → completed
  db.exec(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      order_number TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'draft',
      total_price REAL DEFAULT 0,
      scheduled_delivery DATETIME,
      actual_delivery DATETIME,
      delivery_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      finalized_at DATETIME,
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    )
  `);

  // Clothing items table
  db.exec(`
    CREATE TABLE IF NOT EXISTS clothing_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      color TEXT NOT NULL,
      pattern TEXT NOT NULL,
      material TEXT,
      notes TEXT,
      price REAL DEFAULT 0,
      image_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    )
  `);

  // Settings table
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Training corrections table for AI model improvement
  db.exec(`
    CREATE TABLE IF NOT EXISTS training_corrections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clothing_item_id INTEGER,
      image_path TEXT NOT NULL,

      -- AI predictions
      ai_type TEXT,
      ai_type_confidence REAL,
      ai_color TEXT,
      ai_color_confidence REAL,
      ai_pattern TEXT,
      ai_pattern_confidence REAL,

      -- User corrections (ground truth)
      actual_type TEXT NOT NULL,
      actual_color TEXT NOT NULL,
      actual_pattern TEXT NOT NULL,
      actual_material TEXT,

      -- Metadata
      was_corrected INTEGER DEFAULT 0,
      correction_time_ms INTEGER,
      inference_time_ms INTEGER,
      model_version TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (clothing_item_id) REFERENCES clothing_items(id)
    )
  `);

  // Create indexes for better performance
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(last_name, first_name);
    CREATE INDEX IF NOT EXISTS idx_tickets_customer ON tickets(customer_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
    CREATE INDEX IF NOT EXISTS idx_tickets_order_number ON tickets(order_number);
    CREATE INDEX IF NOT EXISTS idx_clothing_items_ticket ON clothing_items(ticket_id);
    CREATE INDEX IF NOT EXISTS idx_training_corrections_date ON training_corrections(created_at);
    CREATE INDEX IF NOT EXISTS idx_training_corrections_corrected ON training_corrections(was_corrected);
  `);

  // Migrate existing data: if old orders table exists, merge data into tickets
  migrateOrdersToTickets();

  console.log('Database tables created successfully');
}

function migrateOrdersToTickets() {
  // Check if old orders table exists
  const tableCheck = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='orders'"
  );
  const ordersTable = tableCheck.get();

  if (!ordersTable) return;

  // Check if tickets table already has order_number column populated
  const migrationCheck = db.prepare(
    "SELECT COUNT(*) as count FROM tickets WHERE order_number IS NOT NULL"
  );
  const alreadyMigrated = migrationCheck.get();

  // Migrate order data into tickets
  const orders = db.prepare('SELECT * FROM orders').all();

  if (orders.length > 0 && alreadyMigrated.count === 0) {
    const updateStmt = db.prepare(`
      UPDATE tickets
      SET order_number = ?, status = ?, scheduled_delivery = ?,
          actual_delivery = ?, delivery_notes = ?
      WHERE id = ?
    `);

    const migrate = db.transaction(() => {
      for (const order of orders) {
        updateStmt.run(
          order.order_number,
          order.status,
          order.scheduled_delivery,
          order.actual_delivery,
          order.delivery_notes,
          order.ticket_id
        );
      }
    });

    migrate();
    console.log(`Migrated ${orders.length} orders into tickets table`);
  }

  // Drop the old orders table
  db.exec('DROP TABLE IF EXISTS orders');
  db.exec('DROP INDEX IF EXISTS idx_orders_status');
  db.exec('DROP INDEX IF EXISTS idx_orders_number');
  console.log('Dropped legacy orders table');
}

function initializeDefaultSettings() {
  const defaultSettings = {
    'pricing.tax_rate': '0.08',
    'pricing.markup_percentage': '0',
    'pricing.shirt': '8.99',
    'pricing.pants': '7.99',
    'pricing.dress': '15.99',
    'pricing.jacket': '12.99',
    'pricing.suit': '25.99',
    'pricing.coat': '18.99',
    'app.version': '0.1.0'
  };

  const stmt = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  const insertMany = db.transaction((settings) => {
    for (const [key, value] of Object.entries(settings)) {
      stmt.run(key, value);
    }
  });

  insertMany(defaultSettings);
  console.log('Default settings initialized');
}

async function initializeDatabase() {
  try {
    const dbPath = getDatabasePath();
    console.log('Database path:', dbPath);

    db = new Database(dbPath, { verbose: console.log });

    // Enable foreign keys
    db.pragma('foreign_keys = ON');

    // Create tables
    createTables();

    // Initialize default settings
    initializeDefaultSettings();

    return db;
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}

function getDatabase() {
  if (!db) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return db;
}

module.exports = {
  initializeDatabase,
  getDatabase
};
