// Main application controller
class App {
  constructor() {
    this.currentPage = null;
    this.pageContainer = document.getElementById('page-container');
    this.init();
  }

  init() {
    // Load home page by default
    this.navigate('home');
  }

  navigate(page) {
    this.currentPage = page;
    this.renderPage(page);
  }

  renderPage(page) {
    switch (page) {
      case 'home':
        this.renderHome();
        break;
      case 'start-ticket':
        this.renderStartTicket();
        break;
      case 'customers':
        this.renderCustomers();
        break;
      case 'orders':
        this.renderOrders();
        break;
      case 'settings':
        this.renderSettings();
        break;
      default:
        this.renderHome();
    }
  }

  renderHome() {
    this.pageContainer.innerHTML = `
      <div class="home-screen">
        <div class="home-logo">Dry Clean POS</div>
        <div class="home-subtitle">AI-Powered Dry Cleaning Management</div>
        <div class="home-buttons">
          <button class="home-button" onclick="app.navigate('start-ticket')">
            <div class="home-button-icon">🎫</div>
            <div>Start Ticket</div>
          </button>
          <button class="home-button" onclick="app.navigate('customers')">
            <div class="home-button-icon">👥</div>
            <div>Customers</div>
          </button>
          <button class="home-button" onclick="app.navigate('orders')">
            <div class="home-button-icon">📦</div>
            <div>Orders</div>
          </button>
          <button class="home-button" onclick="app.navigate('settings')">
            <div class="home-button-icon">⚙️</div>
            <div>Settings</div>
          </button>
        </div>
        <div class="home-version">Version 0.1.0</div>
      </div>
    `;
  }

  renderStartTicket() {
    this.pageContainer.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Start Ticket</h1>
        <button class="back-button" onclick="app.navigate('home')">← Back to Home</button>
      </div>
      <div class="page-content" id="ticket-content">
        <div class="card">
          <h2 class="card-title">Select Customer</h2>
          <div class="form-group">
            <label class="form-label">Search Customer</label>
            <input type="text" class="form-input" id="customer-search" placeholder="Search by name or phone...">
          </div>
          <div id="customer-search-results"></div>
          <div class="mt-20">
            <button class="btn" onclick="ticketManager.showNewCustomerForm()">+ New Customer</button>
          </div>
        </div>
      </div>
    `;

    // Initialize ticket manager
    if (typeof ticketManager !== 'undefined') {
      ticketManager.init();
    }
  }

  renderCustomers() {
    this.pageContainer.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Customers</h1>
        <button class="back-button" onclick="app.navigate('home')">← Back to Home</button>
      </div>
      <div class="page-content">
        <div class="card">
          <div class="flex-between mb-20">
            <h2 class="card-title">Customer List</h2>
            <button class="btn" onclick="customerManager.showAddCustomerModal()">+ Add Customer</button>
          </div>
          <div class="form-group">
            <input type="text" class="form-input" id="customer-search" placeholder="Search customers..." onkeyup="customerManager.search(this.value)">
          </div>
          <div id="customer-list"></div>
        </div>
      </div>
    `;

    // Initialize customer manager
    if (typeof customerManager !== 'undefined') {
      customerManager.init();
    }
  }

  renderOrders() {
    this.pageContainer.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Orders</h1>
        <button class="back-button" onclick="app.navigate('home')">← Back to Home</button>
      </div>
      <div class="page-content">
        <div class="card">
          <h2 class="card-title">Order List</h2>
          <div class="form-group">
            <label class="form-label">Filter by Status</label>
            <select class="form-input" id="status-filter" onchange="orderManager.filterByStatus(this.value)">
              <option value="">All Orders</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="ready">Ready</option>
              <option value="out_for_delivery">Out for Delivery</option>
              <option value="delivered">Delivered</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div id="order-list"></div>
        </div>
      </div>
    `;

    // Initialize order manager
    if (typeof orderManager !== 'undefined') {
      orderManager.init();
    }
  }

  renderSettings() {
    this.pageContainer.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Settings</h1>
        <button class="back-button" onclick="app.navigate('home')">← Back to Home</button>
      </div>
      <div class="page-content">
        <div class="card">
          <h2 class="card-title">Device Settings</h2>
          <div id="device-form">
            <div class="form-group">
              <label class="form-label">Camera Device</label>
              <select class="form-input" id="camera-device">
                <option value="">Loading cameras...</option>
              </select>
            </div>
            <button class="btn" onclick="settingsManager.saveDeviceSettings()">Save Device Settings</button>
          </div>
        </div>

        <div class="card">
          <h2 class="card-title">Pricing Configuration</h2>
          <div id="pricing-form">
            <div class="form-group">
              <label class="form-label">Shirt</label>
              <input type="number" class="form-input" id="price-shirt" step="0.01" min="0">
            </div>
            <div class="form-group">
              <label class="form-label">Pants</label>
              <input type="number" class="form-input" id="price-pants" step="0.01" min="0">
            </div>
            <div class="form-group">
              <label class="form-label">Dress</label>
              <input type="number" class="form-input" id="price-dress" step="0.01" min="0">
            </div>
            <div class="form-group">
              <label class="form-label">Jacket</label>
              <input type="number" class="form-input" id="price-jacket" step="0.01" min="0">
            </div>
            <div class="form-group">
              <label class="form-label">Suit</label>
              <input type="number" class="form-input" id="price-suit" step="0.01" min="0">
            </div>
            <div class="form-group">
              <label class="form-label">Coat</label>
              <input type="number" class="form-input" id="price-coat" step="0.01" min="0">
            </div>
            <div class="form-group">
              <label class="form-label">Tax Rate (%)</label>
              <input type="number" class="form-input" id="tax-rate" step="0.01" min="0" max="100">
            </div>
            <button class="btn" onclick="settingsManager.savePricing()">Save Settings</button>
          </div>
        </div>
      </div>
    `;

    // Initialize settings manager
    if (typeof settingsManager !== 'undefined') {
      settingsManager.init();
    }
  }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey) {
    switch (e.key.toLowerCase()) {
      case 's':
        e.preventDefault();
        app.navigate('start-ticket');
        break;
      case 'c':
        e.preventDefault();
        app.navigate('customers');
        break;
      case 'o':
        e.preventDefault();
        app.navigate('orders');
        break;
      case 't':
        e.preventDefault();
        app.navigate('settings');
        break;
    }
  }
});
