const { getDatabase } = require('./db');

class CustomerService {
  getAll() {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM customers ORDER BY last_name, first_name');
    return stmt.all();
  }

  getById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM customers WHERE id = ?');
    return stmt.get(id);
  }

  create(customer) {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO customers (first_name, last_name, phone, email, address, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      customer.firstName,
      customer.lastName,
      customer.phone,
      customer.email || null,
      customer.address || null,
      customer.notes || null
    );

    return this.getById(result.lastInsertRowid);
  }

  update(customer) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE customers
      SET first_name = ?, last_name = ?, phone = ?, email = ?, address = ?, notes = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(
      customer.firstName,
      customer.lastName,
      customer.phone,
      customer.email || null,
      customer.address || null,
      customer.notes || null,
      customer.id
    );

    return this.getById(customer.id);
  }

  delete(id) {
    const db = getDatabase();

    // Check if customer has orders
    const orderCheck = db.prepare('SELECT COUNT(*) as count FROM tickets WHERE customer_id = ?');
    const result = orderCheck.get(id);

    if (result.count > 0) {
      throw new Error('Cannot delete customer with existing tickets. Archive instead.');
    }

    const stmt = db.prepare('DELETE FROM customers WHERE id = ?');
    stmt.run(id);
    return { success: true };
  }

  search(query) {
    const db = getDatabase();
    const searchPattern = `%${query}%`;
    const stmt = db.prepare(`
      SELECT * FROM customers
      WHERE first_name LIKE ? OR last_name LIKE ? OR phone LIKE ? OR email LIKE ?
      ORDER BY last_name, first_name
    `);

    return stmt.all(searchPattern, searchPattern, searchPattern, searchPattern);
  }

  getCustomerOrders(customerId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT t.*, o.order_number, o.status as order_status
      FROM tickets t
      LEFT JOIN orders o ON t.id = o.ticket_id
      WHERE t.customer_id = ?
      ORDER BY t.created_at DESC
    `);

    return stmt.all(customerId);
  }
}

module.exports = new CustomerService();
