/**
 * JSDoc type definitions for Pos-V2
 * These serve as interface contracts for all data flowing through the app.
 */

/**
 * @typedef {Object} Customer
 * @property {number} id
 * @property {string} first_name
 * @property {string} last_name
 * @property {string} phone
 * @property {string|null} email
 * @property {string|null} address
 * @property {string|null} notes
 * @property {string} created_at - ISO datetime
 * @property {string} updated_at - ISO datetime
 */

/**
 * @typedef {Object} CustomerInput
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} phone
 * @property {string} [email]
 * @property {string} [address]
 * @property {string} [notes]
 */

/**
 * Unified ticket entity. Represents both the intake ticket and the trackable order.
 * Status flow: draft → pending → processing → ready → out_for_delivery → delivered → completed
 *
 * @typedef {Object} Ticket
 * @property {number} id
 * @property {number} customer_id
 * @property {string|null} order_number - Generated on finalization (format: YYMMDD-XXXX)
 * @property {'draft'|'pending'|'processing'|'ready'|'out_for_delivery'|'delivered'|'completed'} status
 * @property {number} total_price
 * @property {string|null} scheduled_delivery - ISO datetime
 * @property {string|null} actual_delivery - ISO datetime
 * @property {string|null} delivery_notes
 * @property {string} created_at - ISO datetime
 * @property {string} updated_at - ISO datetime
 * @property {string|null} finalized_at - ISO datetime
 * @property {ClothingItem[]} [items] - Populated when fetched via getById
 * @property {string} [first_name] - Customer join field
 * @property {string} [last_name] - Customer join field
 * @property {string} [phone] - Customer join field
 * @property {string} [address] - Customer join field
 */

/**
 * @typedef {Object} ClothingItem
 * @property {number} id
 * @property {number} ticket_id
 * @property {string} type - Clothing type (shirt, pants, dress, jacket, suit, coat)
 * @property {string} color - Primary color
 * @property {string} pattern - Pattern (solid, striped, plaid, etc.)
 * @property {string|null} material - Fabric material
 * @property {string|null} notes - Special instructions
 * @property {number} price
 * @property {string|null} image_url - Relative path to saved image
 * @property {string} created_at - ISO datetime
 */

/**
 * @typedef {Object} ClothingItemInput
 * @property {number} ticketId
 * @property {string} type
 * @property {string} color
 * @property {string} pattern
 * @property {string} [material]
 * @property {string} [notes]
 * @property {number} [price]
 * @property {string} [imageUrl]
 */

/**
 * @typedef {Object} TicketFilters
 * @property {string} [status] - Filter by status
 * @property {string} [dateFrom] - ISO date string
 * @property {string} [dateTo] - ISO date string
 * @property {string} [search] - Search order_number, customer name, phone
 * @property {number} [limit] - Max results
 */

/**
 * @typedef {Object} Setting
 * @property {string} key
 * @property {string} value
 * @property {string} updated_at - ISO datetime
 */

/**
 * @typedef {Object} AIPrediction
 * @property {string} value - Predicted value
 * @property {number} confidence - 0.0 to 1.0
 * @property {{value: string, confidence: number}[]} [alternatives] - Other possibilities
 */

/**
 * @typedef {Object} AIAnalysisResult
 * @property {boolean} success
 * @property {{type: AIPrediction, color: AIPrediction, pattern: AIPrediction}|null} predictions
 * @property {{inferenceTime: number, modelVersion: string, timestamp: string}} metadata
 * @property {{code: string, message: string, fallback: string}} [error]
 */

/**
 * @typedef {Object} TrainingCorrection
 * @property {number} id
 * @property {number|null} clothing_item_id
 * @property {string} image_path
 * @property {string|null} ai_type
 * @property {number|null} ai_type_confidence
 * @property {string|null} ai_color
 * @property {number|null} ai_color_confidence
 * @property {string|null} ai_pattern
 * @property {number|null} ai_pattern_confidence
 * @property {string} actual_type
 * @property {string} actual_color
 * @property {string} actual_pattern
 * @property {string|null} actual_material
 * @property {number} was_corrected - 0 or 1
 * @property {number|null} correction_time_ms
 * @property {number|null} inference_time_ms
 * @property {string|null} model_version
 * @property {string} created_at - ISO datetime
 */

module.exports = {};
