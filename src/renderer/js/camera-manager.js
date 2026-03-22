// Camera management functionality
class CameraManager {
  constructor() {
    this.stream = null;
    this.videoElement = null;
    this.devices = [];
    this.currentDeviceId = null;
    this.capturedImage = null;
  }

  async init() {
    await this.loadDevices();
  }

  async loadDevices() {
    try {
      // Request camera permission first
      const tempStream = await navigator.mediaDevices.getUserMedia({ video: true });
      tempStream.getTracks().forEach(track => track.stop());

      // Now enumerate devices
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.devices = devices.filter(device => device.kind === 'videoinput');

      console.log('Available cameras:', this.devices);
      return this.devices;
    } catch (error) {
      console.error('Error accessing camera devices:', error);
      throw new Error('Camera permission denied or no camera available');
    }
  }

  async startCamera(deviceId = null) {
    try {
      // Stop existing stream if any
      this.stopCamera();

      const constraints = {
        video: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.currentDeviceId = deviceId;

      return this.stream;
    } catch (error) {
      console.error('Error starting camera:', error);
      throw new Error('Failed to start camera: ' + error.message);
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    if (this.videoElement) {
      this.videoElement.srcObject = null;
    }
  }

  attachToVideo(videoElement) {
    this.videoElement = videoElement;
    if (this.stream) {
      this.videoElement.srcObject = this.stream;
    }
  }

  async captureImage() {
    if (!this.videoElement) {
      throw new Error('No video element attached');
    }

    // Create canvas to capture image
    const canvas = document.createElement('canvas');
    canvas.width = this.videoElement.videoWidth;
    canvas.height = this.videoElement.videoHeight;

    const context = canvas.getContext('2d');
    context.drawImage(this.videoElement, 0, 0, canvas.width, canvas.height);

    // Convert to blob
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          this.capturedImage = blob;
          resolve({
            blob: blob,
            dataUrl: canvas.toDataURL('image/jpeg', 0.9),
            width: canvas.width,
            height: canvas.height
          });
        } else {
          reject(new Error('Failed to capture image'));
        }
      }, 'image/jpeg', 0.9);
    });
  }

  async saveImage(imageData, filename) {
    // In Electron, we'll save to a specific directory
    const fs = require('fs');
    const path = require('path');

    // This will be handled via IPC to main process
    // For now, return the data URL for display
    return imageData.dataUrl;
  }

  getDevices() {
    return this.devices;
  }

  getCurrentDeviceId() {
    return this.currentDeviceId;
  }

  hasCamera() {
    return this.devices.length > 0;
  }
}

// Create global instance
window.cameraManager = new CameraManager();
