const { getDatabase } = require('./db');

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
      SELECT t.*, c.first_name, c.last_name, c.phone, c.address
      FROM tickets t
      JOIN customers c ON t.customer_id = c.id
      WHERE t.id = ?
    `);

    const ticket = ticketStmt.get(id);

    if (ticket) {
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

    const itemStmt = db.prepare('SELECT ticket_id FROM clothing_items WHERE id = ?');
    const result = itemStmt.get(item.id);
    if (result) {
      this.updateTotal(result.ticket_id);
    }

    return this.getItemById(item.id);
  }

  deleteItem(id) {
    const db = getDatabase();

    const itemStmt = db.prepare('SELECT ticket_id FROM clothing_items WHERE id = ?');
    const result = itemStmt.get(id);

    const stmt = db.prepare('DELETE FROM clothing_items WHERE id = ?');
    stmt.run(id);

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

    const totalStmt = db.prepare('SELECT SUM(price) as total FROM clothing_items WHERE ticket_id = ?');
    const result = totalStmt.get(ticketId);

    const total = result.total || 0;

    const updateStmt = db.prepare(`
      UPDATE tickets
      SET total_price = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    updateStmt.run(total, ticketId);
  }

  finalize(ticketId) {
    const db = getDatabase();

    const orderNumber = this.generateOrderNumber();

    const stmt = db.prepare(`
      UPDATE tickets
      SET status = 'pending', order_number = ?, finalized_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(orderNumber, ticketId);

    return this.getById(ticketId);
  }

  generateOrderNumber() {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    const db = getDatabase();
    const countStmt = db.prepare(`
      SELECT COUNT(*) as count FROM tickets
      WHERE order_number LIKE ?
    `);

    const prefix = `${year}${month}${day}`;
    const result = countStmt.get(`${prefix}%`);
    const sequence = (result.count + 1).toString().padStart(4, '0');

    return `${prefix}-${sequence}`;
  }

  // === Order-related methods (formerly in OrderService) ===

  getAll(filters = {}) {
    const db = getDatabase();
    let query = `
      SELECT t.*, c.first_name, c.last_name, c.phone
      FROM tickets t
      JOIN customers c ON t.customer_id = c.id
      WHERE t.status != 'draft'
    `;

    const params = [];

    if (filters.status) {
      query += ' AND t.status = ?';
      params.push(filters.status);
    }

    if (filters.dateFrom) {
      query += ' AND t.created_at >= ?';
      params.push(filters.dateFrom);
    }

    if (filters.dateTo) {
      query += ' AND t.created_at <= ?';
      params.push(filters.dateTo);
    }

    if (filters.search) {
      query += ` AND (t.order_number LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR c.phone LIKE ?)`;
      const searchPattern = `%${filters.search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    query += ' ORDER BY t.created_at DESC';

    if (filters.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
    }

    const stmt = db.prepare(query);
    return stmt.all(...params);
  }

  updateStatus(id, status) {
    const validStatuses = ['pending', 'processing', 'ready', 'out_for_delivery', 'delivered', 'completed'];

    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status: ${status}`);
    }

    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE tickets
      SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(status, id);

    if (status === 'delivered' || status === 'completed') {
      const deliveryStmt = db.prepare(`
        UPDATE tickets
        SET actual_delivery = CURRENT_TIMESTAMP
        WHERE id = ? AND actual_delivery IS NULL
      `);
      deliveryStmt.run(id);
    }

    return this.getById(id);
  }

  update(ticket) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE tickets
      SET status = ?, scheduled_delivery = ?, delivery_notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(
      ticket.status,
      ticket.scheduledDelivery || null,
      ticket.deliveryNotes || null,
      ticket.id
    );

    if (ticket.status === 'delivered' || ticket.status === 'completed') {
      const deliveryStmt = db.prepare(`
        UPDATE tickets
        SET actual_delivery = CURRENT_TIMESTAMP
        WHERE id = ? AND actual_delivery IS NULL
      `);
      deliveryStmt.run(ticket.id);
    }

    return this.getById(ticket.id);
  }

  getStatistics(dateFrom, dateTo) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT
        COUNT(*) as total_orders,
        SUM(total_price) as total_revenue,
        AVG(total_price) as average_order_value,
        status,
        COUNT(status) as status_count
      FROM tickets
      WHERE status != 'draft'
        AND created_at >= ? AND created_at <= ?
      GROUP BY status
    `);

    return stmt.all(dateFrom || '1970-01-01', dateTo || '2099-12-31');
  }
}

module.exports = new TicketService();
