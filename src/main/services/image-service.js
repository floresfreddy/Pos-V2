const fs = require('fs');
const path = require('path');
const { app } = require('electron');

class ImageService {
  constructor() {
    this.imagesDir = null;
  }

  initialize() {
    // Create images directory in user data
    const userDataPath = app.getPath('userData');
    this.imagesDir = path.join(userDataPath, 'images');

    if (!fs.existsSync(this.imagesDir)) {
      fs.mkdirSync(this.imagesDir, { recursive: true });
    }

    console.log('Images directory:', this.imagesDir);
  }

  saveImage(base64Data, filename) {
    if (!this.imagesDir) {
      this.initialize();
    }

    try {
      // Remove data URL prefix if present
      const base64Image = base64Data.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Image, 'base64');

      // Generate unique filename if not provided
      if (!filename) {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(7);
        filename = `item_${timestamp}_${random}.jpg`;
      }

      const filepath = path.join(this.imagesDir, filename);

      // Write file
      fs.writeFileSync(filepath, buffer);

      console.log('Image saved:', filepath);

      // Return relative path to store in database
      return `images/${filename}`;
    } catch (error) {
      console.error('Error saving image:', error);
      throw error;
    }
  }

  getImagePath(relativePath) {
    if (!this.imagesDir) {
      this.initialize();
    }

    const filename = path.basename(relativePath);
    return path.join(this.imagesDir, filename);
  }

  deleteImage(relativePath) {
    try {
      const filepath = this.getImagePath(relativePath);
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
        console.log('Image deleted:', filepath);
      }
    } catch (error) {
      console.error('Error deleting image:', error);
      throw error;
    }
  }

  getImagesDirectory() {
    if (!this.imagesDir) {
      this.initialize();
    }
    return this.imagesDir;
  }
}

module.exports = new ImageService();
