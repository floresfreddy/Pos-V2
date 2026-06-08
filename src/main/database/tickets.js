const { getDatabase } = require('./db');
const settingsService = require('./settings');

// Round a money value to 2 decimal places, avoiding binary float drift
function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

class TicketService {
  create(customerId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO tickets (customer_id, status)
      VALUES (?, 'draft')
    `);

    const result = stmt.run(customerId);
    return this.getById(result.lastInsertRowid);
  }

  getById(id) {
    const db = getDatabase();
    const ticketStmt = db.prepare(`
      SELECT t.*, c.first_name, c.last_name, c.phone
      FROM tickets t
      JOIN customers c ON t.customer_id = c.id
      WHERE t.id = ?
    `);

    const ticket = ticketStmt.get(id);

    if (ticket) {
      // Get items for this ticket
      const itemsStmt = db.prepare('SELECT * FROM clothing_items WHERE ticket_id = ? ORDER BY created_at');
      ticket.items = itemsStmt.all(id);
    }

    return ticket;
  }

  getDraft() {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT t.*, c.first_name, c.last_name, c.phone
      FROM tickets t
      JOIN customers c ON t.customer_id = c.id
      WHERE t.status = 'draft'
      ORDER BY t.updated_at DESC
      LIMIT 1
    `);

    const ticket = stmt.get();

    if (ticket) {
      const itemsStmt = db.prepare('SELECT * FROM clothing_items WHERE ticket_id = ? ORDER BY created_at');
      ticket.items = itemsStmt.all(ticket.id);
    }

    return ticket;
  }

  addItem(item) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO clothing_items (ticket_id, type, color, pattern, material, notes, price, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      item.ticketId,
      item.type,
      item.color,
      item.pattern,
      item.material || null,
      item.notes || null,
      item.price || 0,
      item.imageUrl || null
    );

    // Update ticket total
    this.updateTotal(item.ticketId);

    const itemStmt = db.prepare('SELECT * FROM clothing_items WHERE id = ?');
    return itemStmt.get(result.lastInsertRowid);
  }

  updateItem(item) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE clothing_items
      SET type = ?, color = ?, pattern = ?, material = ?, notes = ?, price = ?, image_url = ?
      WHERE id = ?
    `);

    stmt.run(
      item.type,
      item.color,
      item.pattern,
      item.material || null,
      item.notes || null,
      item.price || 0,
      item.imageUrl || null,
      item.id
    );

    // Get ticket_id and update total
    const itemStmt = db.prepare('SELECT ticket_id FROM clothing_items WHERE id = ?');
    const result = itemStmt.get(item.id);
    if (result) {
      this.updateTotal(result.ticket_id);
    }

    return this.getItemById(item.id);
  }

  deleteItem(id) {
    const db = getDatabase();

    // Get ticket_id before deleting
    const itemStmt = db.prepare('SELECT ticket_id FROM clothing_items WHERE id = ?');
    const result = itemStmt.get(id);

    const stmt = db.prepare('DELETE FROM clothing_items WHERE id = ?');
    stmt.run(id);

    // Update ticket total
    if (result) {
      this.updateTotal(result.ticket_id);
    }

    return { success: true };
  }

  getItemById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM clothing_items WHERE id = ?');
    return stmt.get(id);
  }

  updateTotal(ticketId) {
    const db = getDatabase();

    // Calculate total from items
    const totalStmt = db.prepare('SELECT SUM(price) as total FROM clothing_items WHERE ticket_id = ?');
    const result = totalStmt.get(ticketId);

    const total = result.total || 0;

    // Update ticket
    const updateStmt = db.prepare(`
      UPDATE tickets
      SET total_price = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    updateStmt.run(total, ticketId);
  }

  finalize(ticketId) {
    const db = getDatabase();

    const subtotalStmt = db.prepare(
      'SELECT COALESCE(SUM(price), 0) AS subtotal FROM clothing_items WHERE ticket_id = ?'
    );

    const ticketStmt = db.prepare(`
      UPDATE tickets
      SET status = 'finalized', total_price = ?, finalized_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    const orderStmt = db.prepare(`
      INSERT INTO orders (ticket_id, order_number, status, subtotal, tax_rate, tax_amount, total)
      VALUES (?, ?, 'pending', ?, ?, ?, ?)
    `);

    // Finalize the ticket and create its order atomically so a failure in
    // either step (e.g. a duplicate order_number) rolls back both. The tax
    // rate is snapshotted onto the order so historical totals don't change
    // when the configured rate later changes.
    const finalizeTxn = db.transaction((id) => {
      const subtotal = roundMoney(subtotalStmt.get(id).subtotal || 0);
      const taxRate = parseFloat(settingsService.get('pricing.tax_rate')) || 0;
      const taxAmount = roundMoney(subtotal * taxRate);
      const total = roundMoney(subtotal + taxAmount);

      ticketStmt.run(subtotal, id);
      const orderNumber = this.generateOrderNumber();
      orderStmt.run(id, orderNumber, subtotal, taxRate, taxAmount, total);
    });

    finalizeTxn(ticketId);

    return this.getById(ticketId);
  }

  delete(ticketId) {
    const db = getDatabase();

    // Only allow deleting tickets that haven't been finalized into an order
    const ticket = db.prepare('SELECT status FROM tickets WHERE id = ?').get(ticketId);
    if (!ticket) {
      return { success: true };
    }
    if (ticket.status !== 'draft') {
      throw new Error('Cannot delete a finalized ticket.');
    }

    // clothing_items are removed automatically via ON DELETE CASCADE
    db.prepare('DELETE FROM tickets WHERE id = ?').run(ticketId);
    return { success: true };
  }

  generateOrderNumber() {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    const db = getDatabase();
    const countStmt = db.prepare(`
      SELECT COUNT(*) as count FROM orders
      WHERE order_number LIKE ?
    `);

    const prefix = `${year}${month}${day}`;
    const result = countStmt.get(`${prefix}%`);
    const sequence = (result.count + 1).toString().padStart(4, '0');

    return `${prefix}-${sequence}`;
  }
}

module.exports = new TicketService();
