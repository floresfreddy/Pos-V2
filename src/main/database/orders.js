const { getDatabase } = require('./db');

class OrderService {
  getAll(filters = {}) {
    const db = getDatabase();
    let query = `
      SELECT o.*, t.total_price, t.created_at as ticket_date,
             c.first_name, c.last_name, c.phone
      FROM orders o
      JOIN tickets t ON o.ticket_id = t.id
      JOIN customers c ON t.customer_id = c.id
      WHERE 1=1
    `;

    const params = [];

    if (filters.status) {
      query += ' AND o.status = ?';
      params.push(filters.status);
    }

    if (filters.dateFrom) {
      query += ' AND o.created_at >= ?';
      params.push(filters.dateFrom);
    }

    if (filters.dateTo) {
      query += ' AND o.created_at <= ?';
      params.push(filters.dateTo);
    }

    if (filters.search) {
      query += ` AND (o.order_number LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR c.phone LIKE ?)`;
      const searchPattern = `%${filters.search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    query += ' ORDER BY o.created_at DESC';

    if (filters.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
    }

    const stmt = db.prepare(query);
    return stmt.all(...params);
  }

  getById(id) {
    const db = getDatabase();
    const orderStmt = db.prepare(`
      SELECT o.*, t.total_price, t.customer_id,
             c.first_name, c.last_name, c.phone, c.address
      FROM orders o
      JOIN tickets t ON o.ticket_id = t.id
      JOIN customers c ON t.customer_id = c.id
      WHERE o.id = ?
    `);

    const order = orderStmt.get(id);

    if (order) {
      // Get items for this order
      const itemsStmt = db.prepare(`
        SELECT * FROM clothing_items
        WHERE ticket_id = ?
        ORDER BY created_at
      `);
      order.items = itemsStmt.all(order.ticket_id);
    }

    return order;
  }

  updateStatus(id, status) {
    const validStatuses = ['pending', 'processing', 'ready', 'out_for_delivery', 'delivered', 'completed'];

    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status: ${status}`);
    }

    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE orders
      SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(status, id);
    return this.getById(id);
  }

  update(order) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE orders
      SET status = ?, scheduled_delivery = ?, delivery_notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(
      order.status,
      order.scheduledDelivery || null,
      order.deliveryNotes || null,
      order.id
    );

    if (order.status === 'delivered' || order.status === 'completed') {
      const deliveryStmt = db.prepare(`
        UPDATE orders
        SET actual_delivery = CURRENT_TIMESTAMP
        WHERE id = ? AND actual_delivery IS NULL
      `);
      deliveryStmt.run(order.id);
    }

    return this.getById(order.id);
  }

  getStatistics(dateFrom, dateTo) {
    const db = getDatabase();
    const from = dateFrom || '1970-01-01';
    const to = dateTo || '2099-12-31';

    // Overall totals across the period (single row)
    const overall = db
      .prepare(
        `
      SELECT
        COUNT(*) as total_orders,
        COALESCE(SUM(total), 0) as total_revenue,
        COALESCE(AVG(total), 0) as average_order_value
      FROM orders
      WHERE created_at >= ? AND created_at <= ?
    `
      )
      .get(from, to);

    // Per-status breakdown
    const byStatus = db
      .prepare(
        `
      SELECT
        status,
        COUNT(*) as count,
        COALESCE(SUM(total), 0) as revenue
      FROM orders
      WHERE created_at >= ? AND created_at <= ?
      GROUP BY status
    `
      )
      .all(from, to);

    return { ...overall, byStatus };
  }
}

module.exports = new OrderService();
