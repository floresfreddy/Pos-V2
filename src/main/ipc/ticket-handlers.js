const { ipcMain } = require('electron');
const ticketService = require('../database/tickets');

function registerTicketHandlers() {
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

  // Order-related handlers (unified into ticket)
  ipcMain.handle('ticket:get-all', async (event, filters) => {
    try {
      return ticketService.getAll(filters);
    } catch (error) {
      console.error('Error getting tickets:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:update-status', async (event, id, status) => {
    try {
      return ticketService.updateStatus(id, status);
    } catch (error) {
      console.error('Error updating ticket status:', error);
      throw error;
    }
  });

  ipcMain.handle('ticket:update', async (event, ticket) => {
    try {
      return ticketService.update(ticket);
    } catch (error) {
      console.error('Error updating ticket:', error);
      throw error;
    }
  });
}

module.exports = { registerTicketHandlers };
