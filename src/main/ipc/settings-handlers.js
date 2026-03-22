const { ipcMain } = require('electron');
const settingsService = require('../database/settings');

function registerSettingsHandlers() {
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
}

module.exports = { registerSettingsHandlers };
