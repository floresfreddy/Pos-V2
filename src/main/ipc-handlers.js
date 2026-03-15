const { ipcMain } = require('electron');
const customerService = require('./database/customers');
const ticketService = require('./database/tickets');
const orderService = require('./database/orders');
const settingsService = require('./database/settings');
const imageService = require('./services/image-service');

function registerIPCHandlers() {
  // Customer handlers
  ipcMain.handle('customer:get-all', async () => {
    try {
      return customerService.getAll();
    } catch (error) {
      console.error('Error getting customers:', error);
      throw error;
    }
  });

  ipcMain.handle('customer:get-by-id', async (event, id) => {
    try {
      return customerService.getById(id);
    } catch (error) {
      console.error('Error getting customer:', error);
      throw error;
    }
  });

  ipcMain.handle('customer:create', async (event, customer) => {
    try {
      return customerService.create(customer);
    } catch (error) {
      console.error('Error creating customer:', error);
      throw error;
    }
  });

  ipcMain.handle('customer:update', async (event, customer) => {
    try {
      return customerService.update(customer);
    } catch (error) {
      console.error('Error updating customer:', error);
      throw error;
    }
  });

  ipcMain.handle('customer:delete', async (event, id) => {
    try {
      return customerService.delete(id);
    } catch (error) {
      console.error('Error deleting customer:', error);
      throw error;
    }
  });

  ipcMain.handle('customer:search', async (event, query) => {
    try {
      return customerService.search(query);
    } catch (error) {
      console.error('Error searching customers:', error);
      throw error;
    }
  });

  // Ticket handlers
  ipcMain.handle('ticket:create', async (event, customerId) => {
    try {
      return ticketService.create(customerId);
    } catch (error) {
      console.error('Error creating ticket:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:get-by-id', async (event, id) => {
    try {
      return ticketService.getById(id);
    } catch (error) {
      console.error('Error getting ticket:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:get-draft', async () => {
    try {
      return ticketService.getDraft();
    } catch (error) {
      console.error('Error getting draft ticket:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:add-item', async (event, item) => {
    try {
      return ticketService.addItem(item);
    } catch (error) {
      console.error('Error adding item to ticket:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:update-item', async (event, item) => {
    try {
      return ticketService.updateItem(item);
    } catch (error) {
      console.error('Error updating item:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:delete-item', async (event, id) => {
    try {
      return ticketService.deleteItem(id);
    } catch (error) {
      console.error('Error deleting item:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:finalize', async (event, id) => {
    try {
      return ticketService.finalize(id);
    } catch (error) {
      console.error('Error finalizing ticket:', error);
      throw error;
    }
  });

  // Order handlers
  ipcMain.handle('order:get-all', async (event, filters) => {
    try {
      return orderService.getAll(filters);
    } catch (error) {
      console.error('Error getting orders:', error);
      throw error;
    }
  });

  ipcMain.handle('order:get-by-id', async (event, id) => {
    try {
      return orderService.getById(id);
    } catch (error) {
      console.error('Error getting order:', error);
      throw error;
    }
  });

  ipcMain.handle('order:update-status', async (event, id, status) => {
    try {
      return orderService.updateStatus(id, status);
    } catch (error) {
      console.error('Error updating order status:', error);
      throw error;
    }
  });

  ipcMain.handle('order:update', async (event, order) => {
    try {
      return orderService.update(order);
    } catch (error) {
      console.error('Error updating order:', error);
      throw error;
    }
  });

  // Settings handlers
  ipcMain.handle('settings:get', async (event, key) => {
    try {
      return settingsService.get(key);
    } catch (error) {
      console.error('Error getting setting:', error);
      throw error;
    }
  });

  ipcMain.handle('settings:get-all', async () => {
    try {
      return settingsService.getAll();
    } catch (error) {
      console.error('Error getting settings:', error);
      throw error;
    }
  });

  ipcMain.handle('settings:set', async (event, key, value) => {
    try {
      return settingsService.set(key, value);
    } catch (error) {
      console.error('Error setting value:', error);
      throw error;
    }
  });

  // Image handlers
  ipcMain.handle('image:save', async (event, base64Data, filename) => {
    try {
      return imageService.saveImage(base64Data, filename);
    } catch (error) {
      console.error('Error saving image:', error);
      throw error;
    }
  });

  ipcMain.handle('image:get-path', async (event, relativePath) => {
    try {
      return imageService.getImagePath(relativePath);
    } catch (error) {
      console.error('Error getting image path:', error);
      throw error;
    }
  });

  ipcMain.handle('image:delete', async (event, relativePath) => {
    try {
      return imageService.deleteImage(relativePath);
    } catch (error) {
      console.error('Error deleting image:', error);
      throw error;
    }
  });

  console.log('IPC handlers registered');
}

module.exports = { registerIPCHandlers };
