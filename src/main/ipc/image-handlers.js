const { ipcMain } = require('electron');
const imageService = require('../services/image-service');

function registerImageHandlers() {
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
}

module.exports = { registerImageHandlers };
