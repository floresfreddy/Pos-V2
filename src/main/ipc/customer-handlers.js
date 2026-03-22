const { ipcMain } = require('electron');
const customerService = require('../database/customers');

function registerCustomerHandlers() {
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
}

module.exports = { registerCustomerHandlers };
