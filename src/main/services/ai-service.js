const sharp = require('sharp');
const fs = require('fs').promises;
const path = require('path');
const { app } = require('electron');
const colorService = require('./color-service');

/**
 * AI Service for clothing classification using FashionCLIP zero-shot classification
 *
 * Architecture:
 * - Type classification: CLIP zero-shot via Transformers.js (~200-300ms)
 * - Pattern classification: CLIP zero-shot via Transformers.js (~200-300ms)
 * - Color detection: Algorithmic via colorthief + nearest-color (~100-200ms)
 *
 * Total inference: ~500-800ms, model size: ~150MB (q8 quantized)
 */

// Garment type labels for zero-shot classification
const GARMENT_TYPE_LABELS = [
  'a shirt',
  'pants or trousers',
  'a dress',
  'a jacket or blazer',
  'a suit',
  'a skirt',
  'a sweater or pullover',
  'a coat or overcoat',
  'a blouse',
  'a vest or waistcoat',
  'a hoodie or sweatshirt',
  'a t-shirt',
  'shorts',
  'a uniform',
  'a tie or necktie',
  'a scarf or shawl'
];

// Map from CLIP labels back to simple garment type names
const LABEL_TO_TYPE = {
  'a shirt': 'shirt',
  'pants or trousers': 'pants',
  'a dress': 'dress',
  'a jacket or blazer': 'jacket',
  'a suit': 'suit',
  'a skirt': 'skirt',
  'a sweater or pullover': 'sweater',
  'a coat or overcoat': 'coat',
  'a blouse': 'blouse',
  'a vest or waistcoat': 'vest',
  'a hoodie or sweatshirt': 'hoodie',
  'a t-shirt': 't-shirt',
  'shorts': 'shorts',
  'a uniform': 'uniform',
  'a tie or necktie': 'tie',
  'a scarf or shawl': 'scarf'
};

// Pattern labels for zero-shot classification
const PATTERN_LABELS = [
  'solid color fabric with no pattern',
  'striped pattern fabric',
  'plaid or checkered pattern fabric',
  'floral print fabric',
  'polka dot pattern fabric',
  'geometric pattern fabric',
  'paisley pattern fabric',
  'herringbone pattern fabric',
  'denim fabric texture',
  'camouflage pattern fabric'
];

// Map from CLIP labels back to simple pattern names
const LABEL_TO_PATTERN = {
  'solid color fabric with no pattern': 'solid',
  'striped pattern fabric': 'striped',
  'plaid or checkered pattern fabric': 'plaid',
  'floral print fabric': 'floral',
  'polka dot pattern fabric': 'polka dot',
  'geometric pattern fabric': 'geometric',
  'paisley pattern fabric': 'paisley',
  'herringbone pattern fabric': 'herringbone',
  'denim fabric texture': 'denim',
  'camouflage pattern fabric': 'camouflage'
};

class AIService {
  constructor() {
    this.classifier = null;
    this.modelsDir = null;
    this.config = null;
    this.isInitialized = false;
    this.isInitializing = false;
    this.stats = {
      totalInferences: 0,
      totalTime: 0,
      errors: 0,
      lastError: null
    };
  }

  /**
   * Initialize the AI service
   * Loads model configuration and sets up the zero-shot classifier pipeline
   */
  async initialize() {
    if (this.isInitialized) {
      return;
    }

    // Prevent concurrent initialization
    if (this.isInitializing) {
      // Wait for ongoing initialization
      while (this.isInitializing) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return;
    }

    this.isInitializing = true;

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

      // Dynamic import for Transformers.js (ESM module)
      const { pipeline, env } = await import('@huggingface/transformers');

      // Configure model caching
      // In development, cache to models dir; in production, use bundled models
      const cacheDir = path.join(this.modelsDir, 'cache');
      await fs.mkdir(cacheDir, { recursive: true });
      env.cacheDir = cacheDir;

      // Allow remote model download (first run will download ~150MB)
      // After first download, models are cached locally for offline use
      env.allowRemoteModels = true;

      const modelId = this.config.clipModel || 'Xenova/clip-vit-base-patch32';
      const quantization = this.config.quantization || 'q8';

      console.log(`[AI Service] Loading CLIP model: ${modelId} (${quantization})`);
      console.log('[AI Service] First run may download ~150MB model. Subsequent runs use cache.');

      // Initialize the zero-shot image classification pipeline
      this.classifier = await pipeline(
        'zero-shot-image-classification',
        modelId,
        { dtype: quantization }
      );

      console.log('[AI Service] CLIP classifier loaded successfully');
      console.log('[AI Service] Models directory:', this.modelsDir);

      this.isInitialized = true;
    } catch (error) {
      console.error('[AI Service] Initialization failed:', error);
      this.stats.errors++;
      this.stats.lastError = error.message;
      throw new Error(`Failed to initialize AI service: ${error.message}`);
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Analyze an image and return clothing predictions for type, color, and pattern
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

      // Verify image exists
      await fs.access(imagePath);

      // Run type classification, pattern classification, and color extraction in parallel
      const [typeResult, patternResult, colorResult] = await Promise.all([
        this.classifyType(imagePath),
        this.classifyPattern(imagePath),
        colorService.analyzeColor(imagePath)
      ]);

      // Format results
      const inferenceTime = Date.now() - startTime;
      const result = this.formatResults(typeResult, patternResult, colorResult, inferenceTime);

      // Update statistics
      this.stats.totalInferences++;
      this.stats.totalTime += inferenceTime;

      console.log(`[AI Service] Analysis complete in ${inferenceTime}ms`);
      console.log(`[AI Service] Type: ${result.predictions.type.value} (${(result.predictions.type.confidence * 100).toFixed(0)}%)`);
      console.log(`[AI Service] Color: ${result.predictions.color.value} (${(result.predictions.color.confidence * 100).toFixed(0)}%)`);
      console.log(`[AI Service] Pattern: ${result.predictions.pattern.value} (${(result.predictions.pattern.confidence * 100).toFixed(0)}%)`);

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
   * Classify garment type using CLIP zero-shot
   * @param {string} imagePath
   * @returns {Promise<Object>} Type classification result
   */
  async classifyType(imagePath) {
    try {
      const results = await this.classifier(imagePath, GARMENT_TYPE_LABELS);

      // Map CLIP labels to simple type names
      return results.map(r => ({
        value: LABEL_TO_TYPE[r.label] || r.label,
        label: r.label,
        confidence: r.score
      }));
    } catch (error) {
      console.error('[AI Service] Type classification failed:', error);
      return [];
    }
  }

  /**
   * Classify garment pattern using CLIP zero-shot
   * @param {string} imagePath
   * @returns {Promise<Object>} Pattern classification result
   */
  async classifyPattern(imagePath) {
    try {
      const results = await this.classifier(imagePath, PATTERN_LABELS);

      // Map CLIP labels to simple pattern names
      return results.map(r => ({
        value: LABEL_TO_PATTERN[r.label] || r.label,
        label: r.label,
        confidence: r.score
      }));
    } catch (error) {
      console.error('[AI Service] Pattern classification failed:', error);
      return [];
    }
  }

  /**
   * Format all classification results into a unified response
   * @param {Array} typeResults - Type classification results
   * @param {Array} patternResults - Pattern classification results
   * @param {Object} colorResult - Color analysis results
   * @param {number} inferenceTime - Total inference time in ms
   * @returns {Object} Formatted results matching existing API contract
   */
  formatResults(typeResults, patternResults, colorResult, inferenceTime) {
    const threshold = this.config?.confidenceThreshold || 0.15;

    // Type prediction
    const topType = typeResults[0] || { value: null, confidence: 0 };
    const typeAlternatives = typeResults.slice(1, 4).map(r => ({
      value: r.value,
      confidence: r.confidence
    }));

    // Pattern prediction
    const topPattern = patternResults[0] || { value: null, confidence: 0 };
    const patternAlternatives = patternResults.slice(1, 4).map(r => ({
      value: r.value,
      confidence: r.confidence
    }));

    // Color prediction
    const colorValue = colorResult.primary ? colorResult.primary.name : null;
    const colorConfidence = colorResult.confidence || 0;
    const colorAlternatives = (colorResult.palette || []).slice(1, 4).map(c => ({
      value: c.name,
      confidence: colorConfidence * 0.8 // Slightly lower confidence for alternatives
    }));

    return {
      success: true,
      predictions: {
        type: {
          value: topType.confidence >= threshold ? topType.value : null,
          confidence: topType.confidence,
          alternatives: typeAlternatives
        },
        color: {
          value: colorValue,
          confidence: colorConfidence,
          alternatives: colorAlternatives
        },
        pattern: {
          value: topPattern.confidence >= threshold ? topPattern.value : null,
          confidence: topPattern.confidence,
          alternatives: patternAlternatives
        }
      },
      metadata: {
        inferenceTime: inferenceTime,
        modelVersion: '2.0-clip',
        timestamp: new Date().toISOString(),
        threshold: threshold,
        model: this.config?.clipModel || 'Xenova/clip-vit-base-patch32',
        colorMethod: 'algorithmic'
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
      modelType: 'clip-zero-shot',
      colorMethod: 'algorithmic-colorthief'
    };
  }

  /**
   * Cleanup resources
   */
  async cleanup() {
    try {
      this.classifier = null;
      this.isInitialized = false;
      console.log('[AI Service] Cleanup complete');
    } catch (error) {
      console.error('[AI Service] Cleanup error:', error);
    }
  }
}

// Export singleton instance
module.exports = new AIService();
