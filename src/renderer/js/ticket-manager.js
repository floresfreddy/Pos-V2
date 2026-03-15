// Ticket management functionality
class TicketManager {
  constructor() {
    this.currentTicket = null;
    this.selectedCustomer = null;
    this.items = [];
    this.cameraActive = false;
    this.capturedImageData = null;
    this.currentImagePath = null;
  }

  async init() {
    // Check if there's a draft ticket
    const draft = await window.api.tickets.getDraft();
    if (draft) {
      this.currentTicket = draft;
      this.selectedCustomer = {
        id: draft.customer_id,
        first_name: draft.first_name,
        last_name: draft.last_name,
        phone: draft.phone
      };
      this.items = draft.items || [];
      this.renderTicketForm();
    } else {
      this.renderCustomerSelection();
    }
  }

  renderCustomerSelection() {
    const searchInput = document.getElementById('customer-search');
    if (searchInput) {
      searchInput.addEventListener('input', async (e) => {
        const query = e.target.value;
        if (query.length > 2) {
          const customers = await window.api.customers.search(query);
          this.renderSearchResults(customers);
        }
      });
    }
  }

  renderSearchResults(customers) {
    const resultsElement = document.getElementById('customer-search-results');
    if (!resultsElement) return;

    if (customers.length === 0) {
      resultsElement.innerHTML = '<p>No customers found</p>';
      return;
    }

    const html = `
      <table class="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${customers.map(customer => `
            <tr>
              <td>${customer.first_name} ${customer.last_name}</td>
              <td>${customer.phone}</td>
              <td>
                <button class="btn" onclick="ticketManager.selectCustomer(${customer.id})">Select</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    resultsElement.innerHTML = html;
  }

  async selectCustomer(customerId) {
    try {
      const customer = await window.api.customers.getById(customerId);
      this.selectedCustomer = customer;

      // Create new ticket
      this.currentTicket = await window.api.tickets.create(customerId);
      this.items = [];

      this.renderTicketForm();
    } catch (error) {
      console.error('Error selecting customer:', error);
      alert('Failed to create ticket');
    }
  }

  showNewCustomerForm() {
    const modalHtml = `
      <div class="modal active" id="new-customer-modal">
        <div class="modal-content">
          <div class="modal-header">New Customer</div>
          <form id="quick-customer-form">
            <div class="form-group">
              <label class="form-label">First Name *</label>
              <input type="text" class="form-input" id="quick-first-name" required>
            </div>
            <div class="form-group">
              <label class="form-label">Last Name *</label>
              <input type="text" class="form-input" id="quick-last-name" required>
            </div>
            <div class="form-group">
              <label class="form-label">Phone *</label>
              <input type="tel" class="form-input" id="quick-phone" required>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" onclick="ticketManager.closeNewCustomerModal()">Cancel</button>
              <button type="submit" class="btn">Create & Select</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);

    document.getElementById('quick-customer-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.createAndSelectCustomer();
    });
  }

  async createAndSelectCustomer() {
    const customerData = {
      firstName: document.getElementById('quick-first-name').value,
      lastName: document.getElementById('quick-last-name').value,
      phone: document.getElementById('quick-phone').value
    };

    try {
      const customer = await window.api.customers.create(customerData);
      this.closeNewCustomerModal();
      await this.selectCustomer(customer.id);
    } catch (error) {
      console.error('Error creating customer:', error);
      alert('Failed to create customer');
    }
  }

  closeNewCustomerModal() {
    const modal = document.getElementById('new-customer-modal');
    if (modal) {
      modal.remove();
    }
  }

  renderTicketForm() {
    const content = document.getElementById('ticket-content');
    if (!content) return;

    content.innerHTML = `
      <div class="card">
        <div class="flex-between mb-20">
          <div>
            <h2 class="card-title">Ticket for ${this.selectedCustomer.first_name} ${this.selectedCustomer.last_name}</h2>
            <p>Phone: ${this.selectedCustomer.phone}</p>
          </div>
          <div>
            <button class="btn btn-danger" onclick="ticketManager.cancelTicket()">Cancel Ticket</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">Add Item</h2>
        <div class="camera-section mb-20">
          <div class="flex-between mb-20">
            <h3>Camera Capture</h3>
            <div class="flex-gap">
              <button type="button" class="btn btn-secondary" id="toggle-camera-btn" onclick="ticketManager.toggleCamera()">Start Camera</button>
              <button type="button" class="btn" id="capture-btn" onclick="ticketManager.captureImage()" disabled>Capture Image</button>
            </div>
          </div>
          <div class="camera-preview-container" id="camera-container" style="display: none;">
            <video id="camera-preview" autoplay playsinline style="width: 100%; max-height: 400px; background: #000; border-radius: 8px;"></video>
          </div>
          <div id="captured-image-container" style="display: none;">
            <img id="captured-image" style="width: 100%; max-height: 400px; border-radius: 8px;" />
            <div class="mt-20 flex-gap">
              <button type="button" class="btn btn-secondary" onclick="ticketManager.retakeImage()">Retake</button>
              <button type="button" class="btn" onclick="ticketManager.useImage()">Use This Image</button>
            </div>
          </div>
        </div>
        <p class="mb-20"><strong>Note:</strong> AI identification coming soon. Manual entry for now.</p>
        <form id="item-form">
          <div class="form-group">
            <label class="form-label">Clothing Type</label>
            <select class="form-input" id="item-type" required>
              <option value="">Select type...</option>
              <option value="shirt">Shirt</option>
              <option value="pants">Pants</option>
              <option value="dress">Dress</option>
              <option value="jacket">Jacket</option>
              <option value="suit">Suit</option>
              <option value="coat">Coat</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Color</label>
            <input type="text" class="form-input" id="item-color" required>
          </div>
          <div class="form-group">
            <label class="form-label">Pattern</label>
            <input type="text" class="form-input" id="item-pattern" placeholder="e.g., solid, striped, plaid" required>
          </div>
          <div class="form-group">
            <label class="form-label">Material (Voice input coming soon)</label>
            <input type="text" class="form-input" id="item-material" placeholder="e.g., cotton, wool, silk">
          </div>
          <div class="form-group">
            <label class="form-label">Notes (Voice input coming soon)</label>
            <textarea class="form-input" id="item-notes" rows="3"></textarea>
          </div>
          <button type="submit" class="btn">Add Item to Ticket</button>
        </form>
      </div>

      <div class="card">
        <h2 class="card-title">Items in Ticket</h2>
        <div id="ticket-items"></div>
        <div class="flex-between mt-20">
          <div>
            <strong>Total: $<span id="ticket-total">0.00</span></strong>
          </div>
          <div>
            <button class="btn btn-success" onclick="ticketManager.finalizeTicket()" ${this.items.length === 0 ? 'disabled' : ''}>Finalize Ticket</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('item-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.addItem();
    });

    // Auto-load pricing when type is selected
    document.getElementById('item-type').addEventListener('change', async (e) => {
      const type = e.target.value;
      if (type) {
        const price = await this.getPrice(type);
        console.log(`Price for ${type}: $${price}`);
      }
    });

    this.renderItems();
  }

  async getPrice(type) {
    try {
      const priceKey = `pricing.${type}`;
      const price = await window.api.settings.get(priceKey);
      return parseFloat(price) || 0;
    } catch (error) {
      console.error('Error getting price:', error);
      return 0;
    }
  }

  async addItem() {
    const type = document.getElementById('item-type').value;
    const color = document.getElementById('item-color').value;
    const pattern = document.getElementById('item-pattern').value;
    const material = document.getElementById('item-material').value;
    const notes = document.getElementById('item-notes').value;

    const price = await this.getPrice(type);

    const itemData = {
      ticketId: this.currentTicket.id,
      type,
      color,
      pattern,
      material,
      notes,
      price,
      imageUrl: this.currentImagePath || null
    };

    try {
      const item = await window.api.tickets.addItem(itemData);
      this.items.push(item);

      // Clear form and image path
      document.getElementById('item-form').reset();
      this.currentImagePath = null;

      this.renderItems();
      this.updateTotal();
    } catch (error) {
      console.error('Error adding item:', error);
      alert('Failed to add item');
    }
  }

  renderItems() {
    const itemsElement = document.getElementById('ticket-items');
    if (!itemsElement) return;

    if (this.items.length === 0) {
      itemsElement.innerHTML = '<p>No items added yet</p>';
      return;
    }

    const html = `
      <table class="table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Color</th>
            <th>Pattern</th>
            <th>Material</th>
            <th>Price</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${this.items.map(item => `
            <tr>
              <td>${item.type}</td>
              <td>${item.color}</td>
              <td>${item.pattern}</td>
              <td>${item.material || '-'}</td>
              <td>$${item.price.toFixed(2)}</td>
              <td>
                <button class="btn btn-danger" onclick="ticketManager.deleteItem(${item.id})">Delete</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    itemsElement.innerHTML = html;
  }

  async deleteItem(id) {
    if (!confirm('Remove this item from the ticket?')) {
      return;
    }

    try {
      await window.api.tickets.deleteItem(id);
      this.items = this.items.filter(item => item.id !== id);
      this.renderItems();
      this.updateTotal();
    } catch (error) {
      console.error('Error deleting item:', error);
      alert('Failed to delete item');
    }
  }

  updateTotal() {
    const total = this.items.reduce((sum, item) => sum + item.price, 0);
    const totalElement = document.getElementById('ticket-total');
    if (totalElement) {
      totalElement.textContent = total.toFixed(2);
    }
  }

  async finalizeTicket() {
    if (this.items.length === 0) {
      alert('Please add at least one item to the ticket');
      return;
    }

    if (!confirm('Finalize this ticket and create an order?')) {
      return;
    }

    try {
      await window.api.tickets.finalize(this.currentTicket.id);
      alert('Ticket finalized successfully! Order created.');
      app.navigate('home');
    } catch (error) {
      console.error('Error finalizing ticket:', error);
      alert('Failed to finalize ticket');
    }
  }

  async cancelTicket() {
    if (!confirm('Cancel this ticket? All items will be lost.')) {
      return;
    }

    // Delete all items
    for (const item of this.items) {
      await window.api.tickets.deleteItem(item.id);
    }

    // Stop camera if active
    if (this.cameraActive) {
      window.cameraManager.stopCamera();
    }

    app.navigate('home');
  }

  async toggleCamera() {
    const toggleBtn = document.getElementById('toggle-camera-btn');
    const captureBtn = document.getElementById('capture-btn');
    const cameraContainer = document.getElementById('camera-container');
    const videoElement = document.getElementById('camera-preview');

    if (this.cameraActive) {
      // Stop camera
      window.cameraManager.stopCamera();
      this.cameraActive = false;
      toggleBtn.textContent = 'Start Camera';
      captureBtn.disabled = true;
      cameraContainer.style.display = 'none';
    } else {
      // Start camera
      try {
        // Get saved camera device from settings
        const savedDeviceId = await window.api.settings.get('device.camera');

        const stream = await window.cameraManager.startCamera(savedDeviceId);
        videoElement.srcObject = stream;
        window.cameraManager.attachToVideo(videoElement);

        this.cameraActive = true;
        toggleBtn.textContent = 'Stop Camera';
        captureBtn.disabled = false;
        cameraContainer.style.display = 'block';

        // Hide captured image if showing
        const capturedContainer = document.getElementById('captured-image-container');
        if (capturedContainer) {
          capturedContainer.style.display = 'none';
        }
      } catch (error) {
        console.error('Error starting camera:', error);
        alert('Failed to start camera: ' + error.message);
      }
    }
  }

  async captureImage() {
    try {
      const imageData = await window.cameraManager.captureImage();
      this.capturedImageData = imageData;

      // Show captured image
      const capturedImg = document.getElementById('captured-image');
      const capturedContainer = document.getElementById('captured-image-container');
      const cameraContainer = document.getElementById('camera-container');

      capturedImg.src = imageData.dataUrl;
      capturedContainer.style.display = 'block';
      cameraContainer.style.display = 'none';

      // Stop camera
      window.cameraManager.stopCamera();
      this.cameraActive = false;
      document.getElementById('toggle-camera-btn').textContent = 'Start Camera';
      document.getElementById('capture-btn').disabled = true;

      console.log('Image captured successfully');
    } catch (error) {
      console.error('Error capturing image:', error);
      alert('Failed to capture image');
    }
  }

  retakeImage() {
    this.capturedImageData = null;
    const capturedContainer = document.getElementById('captured-image-container');
    capturedContainer.style.display = 'none';

    // Restart camera
    this.toggleCamera();
  }

  async useImage() {
    if (!this.capturedImageData) {
      alert('No image captured');
      return;
    }

    try {
      // Save image to filesystem
      const imagePath = await window.api.image.save(this.capturedImageData.dataUrl);
      console.log('Image saved to:', imagePath);

      // Store image path for later use when adding item
      this.currentImagePath = imagePath;

      // Hide the captured image container
      const capturedContainer = document.getElementById('captured-image-container');
      capturedContainer.style.display = 'none';

      alert('Image saved! AI analysis coming soon. Please enter item details manually.');

      // TODO: Trigger AI analysis here
      // const aiResults = await window.api.ai.analyzeImage(this.capturedImageData);
      // Pre-fill form fields with AI results
      // document.getElementById('item-type').value = aiResults.type;
      // document.getElementById('item-color').value = aiResults.color;
      // document.getElementById('item-pattern').value = aiResults.pattern;
    } catch (error) {
      console.error('Error saving image:', error);
      alert('Failed to save image: ' + error.message);
    }
  }
}

// Create global instance
window.ticketManager = new TicketManager();
