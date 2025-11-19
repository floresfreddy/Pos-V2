// Settings management functionality
class SettingsManager {
  constructor() {
    this.settings = {};
  }

  async init() {
    await this.loadSettings();
    this.populateForm();
  }

  async loadSettings() {
    try {
      this.settings = await window.api.settings.getAll();
    } catch (error) {
      console.error('Error loading settings:', error);
      alert('Failed to load settings');
    }
  }

  populateForm() {
    // Populate pricing fields
    const pricingFields = ['shirt', 'pants', 'dress', 'jacket', 'suit', 'coat'];

    pricingFields.forEach(field => {
      const element = document.getElementById(`price-${field}`);
      if (element) {
        const value = this.settings[`pricing.${field}`];
        element.value = value || '0.00';
      }
    });

    // Populate tax rate
    const taxRateElement = document.getElementById('tax-rate');
    if (taxRateElement) {
      const taxRate = parseFloat(this.settings['pricing.tax_rate'] || '0') * 100;
      taxRateElement.value = taxRate.toFixed(2);
    }
  }

  async savePricing() {
    const pricingData = {
      'pricing.shirt': document.getElementById('price-shirt').value,
      'pricing.pants': document.getElementById('price-pants').value,
      'pricing.dress': document.getElementById('price-dress').value,
      'pricing.jacket': document.getElementById('price-jacket').value,
      'pricing.suit': document.getElementById('price-suit').value,
      'pricing.coat': document.getElementById('price-coat').value,
      'pricing.tax_rate': (parseFloat(document.getElementById('tax-rate').value) / 100).toString()
    };

    try {
      for (const [key, value] of Object.entries(pricingData)) {
        await window.api.settings.set(key, value);
      }

      alert('Settings saved successfully!');
      await this.loadSettings();
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Failed to save settings');
    }
  }
}

// Create global instance
window.settingsManager = new SettingsManager();
