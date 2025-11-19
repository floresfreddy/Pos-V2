const { getDatabase } = require('./db');

class SettingsService {
  get(key) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT value FROM settings WHERE key = ?');
    const result = stmt.get(key);
    return result ? result.value : null;
  }

  getAll() {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM settings');
    const rows = stmt.all();

    const settings = {};
    rows.forEach(row => {
      settings[row.key] = row.value;
    });

    return settings;
  }

  set(key, value) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO settings (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP
    `);

    stmt.run(key, value, value);
    return { key, value };
  }

  setMultiple(settings) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO settings (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP
    `);

    const transaction = db.transaction((settingsObj) => {
      for (const [key, value] of Object.entries(settingsObj)) {
        stmt.run(key, value, value);
      }
    });

    transaction(settings);
    return settings;
  }

  getPricing() {
    const all = this.getAll();
    const pricing = {};

    Object.keys(all).forEach(key => {
      if (key.startsWith('pricing.')) {
        const itemKey = key.replace('pricing.', '');
        pricing[itemKey] = parseFloat(all[key]) || 0;
      }
    });

    return pricing;
  }

  setPricing(pricingData) {
    const settings = {};
    Object.entries(pricingData).forEach(([key, value]) => {
      settings[`pricing.${key}`] = value.toString();
    });

    return this.setMultiple(settings);
  }
}

module.exports = new SettingsService();
