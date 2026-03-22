const { ipcMain } = require('electron');
const aiService = require('../services/ai-service');
const imageService = require('../services/image-service');
const trainingService = require('../services/training-service');

function registerAIHandlers() {
  ipcMain.handle('ai:analyze-image', async (event, imageData) => {
    try {
      let imagePath;

      if (imageData.path) {
        imagePath = imageService.getImagePath(imageData.path);
      } else if (imageData.dataUrl) {
        const relativePath = await imageService.saveImage(imageData.dataUrl);
        imagePath = imageService.getImagePath(relativePath);
      } else {
        throw new Error('Invalid image data: must provide either path or dataUrl');
      }

      return await aiService.analyzeImage(imagePath);
    } catch (error) {
      console.error('Error analyzing image:', error);
      return {
        success: false,
        error: {
          code: 'ANALYSIS_FAILED',
          message: error.message,
          fallback: 'manual_entry'
        },
        predictions: null,
        metadata: {
          timestamp: new Date().toISOString()
        }
      };
    }
  });

  ipcMain.handle('ai:get-stats', async () => {
    try {
      return aiService.getStats();
    } catch (error) {
      console.error('Error getting AI stats:', error);
      throw error;
    }
  });

  // Training handlers
  ipcMain.handle('training:record', async (event, data) => {
    try {
      return trainingService.recordPrediction(data);
    } catch (error) {
      console.error('Error recording training data:', error);
      throw error;
    }
  });

  ipcMain.handle('training:export', async (event, options) => {
    try {
      return trainingService.exportTrainingData(options || {});
    } catch (error) {
      console.error('Error exporting training data:', error);
      throw error;
    }
  });

  ipcMain.handle('training:get-stats', async (event, days) => {
    try {
      return trainingService.getAccuracyStats(days || 30);
    } catch (error) {
      console.error('Error getting training stats:', error);
      throw error;
    }
  });

  ipcMain.handle('training:get-recent-corrections', async (event, limit) => {
    try {
      return trainingService.getRecentCorrections(limit || 10);
    } catch (error) {
      console.error('Error getting recent corrections:', error);
      throw error;
    }
  });
}

module.exports = { registerAIHandlers };
