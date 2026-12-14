import { clampInt, escapeHtml, renderSheetHeader } from '../utils/dom.js';

/**
 * Create default state for Story & Utility Paper generator.
 */
export function createDefaultState() {
  return {
    subMode: 'draw-write',
    title: 'Draw & Write Story',
    prompt: '',
    drawingHeightIn: 3.8,
    guideStyle: 'primary',
    fontSize: 24,
    comicPanels: 4,
    comicCaptions: true,
    utilityKind: 'graph-quarter'
  };
}

/**
 * Render sidebar controls HTML for Story & Utility Paper.
 * @param {ReturnType<typeof createDefaultState>} state
 */
export function renderControls(state) {
  const isDraw = state.subMode === 'draw-write';
  const isComic = state.subMode === 'comic';
  const isUtil = state.subMode === 'utility';

  return `
    <div class="control-group">
      <span class="control-label">Paper Format</span>
      <div class="segmented segmented--3" role="group" aria-label="Paper Format">
        <button type="button" class="segmented-btn ${isDraw ? 'is-active' : ''}" data-submode="draw-write">Draw &amp; Write</button>
        <button type="button" class="segmented-btn ${isComic ? 'is-active' : ''}" data-submode="comic">Comic Strip</button>
        <button type="button" class="segmented-btn ${isUtil ? 'is-active' : ''}" data-submode="utility">Utility Paper</button>
      </div>
    </div>

    <div class="control-group">
      <label class="control-label" for="sp-title">Sheet Title</label>
      <input
        id="sp-title"
        class="control-input"
        type="text"
        data-field="title"
        value="${escapeHtml(state.title)}"
        maxlength="60"
      />
    </div>

    <div class="${isDraw ? '' : 'hidden'}" data-panel="draw-write">
      <div class="control-group">
        <label class="control-label" for="sp-prompt">Story Prompt (optional)</label>
        <input
          id="sp-prompt"
          class="control-input"
          type="text"
          data-field="prompt"
          value="${escapeHtml(state.prompt)}"
          placeholder="e.g., Draw a creature you discovered in the woods..."
          maxlength="110"
        />
      </div>

      <div class="control-group">
        <label class="control-label" for="sp-box">Drawing Box Height</label>
        <select id="sp-box" class="control-select" data-field="drawingHeightIn">
          <option value="3.0" ${Number(state.drawingHeightIn) === 3 ? 'selected' : ''}>Compact (3.0 in) — more writing lines</option>
          <option value="3.8" ${Number(state.drawingHeightIn) === 3.8 ? 'selected' : ''}>Balanced (3.8 in)</option>
          <option value="4.6" ${Number(state.drawingHeightIn) === 4.6 ? 'selected' : ''}>Large Picture (4.6 in)</option>
        </select>
      </div>

      <div class="control-group">
        <span class="control-label">Writing Line Guide</span>
        <div class="segmented" role="group" aria-label="Writing Line Guide">
          <button type="button" class="segmented-btn ${state.guideStyle === 'primary' ? 'is-active' : ''}" data-guide="primary">Primary Dashed</button>
          <button type="button" class="segmented-btn ${state.guideStyle === 'ruled' ? 'is-active' : ''}" data-guide="ruled">Standard Ruled</button>
        </div>
      </div>

      <div class="control-group">
        <div class="control-label-row">
          <label class="control-label" for="sp-size">Line Size</label>
          <span class="control-readout" data-readout="fontSize">${escapeHtml(state.fontSize)} pt</span>
        </div>
        <input
          id="sp-size"
          class="control-range"
          type="range"
          min="16"
          max="36"
          step="2"
          data-field="fontSize"
          value="${escapeHtml(state.fontSize)}"
        />
      </div>
    </div>

    <div class="${isComic ? '' : 'hidden'}" data-panel="comic">
      <div class="control-group">
        <span class="control-label">Panels Per Page</span>
        <div class="segmented" role="group" aria-label="Comic Panels">
          <button type="button" class="segmented-btn ${state.comicPanels === 4 ? 'is-active' : ''}" data-panels="4">4 Panels (2×2)</button>
          <button type="button" class="segmented-btn ${state.comicPanels === 6 ? 'is-active' : ''}" data-panels="6">6 Panels (2×3)</button>
        </div>
      </div>

      <div class="control-group control-checks">
        <label class="control-check">
          <input type="checkbox" data-field="comicCaptions" ${state.comicCaptions ? 'checked' : ''} />
          <span>Include caption line below each panel</span>
        </label>
      </div>
    </div>

    <div class="${isUtil ? '' : 'hidden'}" data-panel="utility">
      <div class="control-group">
        <label class="control-label" for="sp-util">Utility Grid / Staff Style</label>
        <select id="sp-util" class="control-select" data-field="utilityKind">
          <option value="graph-quarter" ${state.utilityKind === 'graph-quarter' ? 'selected' : ''}>Graph Paper — 1/4 inch squares</option>
          <option value="graph-half" ${state.utilityKind === 'graph-half' ? 'selected' : ''}>Graph Paper — 1/2 inch squares (younger kids)</option>
          <option value="graph-cm" ${state.utilityKind === 'graph-cm' ? 'selected' : ''}>Graph Paper — 1 cm squares</option>
          <option value="dot-quarter" ${state.utilityKind === 'dot-quarter' ? 'selected' : ''}>Dot Grid — 1/4 inch spacing</option>
          <option value="dot-half" ${state.utilityKind === 'dot-half' ? 'selected' : ''}>Dot Grid — 1/2 inch spacing</option>
          <option value="music-staff" ${state.utilityKind === 'music-staff' ? 'selected' : ''}>Music Staff Paper (8 wide staves)</option>
        </select>
      </div>
    </div>
  `;
}

/**
 * Bind DOM listeners for Story & Utility Paper controls.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {() => void} onChange
 */
export function bindControls(container, state, onChange) {
  const sizeReadout = container.querySelector('[data-readout="fontSize"]');

  container.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const field = target.dataset.field;
    if (field === 'title' || field === 'prompt') {
      state[field] = target.value;
      onChange();
    } else if (field === 'fontSize') {
      state.fontSize = clampInt(target.value, 16, 36, 24);
      if (sizeReadout) sizeReadout.textContent = `${state.fontSize} pt`;
      onChange();
    }
  });

  container.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const field = target.dataset.field;
    if (field === 'drawingHeightIn') {
      state.drawingHeightIn = Number.parseFloat(target.value) || 3.8;
      onChange();
    } else if (field === 'comicCaptions') {
      state.comicCaptions = target.checked;
      onChange();
    } else if (field === 'utilityKind') {
      state.utilityKind = target.value;
      onChange();
    }
  });

  container.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const subBtn = target.closest('[data-submode]');
    if (subBtn instanceof HTMLElement) {
      state.subMode = subBtn.dataset.submode;
      container.querySelectorAll('[data-submode]').forEach((b) => {
        b.classList.toggle('is-active', b === subBtn);
      });
      container.querySelectorAll('[data-panel]').forEach((panel) => {
        panel.classList.toggle('hidden', panel.dataset.panel !== state.subMode);
      });
      const defaults = {
        'draw-write': 'Draw & Write Story',
        comic: 'Comic Strip Storyboard',
        utility: 'Grid & Practice Paper'
      };
      const titleInput = container.querySelector('[data-field="title"]');
      if (Object.values(defaults).includes(state.title)) {
        state.title = defaults[state.subMode];
        if (titleInput instanceof HTMLInputElement) titleInput.value = state.title;
      }
      onChange();
      return;
    }

    const guideBtn = target.closest('[data-guide]');
    if (guideBtn instanceof HTMLElement) {
      state.guideStyle = guideBtn.dataset.guide;
      container.querySelectorAll('[data-guide]').forEach((b) => {
        b.classList.toggle('is-active', b === guideBtn);
      });
      onChange();
      return;
    }

    const panelBtn = target.closest('[data-panels]');
    if (panelBtn instanceof HTMLElement) {
      state.comicPanels = Number(panelBtn.dataset.panels) === 6 ? 6 : 4;
      container.querySelectorAll('[data-panels]').forEach((b) => {
        b.classList.toggle('is-active', b === panelBtn);
      });
      onChange();
    }
  });
}

function renderDrawWriteSheet(state) {
  const fontSize = clampInt(state.fontSize, 16, 36, 24);
  const boxIn = Number(state.drawingHeightIn) || 3.8;
  const promptOffsetPt = state.prompt ? 26 : 0;
  // Total printable height 720pt - header 86pt - box margin 16pt - box height in pt
  const availLinesPt = 720 - 86 - 16 - promptOffsetPt - boxIn * 72;
  const bandPt =
    state.guideStyle === 'primary' ? fontSize * 1.9 + 6 : Math.max(24, fontSize * 1.3 + 8);
  const lineCount = Math.max(2, Math.floor(availLinesPt / bandPt));

  const linesHtml = Array.from({ length: lineCount }, () => {
    if (state.guideStyle === 'ruled') {
      return `
        <div class="hw-band hw-band--ruled">
          <div class="hw-ruled-margin"></div>
          <div class="hw-text hw-blank-text">&nbsp;</div>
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
        <div class="hw-text hw-blank-text">&nbsp;</div>
      </div>
    `;
  }).join('');

  const promptHtml = state.prompt
    ? `<div class="story-prompt-bar"><strong>Prompt:</strong> ${escapeHtml(state.prompt)}</div>`
    : '';

  return `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: state.title || 'Draw & Write Story',
        subtitle: 'Illustrate & Write',
        showNameDate: true
      })}
      ${promptHtml}
      <div class="story-draw-box" style="height: ${boxIn}in;">
        <span class="story-draw-hint">Draw your picture here</span>
      </div>
      <div class="hw-sheet hw-font-sans" style="--hw-size: ${fontSize}pt;">
        ${linesHtml}
      </div>
    </section>
  `;
}

function renderComicSheet(state) {
  const count = state.comicPanels === 6 ? 6 : 4;
  const panels = Array.from({ length: count }, (_, idx) => {
    const caption = state.comicCaptions
      ? '<div class="comic-caption-line"></div>'
      : '';
    return `
      <div class="comic-panel-wrap">
        <div class="comic-panel">
          <span class="comic-panel-num">${idx + 1}</span>
        </div>
        ${caption}
      </div>
    `;
  }).join('');

  return `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: state.title || 'Comic Strip Storyboard',
        subtitle: `${count}-Panel Storyboard`,
        showNameDate: true
      })}
      <div class="comic-grid comic-grid--${count}">
        ${panels}
      </div>
    </section>
  `;
}

function renderUtilitySheet(state) {
  // 7.5in x 9.0in printable area in points: 540 x 648
  const w = 540;
  const h = 648;
  let innerSvg = '';
  let subtitle = 'Practice Paper';

  if (state.utilityKind === 'music-staff') {
    subtitle = 'Music Staff Paper · 8 Staves';
    const staves = 8;
    const topMargin = 20;
    const staffGap = 76;
    const lineStep = 6.5;
    const paths = [];
    for (let s = 0; s < staves; s += 1) {
      const y0 = topMargin + s * staffGap;
      for (let l = 0; l < 5; l += 1) {
        const y = y0 + l * lineStep;
        paths.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#222" stroke-width="0.9" />`);
      }
      paths.push(`<line x1="0" y1="${y0}" x2="0" y2="${y0 + 4 * lineStep}" stroke="#000" stroke-width="1.4" />`);
      paths.push(`<line x1="${w}" y1="${y0}" x2="${w}" y2="${y0 + 4 * lineStep}" stroke="#000" stroke-width="1.4" />`);
    }
    innerSvg = paths.join('');
  } else if (state.utilityKind.startsWith('dot-')) {
    const step = state.utilityKind === 'dot-half' ? 36 : 18;
    subtitle = state.utilityKind === 'dot-half' ? 'Dot Grid · 1/2 inch' : 'Dot Grid · 1/4 inch';
    const circles = [];
    for (let y = step / 2; y <= h - 4; y += step) {
      for (let x = step / 2; x <= w - 4; x += step) {
        circles.push(`<circle cx="${x}" cy="${y}" r="1.15" fill="#444" />`);
      }
    }
    innerSvg = circles.join('');
  } else {
    let step = 18;
    if (state.utilityKind === 'graph-half') {
      step = 36;
      subtitle = 'Graph Paper · 1/2 inch';
    } else if (state.utilityKind === 'graph-cm') {
      step = 28.346;
      subtitle = 'Graph Paper · 1 cm';
    } else {
      subtitle = 'Graph Paper · 1/4 inch';
    }
    const cols = Math.floor(w / step);
    const rows = Math.floor(h / step);
    const maxW = Number((cols * step).toFixed(2));
    const maxH = Number((rows * step).toFixed(2));
    const lines = [];
    for (let c = 0; c <= cols; c += 1) {
      const x = (c * step).toFixed(2);
      const major = c === 0 || c === cols;
      lines.push(
        `<line x1="${x}" y1="0" x2="${x}" y2="${maxH}" stroke="${major ? '#000' : '#888'}" stroke-width="${major ? 1.1 : 0.6}" />`
      );
    }
    for (let r = 0; r <= rows; r += 1) {
      const y = (r * step).toFixed(2);
      const major = r === 0 || r === rows;
      lines.push(
        `<line x1="0" y1="${y}" x2="${maxW}" y2="${y}" stroke="${major ? '#000' : '#888'}" stroke-width="${major ? 1.1 : 0.6}" />`
      );
    }
    innerSvg = lines.join('');
  }

  return `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: state.title || 'Grid & Practice Paper',
        subtitle,
        showNameDate: true
      })}
      <div class="utility-svg-wrap">
        <svg class="utility-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHtml(subtitle)}">
          ${innerSvg}
        </svg>
      </div>
    </section>
  `;
}

/**
 * Render printable sheets for Story & Utility Paper.
 * @param {ReturnType<typeof createDefaultState>} state
 */
export function renderSheets(state) {
  if (state.subMode === 'comic') return renderComicSheet(state);
  if (state.subMode === 'utility') return renderUtilitySheet(state);
  return renderDrawWriteSheet(state);
}
