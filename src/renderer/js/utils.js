// Shared renderer utilities

/**
 * Escape a value for safe interpolation into HTML.
 * Use for ALL database-/user-derived values rendered via innerHTML,
 * including HTML attribute values (escapes quotes as well as angle brackets).
 * @param {*} value
 * @returns {string}
 */
function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Expose globally for the other renderer scripts
window.escapeHtml = escapeHtml;
