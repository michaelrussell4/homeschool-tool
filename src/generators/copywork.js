import { clampInt, escapeHtml, renderSheetHeader } from '../utils/dom.js';

const PRESETS = {
  poem: {
    label: 'Poem',
    title: 'Copywork Practice',
    passage:
      'The rain is raining all around,\nIt falls on field and tree,\nIt rains on the umbrellas here,\nAnd on the ships at sea.'
  },
  proverbs: {
    label: 'Proverbs',
    title: 'Wisdom Copywork',
    passage:
      'Well begun is half done.\nPractice makes progress every single day.\nKind words cost little and mean much.'
  },
  alphabet: {
    label: 'Alphabet',
    title: 'Letter Formation Practice',
    passage:
      'Aa Bb Cc Dd Ee Ff Gg Hh Ii\nJj Kk Ll Mm Nn Oo Pp Qq Rr\nSs Tt Uu Vv Ww Xx Yy Zz\nThe quick brown fox jumps over the lazy dog.'
  }
};

/**
 * Create default state for Copywork & Handwriting Sheets.
 */
export function createDefaultState() {
  return {
    title: 'Copywork Practice',
    passage: PRESETS.poem.passage,
    guideStyle: 'primary',
    layoutMode: 'interleaved',
    fontSize: 24,
    copyLinesPerLine: 1,
    fontFamily: 'sans',
    fillPageWithBlanks: true
  };
}

let measureCtx = null;

function measureTextWidthPt(text, fontSizePt, fontFamily) {
  if (typeof document !== 'undefined') {
    if (!measureCtx) {
      const canvas = document.createElement('canvas');
      measureCtx = canvas.getContext('2d');
    }
    if (measureCtx) {
      const familyCss =
        fontFamily === 'serif'
          ? 'Georgia, "Times New Roman", serif'
          : '"Trebuchet MS", "Nunito", "Segoe UI", Arial, sans-serif';
      measureCtx.font = `${fontSizePt}pt ${familyCss}`;
      // CSS 1pt = 96/72 px = 1.3333px
      return measureCtx.measureText(text).width * (72 / 96);
    }
  }
  // Fallback estimation for Node/Vitest environments
  return text.length * fontSizePt * 0.54;
}

/**
 * Wrap passage paragraphs into lines fitting within maxWidthPt.
 * @param {string} passage
 * @param {number} fontSizePt
 * @param {'sans' | 'serif'} fontFamily
 * @param {number} [maxWidthPt=515]
 * @returns {string[]}
 */
export function wrapPassageToLines(passage, fontSizePt, fontFamily, maxWidthPt = 515) {
  const paragraphs = String(passage ?? '').replace(/\r\n/g, '\n').split('\n');
  const wrapped = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      wrapped.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || measureTextWidthPt(candidate, fontSizePt, fontFamily) <= maxWidthPt) {
        current = candidate;
      } else {
        wrapped.push(current);
        current = word;
      }
    }

    if (current) {
      wrapped.push(current);
    }
  }

  return wrapped.length > 0 ? wrapped : [''];
}

/**
 * Compute height of one handwriting band in points.
 * Primary guide: total height ~2.05 * fontSize (cap + x-height + descender + gap).
 * Standard ruled: ~1.9 * fontSize (at least 26pt).
 */
function getBandHeightPt(guideStyle, fontSizePt) {
  if (guideStyle === 'primary') {
    return fontSizePt * 2.15 + 10;
  }
  return Math.max(26, fontSizePt * 1.45 + 10);
}

/**
 * Build logical handwriting row items from state and paginate cleanly into pages.
 */
function buildPaginatedRows(state) {
  const fontSize = clampInt(state.fontSize, 16, 48, 24);
  const copyCount = clampInt(state.copyLinesPerLine, 1, 2, 1);
  const lines = wrapPassageToLines(state.passage, fontSize, state.fontFamily, 510);

  const bandPt = getBandHeightPt(state.guideStyle, fontSize);
  const page1HeaderPt = 92;
  const topPassageEstimatePt =
    state.layoutMode === 'top-passage'
      ? Math.min(220, 34 + lines.length * 18)
      : 0;
  const page1AvailPt = 720 - page1HeaderPt - topPassageEstimatePt;
  const pageNAvailPt = 720 - 52;

  const items = [];
  if (state.layoutMode === 'top-passage') {
    const fitCount = Math.max(2, Math.floor(page1AvailPt / bandPt));
    for (let i = 0; i < fitCount; i += 1) {
      items.push({ kind: 'blank', text: '' });
    }
  } else {
    for (const line of lines) {
      if (line === '') {
        items.push({ kind: 'blank', text: '' });
        continue;
      }
      if (state.layoutMode === 'trace') {
        items.push({ kind: 'trace', text: line });
        if (copyCount > 1) {
          items.push({ kind: 'blank', text: '' });
        }
      } else {
        items.push({ kind: 'model', text: line });
        for (let c = 0; c < copyCount; c += 1) {
          items.push({ kind: 'blank', text: '' });
        }
      }
    }
  }

  // Paginate items so bands never overflow or split mid-band across print pages
  const pages = [];
  let cursor = 0;
  let pageIndex = 0;

  while (cursor < items.length || pages.length === 0) {
    const availPt = pageIndex === 0 ? page1AvailPt : pageNAvailPt;
    const capacity = Math.max(1, Math.floor(availPt / bandPt));
    const slice = items.slice(cursor, cursor + capacity);
    cursor += slice.length;

    if (state.fillPageWithBlanks && cursor >= items.length && slice.length < capacity) {
      while (slice.length < capacity) {
        slice.push({ kind: 'blank', text: '' });
      }
    }

    pages.push(slice);
    pageIndex += 1;
    if (cursor >= items.length) break;
  }

  return { pages, fontSize, lines };
}

function renderHandwritingRow(row, guideStyle) {
  const textClass =
    row.kind === 'trace'
      ? 'hw-text hw-trace-text'
      : row.kind === 'model'
        ? 'hw-text hw-model-text'
        : 'hw-text hw-blank-text';

  const textContent = row.text ? escapeHtml(row.text) : '&nbsp;';

  if (guideStyle === 'ruled') {
    return `
      <div class="hw-band hw-band--ruled">
        <div class="hw-ruled-margin"></div>
        <div class="${textClass}">${textContent}</div>
        <div class="hw-ruled-baseline"></div>
      </div>
    `;
  }

  return `
    <div class="hw-band hw-band--primary">
      <div class="hw-primary-guides" aria-hidden="true">
        <div class="hw-topline"></div>
        <div class="hw-midline"></div>
        <div class="hw-baseline"></div>
      </div>
      <div class="${textClass}">${textContent}</div>
    </div>
  `;
}

/**
 * Render sidebar controls for Copywork & Handwriting Sheets.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderControls(state) {
  return `
    <div class="control-group">
      <label class="control-label" for="cw-title">Worksheet Title</label>
      <input
        id="cw-title"
        class="control-input"
        type="text"
        data-field="title"
        value="${escapeHtml(state.title)}"
        maxlength="60"
      />
    </div>

    <div class="control-group">
      <div class="control-label-row">
        <label class="control-label" for="cw-passage">Passage / Poem / Words</label>
        <div class="preset-pills">
          ${Object.entries(PRESETS)
            .map(
              ([key, preset]) =>
                `<button type="button" class="pill-btn" data-preset="${key}">${escapeHtml(preset.label)}</button>`
            )
            .join('')}
        </div>
      </div>
      <textarea
        id="cw-passage"
        class="control-textarea"
        rows="5"
        data-field="passage"
        placeholder="Paste a poem, quote, spelling words, or memory verse..."
      >${escapeHtml(state.passage)}</textarea>
    </div>

    <div class="control-group">
      <span class="control-label">Line Guide Style</span>
      <div class="segmented" role="group" aria-label="Line Guide Style">
        <button
          type="button"
          class="segmented-btn ${state.guideStyle === 'primary' ? 'is-active' : ''}"
          data-guide="primary"
        >Primary Dashed</button>
        <button
          type="button"
          class="segmented-btn ${state.guideStyle === 'ruled' ? 'is-active' : ''}"
          data-guide="ruled"
        >Standard Ruled</button>
      </div>
    </div>

    <div class="control-group">
      <span class="control-label">Copywork Mode</span>
      <div class="segmented segmented--3" role="group" aria-label="Copywork Mode">
        <button
          type="button"
          class="segmented-btn ${state.layoutMode === 'interleaved' ? 'is-active' : ''}"
          data-mode="interleaved"
        >Model + Blank</button>
        <button
          type="button"
          class="segmented-btn ${state.layoutMode === 'trace' ? 'is-active' : ''}"
          data-mode="trace"
        >Trace</button>
        <button
          type="button"
          class="segmented-btn ${state.layoutMode === 'top-passage' ? 'is-active' : ''}"
          data-mode="top-passage"
        >Top Passage</button>
      </div>
    </div>

    <div class="control-group">
      <div class="control-label-row">
        <label class="control-label" for="cw-size">Font / Line Size</label>
        <span class="control-readout" data-readout="fontSize">${escapeHtml(state.fontSize)} pt</span>
      </div>
      <input
        id="cw-size"
        class="control-range"
        type="range"
        min="16"
        max="48"
        step="2"
        data-field="fontSize"
        value="${escapeHtml(state.fontSize)}"
      />
    </div>

    <div class="control-row">
      <div class="control-group">
        <label class="control-label" for="cw-font">Letter Style</label>
        <select id="cw-font" class="control-select" data-field="fontFamily">
          <option value="sans" ${state.fontFamily === 'sans' ? 'selected' : ''}>Print Manuscript</option>
          <option value="serif" ${state.fontFamily === 'serif' ? 'selected' : ''}>Classic Book Serif</option>
        </select>
      </div>
      <div class="control-group">
        <label class="control-label" for="cw-copies">Blank Lines / Line</label>
        <select id="cw-copies" class="control-select" data-field="copyLinesPerLine">
          <option value="1" ${state.copyLinesPerLine === 1 ? 'selected' : ''}>1 Line</option>
          <option value="2" ${state.copyLinesPerLine === 2 ? 'selected' : ''}>2 Lines</option>
        </select>
      </div>
    </div>

    <div class="control-group control-checks">
      <label class="control-check">
        <input type="checkbox" data-field="fillPageWithBlanks" ${state.fillPageWithBlanks ? 'checked' : ''} />
        <span>Fill remainder of page with blank lines</span>
      </label>
    </div>
  `;
}

/**
 * Bind DOM listeners for Copywork controls.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {() => void} onChange
 */
export function bindControls(container, state, onChange) {
  const sizeReadout = container.querySelector('[data-readout="fontSize"]');

  container.addEventListener('input', (event) => {
    const target = event.target;
    if (
      !(
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      )
    ) {
      return;
    }

    const field = target.dataset.field;
    if (field === 'title') {
      state.title = target.value;
      onChange();
    } else if (field === 'passage') {
      state.passage = target.value;
      onChange();
    } else if (field === 'fontSize') {
      state.fontSize = clampInt(target.value, 16, 48, 24);
      if (sizeReadout) sizeReadout.textContent = `${state.fontSize} pt`;
      onChange();
    }
  });

  container.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;

    const field = target.dataset.field;
    if (field === 'fontFamily') {
      state.fontFamily = target.value === 'serif' ? 'serif' : 'sans';
      onChange();
    } else if (field === 'copyLinesPerLine') {
      state.copyLinesPerLine = clampInt(target.value, 1, 2, 1);
      onChange();
    } else if (field === 'fillPageWithBlanks') {
      state.fillPageWithBlanks = target.checked;
      onChange();
    }
  });

  container.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const guideBtn = target.closest('[data-guide]');
    if (guideBtn instanceof HTMLElement) {
      state.guideStyle = guideBtn.dataset.guide;
      container.querySelectorAll('[data-guide]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === guideBtn);
      });
      onChange();
      return;
    }

    const modeBtn = target.closest('[data-mode]');
    if (modeBtn instanceof HTMLElement) {
      state.layoutMode = modeBtn.dataset.mode;
      container.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === modeBtn);
      });
      onChange();
      return;
    }

    const presetBtn = target.closest('[data-preset]');
    if (presetBtn instanceof HTMLElement) {
      const preset = PRESETS[presetBtn.dataset.preset];
      if (!preset) return;
      state.passage = preset.passage;
      if (!state.title || Object.values(PRESETS).some((p) => p.title === state.title)) {
        state.title = preset.title;
        const titleInput = container.querySelector('[data-field="title"]');
        if (titleInput instanceof HTMLInputElement) titleInput.value = state.title;
      }
      const passageBox = container.querySelector('[data-field="passage"]');
      if (passageBox instanceof HTMLTextAreaElement) passageBox.value = state.passage;
      onChange();
    }
  });
}

/**
 * Render worksheet HTML pages for Copywork & Handwriting Sheets.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderSheets(state) {
  const { pages, fontSize, lines } = buildPaginatedRows(state);
  const fontClass = state.fontFamily === 'serif' ? 'hw-font-serif' : 'hw-font-sans';
  const subtitle =
    state.guideStyle === 'primary'
      ? `Primary Handwriting Guide · ${fontSize} pt`
      : `Standard Ruled Copywork · ${fontSize} pt`;

  return pages
    .map((rows, idx) => {
      const headerHtml =
        idx === 0
          ? renderSheetHeader({
              title: state.title || 'Copywork Practice',
              subtitle,
              showNameDate: true
            })
          : renderSheetHeader({
              title: state.title || 'Copywork Practice',
              subtitle: `Page ${idx + 1}`,
              showNameDate: false
            });

      const topPassageHtml =
        idx === 0 && state.layoutMode === 'top-passage'
          ? `
            <div class="cw-passage-box ${fontClass}">
              ${lines.map((l) => `<p>${l ? escapeHtml(l) : '&nbsp;'}</p>`).join('')}
            </div>
          `
          : '';

      const bandsHtml = rows
        .map((row) => renderHandwritingRow(row, state.guideStyle))
        .join('');

      return `
        <section class="sheet-page">
          ${headerHtml}
          ${topPassageHtml}
          <div class="hw-sheet ${fontClass}" style="--hw-size: ${fontSize}pt;">
            ${bandsHtml}
          </div>
        </section>
      `;
    })
    .join('');
}
