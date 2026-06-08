// Order management functionality
class OrderManager {
  constructor() {
    this.orders = [];
    this.currentFilter = null;
  }

  async init() {
    await this.loadOrders();
    this.render();
  }

  async loadOrders(filters = {}) {
    try {
      this.orders = await window.api.orders.getAll(filters);
    } catch (error) {
      console.error('Error loading orders:', error);
      alert('Failed to load orders');
    }
  }

  async filterByStatus(status) {
    this.currentFilter = status;
    await this.loadOrders({ status: status || undefined });
    this.render();
  }

  render() {
    const listElement = document.getElementById('order-list');
    if (!listElement) return;

    if (this.orders.length === 0) {
      listElement.innerHTML = '<p class="text-center">No orders found</p>';
      return;
    }

    const table = `
      <table class="table">
        <thead>
          <tr>
            <th>Order #</th>
            <th>Customer</th>
            <th>Phone</th>
            <th>Total</th>
            <th>Status</th>
            <th>Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${this.orders.map(order => `
            <tr>
              <td>${escapeHtml(order.order_number)}</td>
              <td>${escapeHtml(order.first_name)} ${escapeHtml(order.last_name)}</td>
              <td>${escapeHtml(order.phone)}</td>
              <td>$${Number(order.total ?? order.total_price ?? 0).toFixed(2)}</td>
              <td><span class="badge badge-${escapeHtml(order.status)}">${this.formatStatus(order.status)}</span></td>
              <td>${new Date(order.created_at).toLocaleDateString()}</td>
              <td>
                <button class="btn btn-secondary" onclick="orderManager.viewOrder(${order.id})">View</button>
                <button class="btn" onclick="orderManager.updateStatusPrompt(${order.id})">Update Status</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    listElement.innerHTML = table;
  }

  formatStatus(status) {
    return status.split('_').map(word =>
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  }

  async viewOrder(id) {
    try {
      const order = await window.api.orders.getById(id);
      this.showOrderModal(order);
    } catch (error) {
      console.error('Error loading order:', error);
      alert('Failed to load order details');
    }
  }

  showOrderModal(order) {
    const modalHtml = `
      <div class="modal active" id="order-modal">
        <div class="modal-content" style="max-width: 700px;">
          <div class="modal-header">Order ${escapeHtml(order.order_number)}</div>

          <div class="mb-20">
            <strong>Customer:</strong> ${escapeHtml(order.first_name)} ${escapeHtml(order.last_name)}<br>
            <strong>Phone:</strong> ${escapeHtml(order.phone)}<br>
            <strong>Address:</strong> ${order.address ? escapeHtml(order.address) : 'N/A'}<br>
            <strong>Status:</strong> <span class="badge badge-${escapeHtml(order.status)}">${this.formatStatus(order.status)}</span><br>
            <strong>Created:</strong> ${new Date(order.created_at).toLocaleString()}<br>
            ${order.scheduled_delivery ? `<strong>Scheduled Delivery:</strong> ${new Date(order.scheduled_delivery).toLocaleString()}<br>` : ''}
            ${order.actual_delivery ? `<strong>Delivered:</strong> ${new Date(order.actual_delivery).toLocaleString()}<br>` : ''}
          </div>

          <div class="mb-20">
            <strong>Items:</strong>
            <table class="table mt-20">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Color</th>
                  <th>Pattern</th>
                  <th>Material</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                ${order.items.map(item => `
                  <tr>
                    <td>${escapeHtml(item.type)}</td>
                    <td>${escapeHtml(item.color)}</td>
                    <td>${escapeHtml(item.pattern)}</td>
                    <td>${item.material ? escapeHtml(item.material) : '-'}</td>
                    <td>$${item.price.toFixed(2)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="mb-20">
            <strong>Subtotal:</strong> $${Number(order.subtotal ?? order.total_price ?? 0).toFixed(2)}<br>
            <strong>Tax (${(Number(order.tax_rate ?? 0) * 100).toFixed(2)}%):</strong> $${Number(order.tax_amount ?? 0).toFixed(2)}<br>
            <strong>Total:</strong> $${Number(order.total ?? order.total_price ?? 0).toFixed(2)}
          </div>

          ${order.delivery_notes ? `
            <div class="mb-20">
              <strong>Delivery Notes:</strong><br>
              ${escapeHtml(order.delivery_notes)}
            </div>
          ` : ''}

          <div class="modal-footer">
            <button class="btn btn-secondary" onclick="orderManager.closeOrderModal()">Close</button>
          </div>
        </div>
      </div>
    `;

    const existingModal = document.getElementById('order-modal');
    if (existingModal) {
      existingModal.remove();
    }

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  closeOrderModal() {
    const modal = document.getElementById('order-modal');
    if (modal) {
      modal.remove();
    }
  }

  updateStatusPrompt(id) {
    const modalHtml = `
      <div class="modal active" id="status-modal">
        <div class="modal-content">
          <div class="modal-header">Update Order Status</div>
          <div class="form-group">
            <label class="form-label">Select New Status</label>
            <select class="form-input" id="new-status">
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="ready">Ready</option>
              <option value="out_for_delivery">Out for Delivery</option>
              <option value="delivered">Delivered</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" onclick="orderManager.closeStatusModal()">Cancel</button>
            <button class="btn" onclick="orderManager.updateStatus(${id})">Update</button>
          </div>
        </div>
      </div>
    `;

    const existingModal = document.getElementById('status-modal');
    if (existingModal) {
      existingModal.remove();
    }

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  async updateStatus(id) {
    const newStatus = document.getElementById('new-status').value;

    try {
      await window.api.orders.updateStatus(id, newStatus);
      this.closeStatusModal();
      await this.loadOrders({ status: this.currentFilter || undefined });
      this.render();
    } catch (error) {
      console.error('Error updating order status:', error);
      alert('Failed to update order status');
    }
  }

  closeStatusModal() {
    const modal = document.getElementById('status-modal');
    if (modal) {
      modal.remove();
    }
  }
}

// Create global instance
window.orderManager = new OrderManager();
