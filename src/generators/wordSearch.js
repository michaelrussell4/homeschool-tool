import { createRng, randomSeedString, shuffle } from '../utils/prng.js';
import { clampInt, escapeHtml, renderSheetHeader } from '../utils/dom.js';

const DEFAULT_WORDS = [
  'PLANET',
  'COMET',
  'ORBIT',
  'GALAXY',
  'NEBULA',
  'ROCKET',
  'ECLIPSE',
  'GRAVITY',
  'METEOR',
  'STARLIGHT'
].join('\n');

const DIRECTIONS = {
  easy: [
    [0, 1],
    [1, 0]
  ],
  medium: [
    [0, 1],
    [1, 0],
    [1, 1],
    [-1, 1]
  ],
  hard: [
    [0, 1],
    [1, 0],
    [1, 1],
    [-1, 1],
    [0, -1],
    [-1, 0],
    [-1, -1],
    [1, -1]
  ]
};

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Create default state for Word Search.
 */
export function createDefaultState() {
  return {
    title: 'Space Word Search',
    wordsText: DEFAULT_WORDS,
    gridSize: 12,
    difficulty: 'medium',
    showWordBank: true,
    includeAnswerKey: true,
    seed: '104928'
  };
}

/**
 * Parse raw word list input into deduplicated uppercase entries.
 * @param {string} text
 * @returns {{ display: string, clean: string }[]}
 */
export function parseWordList(text) {
  const rawTokens = String(text ?? '')
    .split(/[\n,]+/)
    .map((token) => token.trim())
    .filter(Boolean);

  const seen = new Set();
  const parsed = [];

  for (const token of rawTokens) {
    const clean = token.toUpperCase().replace(/[^A-Z]/g, '');
    if (clean.length < 2 || seen.has(clean)) continue;
    seen.add(clean);
    parsed.push({
      display: token.toUpperCase(),
      clean
    });
  }

  return parsed;
}

/**
 * Generate a deterministic seeded word search grid.
 * @param {object} options
 * @param {string | { display: string, clean: string }[]} options.words
 * @param {number} options.gridSize
 * @param {'easy' | 'medium' | 'hard'} options.difficulty
 * @param {string | number} options.seed
 */
export function generateWordSearch({ words, gridSize, difficulty = 'medium', seed }) {
  const size = clampInt(gridSize, 8, 20, 12);
  const rng = createRng(seed);
  const wordEntries = Array.isArray(words) ? words : parseWordList(words);
  const dirs = DIRECTIONS[difficulty] || DIRECTIONS.medium;

  const grid = Array.from({ length: size }, () => Array(size).fill(''));
  const placed = [];
  const unplaced = [];

  // Place longest words first for better fit
  const ordered = [...wordEntries].sort((a, b) => b.clean.length - a.clean.length);

  for (const entry of ordered) {
    const word = entry.clean;
    if (word.length > size) {
      unplaced.push(entry);
      continue;
    }

    const candidates = [];
    for (const [dr, dc] of dirs) {
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          const endR = r + (word.length - 1) * dr;
          const endC = c + (word.length - 1) * dc;
          if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;

          let fits = true;
          let intersections = 0;
          for (let i = 0; i < word.length; i += 1) {
            const cell = grid[r + i * dr][c + i * dc];
            if (cell !== '' && cell !== word[i]) {
              fits = false;
              break;
            }
            if (cell === word[i]) {
              intersections += 1;
            }
          }

          if (fits) {
            candidates.push({ row: r, col: c, dr, dc, endRow: endR, endCol: endC, intersections });
          }
        }
      }
    }

    if (candidates.length === 0) {
      unplaced.push(entry);
      continue;
    }

    // Prefer placements that cross existing words when possible
    const crossing = candidates.filter((cand) => cand.intersections > 0);
    const pool = crossing.length > 0 ? crossing : candidates;
    const chosen = shuffle(rng, pool)[0];

    for (let i = 0; i < word.length; i += 1) {
      grid[chosen.row + i * chosen.dr][chosen.col + i * chosen.dc] = word[i];
    }

    placed.push({
      display: entry.display,
      word,
      row: chosen.row,
      col: chosen.col,
      dr: chosen.dr,
      dc: chosen.dc,
      endRow: chosen.endRow,
      endCol: chosen.endCol
    });
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (grid[r][c] === '') {
        grid[r][c] = ALPHABET[Math.floor(rng() * ALPHABET.length)];
      }
    }
  }

  return {
    grid,
    gridSize: size,
    placed,
    unplaced
  };
}

/**
 * Render sidebar controls HTML for Word Search.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderControls(state) {
  return `
    <div class="control-group">
      <label class="control-label" for="ws-title">Puzzle Title</label>
      <input
        id="ws-title"
        class="control-input"
        type="text"
        data-field="title"
        value="${escapeHtml(state.title)}"
        maxlength="60"
      />
    </div>

    <div class="control-group">
      <label class="control-label" for="ws-words">Word List (one per line or comma-separated)</label>
      <textarea
        id="ws-words"
        class="control-textarea"
        rows="6"
        data-field="wordsText"
        placeholder="Enter words (letters A-Z)..."
      >${escapeHtml(state.wordsText)}</textarea>
      <div class="control-status" data-ws-status></div>
    </div>

    <div class="control-group">
      <div class="control-label-row">
        <label class="control-label" for="ws-size">Grid Size</label>
        <span class="control-readout" data-readout="gridSize">${escapeHtml(state.gridSize)} × ${escapeHtml(state.gridSize)}</span>
      </div>
      <input
        id="ws-size"
        class="control-range"
        type="range"
        min="8"
        max="20"
        step="1"
        data-field="gridSize"
        value="${escapeHtml(state.gridSize)}"
      />
    </div>

    <div class="control-group">
      <span class="control-label">Difficulty (Word Directions)</span>
      <div class="segmented segmented--3" role="group" aria-label="Word Search Difficulty">
        <button
          type="button"
          class="segmented-btn ${state.difficulty === 'easy' ? 'is-active' : ''}"
          data-difficulty="easy"
        >Easy</button>
        <button
          type="button"
          class="segmented-btn ${state.difficulty === 'medium' ? 'is-active' : ''}"
          data-difficulty="medium"
        >Medium</button>
        <button
          type="button"
          class="segmented-btn ${state.difficulty === 'hard' ? 'is-active' : ''}"
          data-difficulty="hard"
        >Hard</button>
      </div>
    </div>

    <div class="control-group control-checks">
      <label class="control-check">
        <input type="checkbox" data-field="showWordBank" ${state.showWordBank ? 'checked' : ''} />
        <span>Show Word Bank below grid</span>
      </label>
      <label class="control-check">
        <input type="checkbox" data-field="includeAnswerKey" ${state.includeAnswerKey ? 'checked' : ''} />
        <span>Include Page 2 Answer Key</span>
      </label>
    </div>

    <div class="control-group">
      <label class="control-label" for="ws-seed">Puzzle Seed</label>
      <div class="seed-row">
        <input
          id="ws-seed"
          class="control-input"
          type="text"
          data-field="seed"
          value="${escapeHtml(state.seed)}"
          maxlength="24"
        />
        <button type="button" class="btn btn-secondary" data-action="new-seed">
          New Puzzle
        </button>
      </div>
    </div>
  `;
}

function updateStatusBanner(container, state) {
  const statusEl = container.querySelector('[data-ws-status]');
  if (!statusEl) return;
  const result = generateWordSearch({
    words: state.wordsText,
    gridSize: state.gridSize,
    difficulty: state.difficulty,
    seed: state.seed
  });

  if (result.unplaced.length > 0) {
    const names = result.unplaced.map((w) => w.display).join(', ');
    statusEl.className = 'control-status is-warning';
    statusEl.textContent = `${result.placed.length} placed · Could not fit: ${names} (increase grid size)`;
  } else {
    statusEl.className = 'control-status';
    statusEl.textContent = `${result.placed.length} words placed in ${result.gridSize}×${result.gridSize} grid`;
  }
}

/**
 * Bind DOM listeners for Word Search controls.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {() => void} onChange
 */
export function bindControls(container, state, onChange) {
  const sizeReadout = container.querySelector('[data-readout="gridSize"]');
  updateStatusBanner(container, state);

  container.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;

    const field = target.dataset.field;
    if (field === 'title') {
      state.title = target.value;
      onChange();
    } else if (field === 'wordsText') {
      state.wordsText = target.value;
      updateStatusBanner(container, state);
      onChange();
    } else if (field === 'gridSize') {
      state.gridSize = clampInt(target.value, 8, 20, 12);
      if (sizeReadout) sizeReadout.textContent = `${state.gridSize} × ${state.gridSize}`;
      updateStatusBanner(container, state);
      onChange();
    } else if (field === 'seed') {
      state.seed = target.value;
      updateStatusBanner(container, state);
      onChange();
    }
  });

  container.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    const field = target.dataset.field;
    if (field === 'showWordBank' || field === 'includeAnswerKey') {
      state[field] = target.checked;
      onChange();
    }
  });

  container.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const diffBtn = target.closest('[data-difficulty]');
    if (diffBtn instanceof HTMLElement) {
      state.difficulty = diffBtn.dataset.difficulty;
      container.querySelectorAll('[data-difficulty]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === diffBtn);
      });
      updateStatusBanner(container, state);
      onChange();
      return;
    }

    const seedBtn = target.closest('[data-action="new-seed"]');
    if (seedBtn) {
      state.seed = randomSeedString();
      const seedInput = container.querySelector('[data-field="seed"]');
      if (seedInput instanceof HTMLInputElement) seedInput.value = state.seed;
      updateStatusBanner(container, state);
      onChange();
    }
  });
}

function renderAnswerOverlaySvg(result) {
  const n = result.gridSize;
  const lines = result.placed
    .map((item) => {
      const x1 = item.col + 0.5;
      const y1 = item.row + 0.5;
      const x2 = item.endCol + 0.5;
      const y2 = item.endRow + 0.5;
      return `
        <line
          x1="${x1}"
          y1="${y1}"
          x2="${x2}"
          y2="${y2}"
          stroke="rgba(0, 0, 0, 0.22)"
          stroke-width="0.68"
          stroke-linecap="round"
        />
        <line
          x1="${x1}"
          y1="${y1}"
          x2="${x2}"
          y2="${y2}"
          stroke="#000"
          stroke-width="0.06"
          stroke-linecap="round"
          stroke-dasharray="0.14 0.1"
        />
      `;
    })
    .join('');

  return `
    <svg
      class="ws-answer-overlay"
      viewBox="0 0 ${n} ${n}"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      ${lines}
    </svg>
  `;
}

function renderGridAndBank(result, showWordBank, isAnswerKey) {
  const n = result.gridSize;
  const cellsHtml = result.grid
    .flatMap((row) =>
      row.map((letter) => `<div class="ws-cell">${escapeHtml(letter)}</div>`)
    )
    .join('');

  const overlayHtml = isAnswerKey ? renderAnswerOverlaySvg(result) : '';

  const wordBankHtml = showWordBank
    ? `
      <div class="ws-bank">
        <h2 class="ws-bank-title">Word Bank (${result.placed.length})</h2>
        <ul class="ws-bank-list">
          ${result.placed
            .map(
              (item) => `
              <li class="ws-bank-item">
                <span class="ws-checkbox" aria-hidden="true"></span>
                <span>${escapeHtml(item.display)}</span>
              </li>`
            )
            .join('')}
        </ul>
      </div>
    `
    : '';

  return `
    <div class="ws-board-wrap">
      <div class="ws-grid-frame" style="--ws-size: ${n};">
        <div class="ws-grid" style="--ws-size: ${n};">
          ${cellsHtml}
        </div>
        ${overlayHtml}
      </div>
      ${wordBankHtml}
    </div>
  `;
}

/**
 * Render printable Word Search sheets.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderSheets(state) {
  const result = generateWordSearch({
    words: state.wordsText,
    gridSize: state.gridSize,
    difficulty: state.difficulty,
    seed: state.seed
  });

  const diffLabel =
    state.difficulty.charAt(0).toUpperCase() + state.difficulty.slice(1);
  const subtitle = `${result.gridSize}×${result.gridSize} Grid · ${diffLabel} · Find ${result.placed.length} words`;

  const puzzlePage = `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: state.title || 'Word Search Puzzle',
        subtitle,
        showNameDate: true
      })}
      ${renderGridAndBank(result, state.showWordBank, false)}
    </section>
  `;

  if (!state.includeAnswerKey) {
    return puzzlePage;
  }

  const keyPage = `
    <section class="sheet-page sheet-answer-key">
      ${renderSheetHeader({
        title: state.title || 'Word Search Puzzle',
        subtitle: `${subtitle} · Seed #${state.seed || '0'}`,
        showNameDate: false,
        badge: 'ANSWER KEY'
      })}
      ${renderGridAndBank(result, state.showWordBank, true)}
    </section>
  `;

  return `${puzzlePage}${keyPage}`;
}
