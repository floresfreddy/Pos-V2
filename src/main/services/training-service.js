const { getDatabase } = require('../database/db');

/**
 * Training Service for collecting and exporting AI training data
 * Records user corrections to AI predictions for model improvement
 */
class TrainingService {
  /**
   * Record an AI prediction and user's final values
   * @param {Object} data - Training data
   * @returns {Object} Insert result
   */
  recordPrediction(data) {
    try {
      const db = getDatabase();

      // Determine if corrections were made
      const wasCorrected =
        data.ai_type !== data.actual_type ||
        (data.ai_color && data.ai_color !== data.actual_color) ||
        (data.ai_pattern && data.ai_pattern !== data.actual_pattern);

      const stmt = db.prepare(`
        INSERT INTO training_corrections (
          clothing_item_id, image_path,
          ai_type, ai_type_confidence,
          ai_color, ai_color_confidence,
          ai_pattern, ai_pattern_confidence,
          actual_type, actual_color, actual_pattern, actual_material,
          was_corrected, correction_time_ms, inference_time_ms, model_version
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const result = stmt.run(
        data.clothingItemId || null,
        data.imagePath,
        data.ai_type || null,
        data.ai_type_confidence || 0,
        data.ai_color || null,
        data.ai_color_confidence || 0,
        data.ai_pattern || null,
        data.ai_pattern_confidence || 0,
        data.actual_type,
        data.actual_color,
        data.actual_pattern,
        data.actual_material || null,
        wasCorrected ? 1 : 0,
        data.correctionTimeMs || 0,
        data.inferenceTimeMs || 0,
        data.modelVersion || '1.0'
      );

      console.log('[Training Service] Recorded training data:', {
        id: result.lastInsertRowid,
        wasCorrected,
        ai_type: data.ai_type,
        actual_type: data.actual_type
      });

      return {
        success: true,
        id: result.lastInsertRowid,
        wasCorrected
      };
    } catch (error) {
      console.error('[Training Service] Failed to record prediction:', error);
      throw error;
    }
  }

  /**
   * Export training data in JSONL format for model fine-tuning
   * @param {Object} options - Export options
   * @returns {string} JSONL formatted data
   */
  exportTrainingData(options = {}) {
    try {
      const db = getDatabase();
      const since = options.since || '2020-01-01';
      const limit = options.limit ? parseInt(options.limit, 10) : null;

      let query = `
        SELECT * FROM training_corrections
        WHERE created_at >= ?
        ORDER BY created_at DESC
      `;

      const params = [since];
      if (limit) {
        query += ' LIMIT ?';
        params.push(limit);
      }

      const stmt = db.prepare(query);
      const corrections = stmt.all(...params);

      // Convert to JSONL format
      const jsonl = corrections
        .map((c) =>
          JSON.stringify({
            image: c.image_path,
            label: {
              type: c.actual_type,
              color: c.actual_color,
              pattern: c.actual_pattern,
              material: c.actual_material
            },
            prediction: {
              type: {
                value: c.ai_type,
                confidence: c.ai_type_confidence
              },
              color: {
                value: c.ai_color,
                confidence: c.ai_color_confidence
              },
              pattern: {
                value: c.ai_pattern,
                confidence: c.ai_pattern_confidence
              }
            },
            metadata: {
              was_corrected: c.was_corrected === 1,
              inference_time: c.inference_time_ms,
              model_version: c.model_version,
              created_at: c.created_at
            }
          })
        )
        .join('\n');

      console.log(`[Training Service] Exported ${corrections.length} training records`);
      return jsonl;
    } catch (error) {
      console.error('[Training Service] Failed to export training data:', error);
      throw error;
    }
  }

  /**
   * Get accuracy statistics for the AI model
   * @param {number} days - Number of days to analyze (default: 30)
   * @returns {Object} Statistics
   */
  getAccuracyStats(days = 30) {
    try {
      const db = getDatabase();
      const sinceModifier = `-${parseInt(days, 10)} days`;

      const stats = db
        .prepare(
          `
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN was_corrected = 0 THEN 1 ELSE 0 END) as correct,
          AVG(ai_type_confidence) as avg_confidence,
          AVG(inference_time_ms) as avg_inference_time,
          MIN(created_at) as first_prediction,
          MAX(created_at) as last_prediction
        FROM training_corrections
        WHERE created_at >= date('now', ?)
      `
        )
        .get(sinceModifier);

      // Calculate per-type accuracy
      const perTypeStats = db
        .prepare(
          `
        SELECT
          actual_type as type,
          COUNT(*) as total,
          SUM(CASE WHEN was_corrected = 0 THEN 1 ELSE 0 END) as correct,
          AVG(ai_type_confidence) as avg_confidence
        FROM training_corrections
        WHERE created_at >= date('now', ?)
        GROUP BY actual_type
        ORDER BY total DESC
      `
        )
        .all(sinceModifier);

      const accuracy = stats.total > 0 ? stats.correct / stats.total : 0;

      console.log(`[Training Service] Accuracy stats (${days} days):`, {
        total: stats.total,
        accuracy: (accuracy * 100).toFixed(1) + '%'
      });

      return {
        overall: {
          total: stats.total,
          correct: stats.correct,
          accuracy: accuracy,
          avgConfidence: stats.avg_confidence || 0,
          avgInferenceTime: stats.avg_inference_time || 0,
          firstPrediction: stats.first_prediction,
          lastPrediction: stats.last_prediction
        },
        perType: perTypeStats.map((stat) => ({
          type: stat.type,
          total: stat.total,
          correct: stat.correct,
          accuracy: stat.total > 0 ? stat.correct / stat.total : 0,
          avgConfidence: stat.avg_confidence || 0
        })),
        days: days
      };
    } catch (error) {
      console.error('[Training Service] Failed to get accuracy stats:', error);
      throw error;
    }
  }

  /**
   * Get recent corrections (where user changed AI prediction)
   * @param {number} limit - Number of records to return
   * @returns {Array} Recent corrections
   */
  getRecentCorrections(limit = 10) {
    try {
      const db = getDatabase();

      const corrections = db
        .prepare(
          `
        SELECT *
        FROM training_corrections
        WHERE was_corrected = 1
        ORDER BY created_at DESC
        LIMIT ?
      `
        )
        .all(limit);

      return corrections;
    } catch (error) {
      console.error('[Training Service] Failed to get recent corrections:', error);
      throw error;
    }
  }

  /**
   * Delete old training records
   * @param {number} days - Keep records from last N days
   * @returns {number} Number of deleted records
   */
  cleanupOldRecords(days = 90) {
    try {
      const db = getDatabase();

      const result = db
        .prepare(
          `
        DELETE FROM training_corrections
        WHERE created_at < date('now', ?)
      `
        )
        .run(`-${parseInt(days, 10)} days`);

      console.log(`[Training Service] Cleaned up ${result.changes} old records`);
      return result.changes;
    } catch (error) {
      console.error('[Training Service] Failed to cleanup old records:', error);
      throw error;
    }
  }
}

// Export singleton instance
module.exports = new TrainingService();
