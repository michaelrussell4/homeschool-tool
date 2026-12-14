/**
 * Shared HTML escaping and printable worksheet header rendering helpers.
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/**
 * Escape text for safe HTML interpolation.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Render a crisp, ink-friendly worksheet header bar.
 * @param {object} options
 * @param {string} options.title
 * @param {string} [options.subtitle]
 * @param {boolean} [options.showNameDate=true]
 * @param {boolean} [options.showScore=false]
 * @param {number} [options.scoreTotal=0]
 * @param {string} [options.badge='']
 * @param {string} [options.studentName='']
 * @param {string} [options.dateText='']
 * @returns {string}
 */
export function renderSheetHeader({
  title,
  subtitle = '',
  showNameDate = true,
  showScore = false,
  scoreTotal = 0,
  badge = '',
  studentName = '',
  dateText = ''
}) {
  const badgeHtml = badge
    ? `<span class="sheet-badge">${escapeHtml(badge)}</span>`
    : '';
  const subtitleHtml = subtitle
    ? `<p class="sheet-subtitle">${escapeHtml(subtitle)}</p>`
    : '';

  let metaHtml = '';
  if (showNameDate) {
    const nameValue = studentName
      ? `<span class="sheet-field-value">${escapeHtml(studentName)}</span>`
      : '<span class="sheet-field-line"></span>';
    const dateValue = dateText
      ? `<span class="sheet-field-value">${escapeHtml(dateText)}</span>`
      : '<span class="sheet-field-line sheet-field-line--short"></span>';
    const scoreHtml = showScore
      ? `<div class="sheet-field"><span class="sheet-field-label">Score:</span><span class="sheet-field-line sheet-field-line--score"></span><span class="sheet-score-total">/ ${escapeHtml(scoreTotal)}</span></div>`
      : '';

    metaHtml = `
      <div class="sheet-meta">
        <div class="sheet-field">
          <span class="sheet-field-label">Name:</span>
          ${nameValue}
        </div>
        <div class="sheet-field-row">
          <div class="sheet-field">
            <span class="sheet-field-label">Date:</span>
            ${dateValue}
          </div>
          ${scoreHtml}
        </div>
      </div>
    `;
  }

  return `
    <header class="sheet-header">
      <div class="sheet-title-block">
        <div class="sheet-title-row">
          <h1 class="sheet-title">${escapeHtml(title)}</h1>
          ${badgeHtml}
        </div>
        ${subtitleHtml}
      </div>
      ${metaHtml}
    </header>
  `;
}

/**
 * Clamp a numeric value cleanly with a fallback.
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 * @returns {number}
 */
export function clampInt(value, min, max, fallback) {
  const num = Number.parseInt(String(value), 10);
  if (Number.isNaN(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}
