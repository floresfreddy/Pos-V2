const ort = require('onnxruntime-node');
const sharp = require('sharp');
const fs = require('fs').promises;
const path = require('path');
const { app } = require('electron');

/**
 * AI Service for clothing classification using ONNX Runtime
 * Handles image preprocessing, model inference, and result formatting
 */
class AIService {
  constructor() {
    this.sessions = new Map(); // Cache for loaded model sessions
    this.modelsDir = null;
    this.config = null;
    this.isInitialized = false;
    this.stats = {
      totalInferences: 0,
      totalTime: 0,
      errors: 0,
      lastError: null
    };
  }

  /**
   * Initialize the AI service
   * Loads model configuration and sets up paths
   */
  async initialize() {
    if (this.isInitialized) {
      return;
    }

    try {
      // Determine models directory path
      const assetsPath = app.isPackaged
        ? path.join(process.resourcesPath, 'assets')
        : path.join(app.getAppPath(), 'assets');

      this.modelsDir = path.join(assetsPath, 'models');

      // Load model configuration
      const configPath = path.join(this.modelsDir, 'model-config.json');
      const configData = await fs.readFile(configPath, 'utf8');
      this.config = JSON.parse(configData);

      console.log('[AI Service] Initialized successfully');
      console.log('[AI Service] Models directory:', this.modelsDir);

      this.isInitialized = true;
    } catch (error) {
      console.error('[AI Service] Initialization failed:', error);
      this.stats.errors++;
      this.stats.lastError = error.message;
      throw new Error(`Failed to initialize AI service: ${error.message}`);
    }
  }

  /**
   * Load an ONNX model and cache the session
   * @param {string} modelName - Name of the model from config
   * @returns {Promise<ort.InferenceSession>}
   */
  async loadModel(modelName) {
    // Return cached session if available
    if (this.sessions.has(modelName)) {
      console.log(`[AI Service] Using cached session for ${modelName}`);
      return this.sessions.get(modelName);
    }

    try {
      const modelConfig = this.config.models[modelName];
      if (!modelConfig) {
        throw new Error(`Model configuration not found for: ${modelName}`);
      }

      const modelPath = path.join(this.modelsDir, modelConfig.filename);

      // Check if model file exists
      try {
        await fs.access(modelPath);
      } catch (error) {
        throw new Error(`Model file not found: ${modelPath}. Please download the model as described in assets/models/README.md`);
      }

      console.log(`[AI Service] Loading model from: ${modelPath}`);

      // Create inference session
      const session = await ort.InferenceSession.create(modelPath, {
        executionProviders: ['cpu'], // Use CPU for MVP
        graphOptimizationLevel: 'all'
      });

      // Cache the session
      this.sessions.set(modelName, session);
      console.log(`[AI Service] Model ${modelName} loaded successfully`);

      return session;
    } catch (error) {
      console.error(`[AI Service] Failed to load model ${modelName}:`, error);
      this.stats.errors++;
      this.stats.lastError = error.message;
      throw error;
    }
  }

  /**
   * Analyze an image and return clothing predictions
   * @param {string} imagePath - Absolute path to the image file
   * @returns {Promise<Object>} Analysis results with predictions
   */
  async analyzeImage(imagePath) {
    const startTime = Date.now();

    try {
      // Ensure service is initialized
      if (!this.isInitialized) {
        await this.initialize();
      }

      // Load the model
      const session = await this.loadModel('clothing_classifier');
      const modelConfig = this.config.models.clothing_classifier;

      // Preprocess the image
      const inputTensor = await this.preprocessImage(imagePath, modelConfig.preprocessing);

      // Run inference
      const predictions = await this.classifyClothing(session, inputTensor, modelConfig);

      // Format results
      const inferenceTime = Date.now() - startTime;
      const result = this.formatResults(predictions, modelConfig.labels, inferenceTime);

      // Update statistics
      this.stats.totalInferences++;
      this.stats.totalTime += inferenceTime;

      console.log(`[AI Service] Analysis complete in ${inferenceTime}ms`);
      return result;

    } catch (error) {
      console.error('[AI Service] Analysis failed:', error);
      this.stats.errors++;
      this.stats.lastError = error.message;

      return {
        success: false,
        error: {
          code: 'ANALYSIS_FAILED',
          message: error.message,
          fallback: 'manual_entry'
        },
        predictions: null,
        metadata: {
          inferenceTime: Date.now() - startTime,
          timestamp: new Date().toISOString()
        }
      };
    }
  }

  /**
   * Preprocess image for model input
   * @param {string} imagePath - Path to image file
   * @param {Object} preprocessing - Preprocessing configuration
   * @returns {Promise<ort.Tensor>} Preprocessed image tensor
   */
  async preprocessImage(imagePath, preprocessing) {
    try {
      const { resize, normalize } = preprocessing;

      // Load and preprocess image using sharp
      const imageBuffer = await sharp(imagePath)
        .resize(resize[0], resize[1], {
          fit: 'cover',
          position: 'center'
        })
        .removeAlpha() // Ensure RGB (3 channels)
        .raw()
        .toBuffer();

      // Convert buffer to Float32Array and normalize
      const pixels = new Uint8Array(imageBuffer);
      const height = resize[1];
      const width = resize[0];
      const channels = 3;

      // Create tensor in CHW format (channels, height, width)
      const tensorData = new Float32Array(channels * height * width);

      for (let c = 0; c < channels; c++) {
        for (let h = 0; h < height; h++) {
          for (let w = 0; w < width; w++) {
            const pixelIndex = (h * width + w) * channels + c;
            const tensorIndex = c * height * width + h * width + w;

            // Normalize: (pixel / 255 - mean) / std
            const normalizedValue = (pixels[pixelIndex] / 255.0 - normalize.mean[c]) / normalize.std[c];
            tensorData[tensorIndex] = normalizedValue;
          }
        }
      }

      // Create ONNX tensor
      return new ort.Tensor('float32', tensorData, [1, channels, height, width]);

    } catch (error) {
      console.error('[AI Service] Image preprocessing failed:', error);
      throw new Error(`Image preprocessing failed: ${error.message}`);
    }
  }

  /**
   * Run clothing classification inference
   * @param {ort.InferenceSession} session - ONNX session
   * @param {ort.Tensor} inputTensor - Preprocessed image tensor
   * @param {Object} modelConfig - Model configuration
   * @returns {Promise<Array>} Prediction probabilities
   */
  async classifyClothing(session, inputTensor, modelConfig) {
    try {
      const feeds = { [modelConfig.inputName]: inputTensor };
      const results = await session.run(feeds);

      const outputTensor = results[modelConfig.outputName];
      const predictions = outputTensor.data;

      // Apply softmax if needed (some models output logits)
      return this.softmax(Array.from(predictions));

    } catch (error) {
      console.error('[AI Service] Inference failed:', error);
      throw new Error(`Model inference failed: ${error.message}`);
    }
  }

  /**
   * Apply softmax to convert logits to probabilities
   * @param {Array<number>} logits
   * @returns {Array<number>} Probabilities
   */
  softmax(logits) {
    const maxLogit = Math.max(...logits);
    const expValues = logits.map(x => Math.exp(x - maxLogit));
    const sumExp = expValues.reduce((a, b) => a + b, 0);
    return expValues.map(x => x / sumExp);
  }

  /**
   * Format predictions into structured result
   * @param {Array<number>} predictions - Model output probabilities
   * @param {Array<string>} labels - Class labels
   * @param {number} inferenceTime - Time taken for inference
   * @returns {Object} Formatted results
   */
  formatResults(predictions, labels, inferenceTime, threshold = 0.6) {
    // Create array of {label, confidence} and sort by confidence
    const labeledPredictions = predictions
      .map((confidence, index) => ({
        value: labels[index],
        confidence: confidence
      }))
      .sort((a, b) => b.confidence - a.confidence);

    const topPrediction = labeledPredictions[0];
    const alternatives = labeledPredictions.slice(1, 3); // Top 2 alternatives

    return {
      success: true,
      predictions: {
        type: {
          value: topPrediction.confidence >= threshold ? topPrediction.value : null,
          confidence: topPrediction.confidence,
          alternatives: alternatives
        },
        color: {
          value: null, // Not implemented in MVP
          confidence: 0
        },
        pattern: {
          value: null, // Not implemented in MVP
          confidence: 0
        }
      },
      metadata: {
        inferenceTime: inferenceTime,
        modelVersion: '1.0',
        timestamp: new Date().toISOString(),
        threshold: threshold
      }
    };
  }

  /**
   * Get service statistics
   * @returns {Object} Statistics
   */
  getStats() {
    return {
      ...this.stats,
      averageTime: this.stats.totalInferences > 0
        ? Math.round(this.stats.totalTime / this.stats.totalInferences)
        : 0,
      isInitialized: this.isInitialized,
      loadedModels: Array.from(this.sessions.keys())
    };
  }

  /**
   * Cleanup resources
   */
  async cleanup() {
    try {
      for (const [name, session] of this.sessions.entries()) {
        await session.release();
        console.log(`[AI Service] Released session: ${name}`);
      }
      this.sessions.clear();
      this.isInitialized = false;
    } catch (error) {
      console.error('[AI Service] Cleanup error:', error);
    }
  }
}

// Export singleton instance
module.exports = new AIService();
