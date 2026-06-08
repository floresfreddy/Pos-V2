// Customer management functionality
class CustomerManager {
  constructor() {
    this.customers = [];
    this.currentCustomer = null;
    this.modalElement = null;
  }

  async init() {
    await this.loadCustomers();
    this.render();
  }

  async loadCustomers() {
    try {
      this.customers = await window.api.customers.getAll();
    } catch (error) {
      console.error('Error loading customers:', error);
      alert('Failed to load customers');
    }
  }

  async search(query) {
    if (!query || query.trim() === '') {
      await this.loadCustomers();
    } else {
      try {
        this.customers = await window.api.customers.search(query);
      } catch (error) {
        console.error('Error searching customers:', error);
      }
    }
    this.render();
  }

  render() {
    const listElement = document.getElementById('customer-list');
    if (!listElement) return;

    if (this.customers.length === 0) {
      listElement.innerHTML = '<p class="text-center">No customers found</p>';
      return;
    }

    const table = `
      <table class="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${this.customers.map(customer => `
            <tr>
              <td>${escapeHtml(customer.first_name)} ${escapeHtml(customer.last_name)}</td>
              <td>${escapeHtml(customer.phone)}</td>
              <td>${customer.email ? escapeHtml(customer.email) : '-'}</td>
              <td>
                <button class="btn btn-secondary" onclick="customerManager.editCustomer(${customer.id})">Edit</button>
                <button class="btn btn-danger" onclick="customerManager.deleteCustomer(${customer.id})">Delete</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    listElement.innerHTML = table;
  }

  showAddCustomerModal() {
    this.currentCustomer = null;
    this.showCustomerModal();
  }

  async editCustomer(id) {
    try {
      this.currentCustomer = await window.api.customers.getById(id);
      this.showCustomerModal();
    } catch (error) {
      console.error('Error loading customer:', error);
      alert('Failed to load customer');
    }
  }

  showCustomerModal() {
    const isEdit = this.currentCustomer !== null;
    const customer = this.currentCustomer || {};

    const modalHtml = `
      <div class="modal active" id="customer-modal">
        <div class="modal-content">
          <div class="modal-header">${isEdit ? 'Edit' : 'Add'} Customer</div>
          <form id="customer-form">
            <div class="form-group">
              <label class="form-label">First Name *</label>
              <input type="text" class="form-input" id="first-name" value="${escapeHtml(customer.first_name)}" required>
            </div>
            <div class="form-group">
              <label class="form-label">Last Name *</label>
              <input type="text" class="form-input" id="last-name" value="${escapeHtml(customer.last_name)}" required>
            </div>
            <div class="form-group">
              <label class="form-label">Phone *</label>
              <input type="tel" class="form-input" id="phone" value="${escapeHtml(customer.phone)}" required>
            </div>
            <div class="form-group">
              <label class="form-label">Email</label>
              <input type="email" class="form-input" id="email" value="${escapeHtml(customer.email)}">
            </div>
            <div class="form-group">
              <label class="form-label">Address</label>
              <textarea class="form-input" id="address" rows="3">${escapeHtml(customer.address)}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Notes</label>
              <textarea class="form-input" id="notes" rows="3">${escapeHtml(customer.notes)}</textarea>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" onclick="customerManager.closeModal()">Cancel</button>
              <button type="submit" class="btn">${isEdit ? 'Update' : 'Create'}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const existingModal = document.getElementById('customer-modal');
    if (existingModal) {
      existingModal.remove();
    }

    document.body.insertAdjacentHTML('beforeend', modalHtml);

    document.getElementById('customer-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveCustomer();
    });
  }

  async saveCustomer() {
    const customerData = {
      firstName: document.getElementById('first-name').value,
      lastName: document.getElementById('last-name').value,
      phone: document.getElementById('phone').value,
      email: document.getElementById('email').value,
      address: document.getElementById('address').value,
      notes: document.getElementById('notes').value
    };

    try {
      if (this.currentCustomer) {
        customerData.id = this.currentCustomer.id;
        await window.api.customers.update(customerData);
      } else {
        await window.api.customers.create(customerData);
      }

      this.closeModal();
      await this.loadCustomers();
      this.render();
    } catch (error) {
      console.error('Error saving customer:', error);
      alert('Failed to save customer');
    }
  }

  async deleteCustomer(id) {
    if (!confirm('Are you sure you want to delete this customer?')) {
      return;
    }

    try {
      await window.api.customers.delete(id);
      await this.loadCustomers();
      this.render();
    } catch (error) {
      console.error('Error deleting customer:', error);
      alert(error.message || 'Failed to delete customer');
    }
  }

  closeModal() {
    const modal = document.getElementById('customer-modal');
    if (modal) {
      modal.remove();
    }
  }
}

// Create global instance
window.customerManager = new CustomerManager();
