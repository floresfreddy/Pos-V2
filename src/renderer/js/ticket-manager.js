// Ticket management functionality
class TicketManager {
  constructor() {
    this.currentTicket = null;
    this.selectedCustomer = null;
    this.items = [];
    this.cameraActive = false;
    this.capturedImageData = null;
    this.currentImagePath = null;
    this.lastAIPredictions = null; // Store AI predictions for training data
    this.taxRate = 0; // Loaded from settings; applied to ticket totals
  }

  async init() {
    await this.loadTaxRate();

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
              <td>${escapeHtml(customer.first_name)} ${escapeHtml(customer.last_name)}</td>
              <td>${escapeHtml(customer.phone)}</td>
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
            <h2 class="card-title">Ticket for ${escapeHtml(this.selectedCustomer.first_name)} ${escapeHtml(this.selectedCustomer.last_name)}</h2>
            <p>Phone: ${escapeHtml(this.selectedCustomer.phone)}</p>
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
            <label class="form-label">Material</label>
            <div class="input-with-voice">
              <input type="text" class="form-input" id="item-material" placeholder="e.g., cotton, wool, silk">
              <button type="button" class="voice-btn" onclick="ticketManager.startVoiceInput('item-material')" title="Voice input">
                🎤
              </button>
            </div>
            <div id="material-voice-indicator" class="voice-indicator"></div>
          </div>
          <div class="form-group">
            <label class="form-label">Notes</label>
            <div class="input-with-voice">
              <textarea class="form-input" id="item-notes" rows="3" placeholder="Special instructions or notes"></textarea>
              <button type="button" class="voice-btn" onclick="ticketManager.startVoiceInput('item-notes')" title="Voice input">
                🎤
              </button>
            </div>
            <div id="notes-voice-indicator" class="voice-indicator"></div>
          </div>
          <button type="submit" class="btn">Add Item to Ticket</button>
        </form>
      </div>

      <div class="card">
        <h2 class="card-title">Items in Ticket</h2>
        <div id="ticket-items"></div>
        <div class="flex-between mt-20">
          <div class="ticket-totals">
            <div>Subtotal: $<span id="ticket-subtotal">0.00</span></div>
            <div>Tax (<span id="ticket-tax-rate">0</span>%): $<span id="ticket-tax">0.00</span></div>
            <div><strong>Total: $<span id="ticket-total">0.00</span></strong></div>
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

    // Initialize voice recognition
    this.initializeVoice();

    this.renderItems();
    this.updateTotal();
  }

  async loadTaxRate() {
    try {
      this.taxRate = parseFloat(await window.api.settings.get('pricing.tax_rate')) || 0;
    } catch (error) {
      console.error('Error loading tax rate:', error);
      this.taxRate = 0;
    }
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

      // Record training data if AI predictions were made
      if (this.lastAIPredictions && this.currentImagePath) {
        await this.recordTrainingData(item.id, {
          aiPredictions: this.lastAIPredictions,
          actualValues: { type, color, pattern, material },
          imagePath: this.currentImagePath
        });
      }

      // Clear form, image path, and AI state
      document.getElementById('item-form').reset();
      this.currentImagePath = null;
      this.lastAIPredictions = null;

      // Remove AI indicators
      const badges = document.querySelectorAll('.ai-confidence-badge');
      badges.forEach(badge => badge.remove());
      const banners = document.querySelectorAll('.ai-success-banner, .ai-error-banner, .ai-warning-banner');
      banners.forEach(banner => banner.remove());
      const alternatives = document.querySelector('.ai-alternatives');
      if (alternatives) alternatives.remove();

      this.renderItems();
      this.updateTotal();
    } catch (error) {
      console.error('Error adding item:', error);
      alert('Failed to add item');
    }
  }

  async recordTrainingData(clothingItemId, data) {
    try {
      const trainingData = {
        clothingItemId,
        imagePath: data.imagePath,
        ai_type: data.aiPredictions.type.value,
        ai_type_confidence: data.aiPredictions.type.confidence,
        ai_color: data.aiPredictions.color?.value || null,
        ai_color_confidence: data.aiPredictions.color?.confidence || 0,
        ai_pattern: data.aiPredictions.pattern?.value || null,
        ai_pattern_confidence: data.aiPredictions.pattern?.confidence || 0,
        actual_type: data.actualValues.type,
        actual_color: data.actualValues.color,
        actual_pattern: data.actualValues.pattern,
        actual_material: data.actualValues.material || null,
        inferenceTimeMs: data.aiPredictions.metadata?.inferenceTime || 0,
        modelVersion: data.aiPredictions.metadata?.modelVersion || '1.0'
      };

      await window.api.training.record(trainingData);
      console.log('Training data recorded successfully');
    } catch (error) {
      console.error('Failed to record training data:', error);
      // Don't block the main flow if training data recording fails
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
              <td>${escapeHtml(item.type)}</td>
              <td>${escapeHtml(item.color)}</td>
              <td>${escapeHtml(item.pattern)}</td>
              <td>${item.material ? escapeHtml(item.material) : '-'}</td>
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
    const subtotal = this.items.reduce((sum, item) => sum + item.price, 0);
    const taxRate = this.taxRate || 0;
    const tax = Math.round((subtotal * taxRate + Number.EPSILON) * 100) / 100;
    const total = Math.round((subtotal + tax + Number.EPSILON) * 100) / 100;

    const subtotalElement = document.getElementById('ticket-subtotal');
    if (subtotalElement) {
      subtotalElement.textContent = subtotal.toFixed(2);
    }

    const taxRateElement = document.getElementById('ticket-tax-rate');
    if (taxRateElement) {
      taxRateElement.textContent = (taxRate * 100).toFixed(2);
    }

    const taxElement = document.getElementById('ticket-tax');
    if (taxElement) {
      taxElement.textContent = tax.toFixed(2);
    }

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

    try {
      // Deleting the draft ticket cascades to its items, so it isn't left
      // behind as a stale draft that the next ticket would resume.
      if (this.currentTicket) {
        await window.api.tickets.delete(this.currentTicket.id);
      }
    } catch (error) {
      console.error('Error cancelling ticket:', error);
    }

    // Stop camera if active
    if (this.cameraActive) {
      window.cameraManager.stopCamera();
    }

    this.currentTicket = null;
    this.items = [];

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
      // 1. Save image to filesystem
      const imagePath = await window.api.image.save(this.capturedImageData.dataUrl);
      console.log('Image saved to:', imagePath);
      this.currentImagePath = imagePath;

      // 2. Hide camera UI
      const capturedContainer = document.getElementById('captured-image-container');
      capturedContainer.style.display = 'none';

      // 3. Show AI analysis loading state
      this.showAIAnalysisLoading();

      // 4. Trigger AI analysis
      const aiResults = await window.api.ai.analyzeImage({ path: imagePath });
      console.log('AI analysis results:', aiResults);

      // 5. Handle results
      if (aiResults.success && aiResults.predictions.type.value && aiResults.predictions.type.confidence > 0.6) {
        this.applyAIPredictions(aiResults);
        this.showAIConfidenceIndicators(aiResults);
      } else {
        this.hideAIAnalysisLoading();
        if (!aiResults.success) {
          console.warn('AI analysis failed:', aiResults.error);
          this.showAIErrorMessage(aiResults.error.message);
        } else {
          this.showLowConfidenceWarning();
        }
      }
    } catch (error) {
      console.error('Error in AI analysis workflow:', error);
      this.hideAIAnalysisLoading();
      alert('AI analysis failed. Please enter item details manually.');
    }
  }

  showAIAnalysisLoading() {
    const itemForm = document.getElementById('item-form');
    const formContainer = itemForm ? itemForm.parentElement : null;

    if (!formContainer) {
      console.error('Could not find form container');
      return;
    }

    // Remove any existing loading indicator
    const existingIndicator = document.getElementById('ai-loading-indicator');
    if (existingIndicator) {
      existingIndicator.remove();
    }

    const loadingHTML = `
      <div id="ai-loading-indicator" class="ai-loading">
        <div class="spinner"></div>
        <p>Analyzing clothing image with AI...</p>
        <p class="text-small">This usually takes less than 2 seconds</p>
      </div>
    `;
    formContainer.insertAdjacentHTML('afterbegin', loadingHTML);

    // Disable form inputs during analysis
    if (itemForm) {
      itemForm.style.opacity = '0.5';
      itemForm.style.pointerEvents = 'none';
    }
  }

  hideAIAnalysisLoading() {
    const indicator = document.getElementById('ai-loading-indicator');
    if (indicator) {
      indicator.remove();
    }

    const itemForm = document.getElementById('item-form');
    if (itemForm) {
      itemForm.style.opacity = '1';
      itemForm.style.pointerEvents = 'auto';
    }
  }

  applyAIPredictions(aiResults) {
    const { predictions } = aiResults;

    // Pre-fill clothing type
    if (predictions.type && predictions.type.value) {
      const typeSelect = document.getElementById('item-type');
      if (typeSelect) {
        typeSelect.value = predictions.type.value;
        typeSelect.dispatchEvent(new Event('change')); // Trigger price lookup
      }
    }

    // Pre-fill color (if available in future)
    if (predictions.color && predictions.color.value) {
      const colorInput = document.getElementById('item-color');
      if (colorInput) {
        colorInput.value = predictions.color.value;
      }
    }

    // Pre-fill pattern (if available in future)
    if (predictions.pattern && predictions.pattern.value) {
      const patternInput = document.getElementById('item-pattern');
      if (patternInput) {
        patternInput.value = predictions.pattern.value;
      }
    }

    // Store AI predictions for training data collection
    this.lastAIPredictions = predictions;

    this.hideAIAnalysisLoading();
  }

  showAIConfidenceIndicators(aiResults) {
    const { predictions } = aiResults;

    // Add confidence badge to type field
    if (predictions.type && predictions.type.value) {
      const typeSelect = document.getElementById('item-type');
      if (typeSelect) {
        const typeGroup = typeSelect.closest('.form-group');
        if (typeGroup) {
          const label = typeGroup.querySelector('.form-label');
          if (label) {
            const confidence = (predictions.type.confidence * 100).toFixed(0);
            const confidenceClass = this.getConfidenceClass(predictions.type.confidence);
            const badgeHTML = `
              <span class="ai-confidence-badge ${confidenceClass}">
                AI: ${confidence}% confident
              </span>
            `;
            label.insertAdjacentHTML('beforeend', badgeHTML);
          }
        }
      }
    }

    // Show alternatives if confidence is medium
    if (predictions.type.confidence < 0.85 && predictions.type.alternatives && predictions.type.alternatives.length > 0) {
      this.showAlternativeSuggestions(predictions.type.alternatives);
    }

    // Add banner for AI-assisted entry
    const itemForm = document.getElementById('item-form');
    if (itemForm && itemForm.parentElement) {
      const formContainer = itemForm.parentElement;
      const bannerHTML = `
        <div class="ai-success-banner">
          ✓ AI analysis complete. Please verify the details below.
          <span class="text-small">Analysis time: ${aiResults.metadata.inferenceTime}ms</span>
        </div>
      `;
      formContainer.insertAdjacentHTML('afterbegin', bannerHTML);
    }
  }

  getConfidenceClass(confidence) {
    if (confidence >= 0.85) return 'confidence-high';
    if (confidence >= 0.6) return 'confidence-medium';
    return 'confidence-low';
  }

  showAlternativeSuggestions(alternatives) {
    const typeSelect = document.getElementById('item-type');
    if (!typeSelect) return;

    const typeGroup = typeSelect.closest('.form-group');
    if (!typeGroup) return;

    // Remove existing alternatives if any
    const existingAlt = typeGroup.querySelector('.ai-alternatives');
    if (existingAlt) {
      existingAlt.remove();
    }

    const altHTML = `
      <div class="ai-alternatives">
        <p class="text-small">Other possibilities:</p>
        <div class="alternative-buttons">
          ${alternatives.slice(0, 2).map(alt => `
            <button type="button" class="btn-small btn-secondary"
                    onclick="ticketManager.selectAlternative('${escapeHtml(alt.value)}')">
              ${escapeHtml(alt.value)} (${(alt.confidence * 100).toFixed(0)}%)
            </button>
          `).join('')}
        </div>
      </div>
    `;
    typeGroup.insertAdjacentHTML('beforeend', altHTML);
  }

  selectAlternative(value) {
    const typeSelect = document.getElementById('item-type');
    if (typeSelect) {
      typeSelect.value = value;
      typeSelect.dispatchEvent(new Event('change'));
    }

    // Remove alternatives after selection
    const alternatives = document.querySelector('.ai-alternatives');
    if (alternatives) {
      alternatives.remove();
    }

    // Update confidence badge
    const badge = document.querySelector('.ai-confidence-badge');
    if (badge) {
      badge.textContent = 'AI: Manual selection';
      badge.className = 'ai-confidence-badge confidence-manual';
    }
  }

  showAIErrorMessage(message) {
    const itemForm = document.getElementById('item-form');
    if (!itemForm || !itemForm.parentElement) return;

    const errorHTML = `
      <div class="ai-error-banner">
        ⚠ AI analysis unavailable: ${escapeHtml(message)}. Please enter details manually.
      </div>
    `;
    itemForm.parentElement.insertAdjacentHTML('afterbegin', errorHTML);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      const banner = document.querySelector('.ai-error-banner');
      if (banner) banner.remove();
    }, 5000);
  }

  showLowConfidenceWarning() {
    const itemForm = document.getElementById('item-form');
    if (!itemForm || !itemForm.parentElement) return;

    const warningHTML = `
      <div class="ai-warning-banner">
        ⚠ AI confidence too low. Please enter details manually.
      </div>
    `;
    itemForm.parentElement.insertAdjacentHTML('afterbegin', warningHTML);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      const banner = document.querySelector('.ai-warning-banner');
      if (banner) banner.remove();
    }, 5000);
  }

  // ===== Voice Recognition Integration =====

  /**
   * Initialize voice recognition
   */
  initializeVoice() {
    if (!window.voiceManager || !window.voiceManager.isSupported) {
      console.log('[Ticket Manager] Voice recognition not supported');
      return;
    }

    // Set up voice manager callbacks
    window.voiceManager.onTranscript = (fieldId, text, isFinal) => {
      this.handleVoiceTranscript(fieldId, text, isFinal);
    };

    window.voiceManager.onStatusChange = (status) => {
      this.updateVoiceIndicators(status);
    };

    window.voiceManager.onError = (error) => {
      this.handleVoiceError(error);
    };

    // Set up voice commands
    window.voiceManager.onCommand = (command) => {
      this.handleVoiceCommand(command);
    };

    console.log('[Ticket Manager] Voice recognition initialized');
  }

  /**
   * Start voice input for a field
   */
  async startVoiceInput(fieldId) {
    if (!window.voiceManager) {
      alert('Voice recognition is not available');
      return;
    }

    // Show loading indicator for the field
    this.showVoiceIndicator(fieldId, 'listening');

    const success = await window.voiceManager.startFieldDictation(fieldId);
    if (!success) {
      this.hideVoiceIndicator(fieldId);
    }
  }

  /**
   * Handle voice transcript
   */
  handleVoiceTranscript(fieldId, text, isFinal) {
    const field = document.getElementById(fieldId);
    if (!field) return;

    // Update field value
    field.value = text;

    // Update indicator
    if (isFinal) {
      this.showVoiceIndicator(fieldId, 'complete');
      window.voiceManager.playAudioFeedback('success');

      // Hide indicator after 2 seconds
      setTimeout(() => {
        this.hideVoiceIndicator(fieldId);
      }, 2000);
    } else {
      this.showVoiceIndicator(fieldId, 'processing');
    }
  }

  /**
   * Handle voice command
   */
  async handleVoiceCommand(command) {
    console.log('[Ticket Manager] Voice command received:', command);

    const commandResult = window.voiceCommands.parseCommand(command.transcript);

    if (commandResult.matched) {
      await window.voiceCommands.executeCommand(commandResult, {
        finalize_ticket: () => this.finalizeTicket(),
        navigate_new_ticket: () => this.cancelTicket(),
        cancel_command: () => window.voiceCommands.cancelCommand(),
        confirm_command: () => window.voiceCommands.confirmCommand()
      });
    } else {
      // Command not recognized
      window.voiceCommands.showUnrecognizedMessage(command.transcript);
    }
  }

  /**
   * Show voice indicator
   */
  showVoiceIndicator(fieldId, status) {
    const indicatorId = fieldId.replace('item-', '') + '-voice-indicator';
    const indicator = document.getElementById(indicatorId);
    if (!indicator) return;

    const messages = {
      listening: '🎤 Listening...',
      processing: '⏳ Processing...',
      complete: '✓ Done!',
      error: '❌ Error'
    };

    indicator.textContent = messages[status] || '';
    indicator.className = `voice-indicator voice-${status}`;
    indicator.style.display = 'block';
  }

  /**
   * Hide voice indicator
   */
  hideVoiceIndicator(fieldId) {
    const indicatorId = fieldId.replace('item-', '') + '-voice-indicator';
    const indicator = document.getElementById(indicatorId);
    if (indicator) {
      indicator.style.display = 'none';
    }
  }

  /**
   * Update all voice indicators
   */
  updateVoiceIndicators(status) {
    console.log('[Ticket Manager] Voice status:', status);

    // Update voice buttons appearance based on status
    const voiceBtns = document.querySelectorAll('.voice-btn');
    voiceBtns.forEach(btn => {
      if (status === 'listening') {
        btn.classList.add('voice-active');
      } else {
        btn.classList.remove('voice-active');
      }
    });
  }

  /**
   * Handle voice errors
   */
  handleVoiceError(error) {
    console.error('[Ticket Manager] Voice error:', error);

    // Show error message
    const banner = document.createElement('div');
    banner.className = 'voice-error-banner';
    banner.innerHTML = `
      <span>🎤 ${error.message}</span>
      <button class="btn-small" onclick="this.parentElement.remove()">Dismiss</button>
    `;

    const content = document.querySelector('.page-content') || document.body;
    content.insertAdjacentElement('afterbegin', banner);

    // Auto-dismiss after 5 seconds
    setTimeout(() => {
      if (banner.parentElement) {
        banner.remove();
      }
    }, 5000);
  }
}

// Create global instance
window.ticketManager = new TicketManager();
