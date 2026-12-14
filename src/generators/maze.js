import { createRng, randomSeedString, shuffle } from '../utils/prng.js';
import { clampInt, escapeHtml, renderSheetHeader } from '../utils/dom.js';

const PRESETS = {
  easy: { label: 'Easy (10×10)', cols: 10, rows: 10 },
  medium: { label: 'Medium (18×18)', cols: 18, rows: 18 },
  hard: { label: 'Hard (26×26)', cols: 26, rows: 26 },
  expert: { label: 'Expert (34×34)', cols: 34, rows: 34 }
};

const DIRS = [
  { key: 'N', dr: -1, dc: 0, opp: 'S' },
  { key: 'E', dr: 0, dc: 1, opp: 'W' },
  { key: 'S', dr: 1, dc: 0, opp: 'N' },
  { key: 'W', dr: 0, dc: -1, opp: 'E' }
];

/**
 * Create default state for the Maze generator.
 */
export function createDefaultState() {
  return {
    title: 'Maze Challenge',
    preset: 'medium',
    cols: 18,
    rows: 18,
    includeSolution: true,
    seed: '772315'
  };
}

/**
 * Generate a perfect spanning-tree maze and its unique BFS solution path.
 * @param {object} options
 * @param {number} options.cols
 * @param {number} options.rows
 * @param {string | number} options.seed
 */
export function generateMaze({ cols = 18, rows = 18, seed }) {
  const cCount = clampInt(cols, 5, 42, 18);
  const rCount = clampInt(rows, 5, 42, 18);
  const rng = createRng(seed);

  const cells = Array.from({ length: rCount }, () =>
    Array.from({ length: cCount }, () => ({
      N: true,
      E: true,
      S: true,
      W: true,
      visited: false
    }))
  );

  // Iterative Recursive Backtracker
  const stack = [{ r: 0, c: 0 }];
  cells[0][0].visited = true;

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors = [];

    for (const dir of DIRS) {
      const nr = current.r + dir.dr;
      const nc = current.c + dir.dc;
      if (nr >= 0 && nr < rCount && nc >= 0 && nc < cCount && !cells[nr][nc].visited) {
        neighbors.push({ nr, nc, dir });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const next = shuffle(rng, neighbors)[0];
    cells[current.r][current.c][next.dir.key] = false;
    cells[next.nr][next.nc][next.dir.opp] = false;
    cells[next.nr][next.nc].visited = true;
    stack.push({ r: next.nr, c: next.nc });
  }

  // Open start entrance at top-left and finish exit at bottom-right
  cells[0][0].N = false;
  cells[rCount - 1][cCount - 1].S = false;

  // Solve shortest/unique path via BFS
  const parent = new Map();
  const queue = [{ r: 0, c: 0 }];
  const startKey = '0,0';
  const goalKey = `${rCount - 1},${cCount - 1}`;
  parent.set(startKey, null);

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    const curKey = `${cur.r},${cur.c}`;
    if (curKey === goalKey) break;

    for (const dir of DIRS) {
      if (cells[cur.r][cur.c][dir.key]) continue;
      const nr = cur.r + dir.dr;
      const nc = cur.c + dir.dc;
      if (nr < 0 || nr >= rCount || nc < 0 || nc >= cCount) continue;
      const nextKey = `${nr},${nc}`;
      if (!parent.has(nextKey)) {
        parent.set(nextKey, curKey);
        queue.push({ r: nr, c: nc });
      }
    }
  }

  const solutionPath = [];
  let traceKey = goalKey;
  while (traceKey !== null && traceKey !== undefined) {
    const [rStr, cStr] = traceKey.split(',');
    solutionPath.push({ r: Number(rStr), c: Number(cStr) });
    traceKey = parent.get(traceKey);
  }
  solutionPath.reverse();

  return {
    cols: cCount,
    rows: rCount,
    cells,
    solutionPath
  };
}

/**
 * Render sidebar controls HTML for Maze generator.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderControls(state) {
  return `
    <div class="control-group">
      <label class="control-label" for="maze-title">Worksheet Title</label>
      <input
        id="maze-title"
        class="control-input"
        type="text"
        data-field="title"
        value="${escapeHtml(state.title)}"
        maxlength="60"
      />
    </div>

    <div class="control-group">
      <label class="control-label" for="maze-preset">Difficulty Preset</label>
      <select id="maze-preset" class="control-select" data-field="preset">
        ${Object.entries(PRESETS)
          .map(
            ([key, info]) =>
              `<option value="${key}" ${state.preset === key ? 'selected' : ''}>${escapeHtml(info.label)}</option>`
          )
          .join('')}
        <option value="custom" ${state.preset === 'custom' ? 'selected' : ''}>Custom Grid</option>
      </select>
    </div>

    <div class="control-row">
      <div class="control-group">
        <label class="control-label" for="maze-cols">Columns</label>
        <input
          id="maze-cols"
          class="control-input"
          type="number"
          min="5"
          max="42"
          data-field="cols"
          value="${escapeHtml(state.cols)}"
        />
      </div>
      <div class="control-group">
        <label class="control-label" for="maze-rows">Rows</label>
        <input
          id="maze-rows"
          class="control-input"
          type="number"
          min="5"
          max="42"
          data-field="rows"
          value="${escapeHtml(state.rows)}"
        />
      </div>
    </div>

    <div class="control-group control-checks">
      <label class="control-check">
        <input type="checkbox" data-field="includeSolution" ${state.includeSolution ? 'checked' : ''} />
        <span>Include Page 2 Solution Key</span>
      </label>
    </div>

    <div class="control-group">
      <label class="control-label" for="maze-seed">Maze Seed</label>
      <div class="seed-row">
        <input
          id="maze-seed"
          class="control-input"
          type="text"
          data-field="seed"
          value="${escapeHtml(state.seed)}"
          maxlength="24"
        />
        <button type="button" class="btn btn-secondary" data-action="new-seed">
          New Maze
        </button>
      </div>
    </div>
  `;
}

/**
 * Bind DOM listeners for Maze controls.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {() => void} onChange
 */
export function bindControls(container, state, onChange) {
  const presetSelect = container.querySelector('[data-field="preset"]');
  const colsInput = container.querySelector('[data-field="cols"]');
  const rowsInput = container.querySelector('[data-field="rows"]');

  container.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    const field = target.dataset.field;
    if (field === 'title') {
      state.title = target.value;
      onChange();
    } else if (field === 'cols' || field === 'rows') {
      state[field] = clampInt(target.value, 5, 42, 18);
      state.preset = 'custom';
      if (presetSelect instanceof HTMLSelectElement) presetSelect.value = 'custom';
      onChange();
    } else if (field === 'seed') {
      state.seed = target.value;
      onChange();
    }
  });

  container.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;

    const field = target.dataset.field;
    if (field === 'preset') {
      const presetKey = target.value;
      state.preset = presetKey;
      const preset = PRESETS[presetKey];
      if (preset) {
        state.cols = preset.cols;
        state.rows = preset.rows;
        if (colsInput instanceof HTMLInputElement) colsInput.value = String(preset.cols);
        if (rowsInput instanceof HTMLInputElement) rowsInput.value = String(preset.rows);
      }
      onChange();
    } else if (field === 'includeSolution') {
      state.includeSolution = target.checked;
      onChange();
    }
  });

  container.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest('[data-action="new-seed"]')) {
      state.seed = randomSeedString();
      const seedInput = container.querySelector('[data-field="seed"]');
      if (seedInput instanceof HTMLInputElement) seedInput.value = state.seed;
      onChange();
    }
  });
}

function renderMazeSvg(maze, showSolution) {
  const { cols, rows, cells, solutionPath } = maze;
  const maxDim = Math.max(cols, rows);
  const cellSize = Math.max(12, Math.floor(540 / maxDim));
  const width = cols * cellSize;
  const height = rows * cellSize;
  const padTop = 28;
  const padBottom = 28;
  const padSide = 10;
  const totalW = width + padSide * 2;
  const totalH = height + padTop + padBottom;
  const wallStroke = Math.max(1.4, Math.min(2.8, cellSize * 0.11));

  // Build crisp merged horizontal and vertical wall segments
  const wallSegments = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = padSide + c * cellSize;
      const y = padTop + r * cellSize;
      const cell = cells[r][c];
      if (r === 0 && cell.N) {
        wallSegments.push(`M${x},${y}h${cellSize}`);
      }
      if (c === 0 && cell.W) {
        wallSegments.push(`M${x},${y}v${cellSize}`);
      }
      if (cell.E) {
        wallSegments.push(`M${x + cellSize},${y}v${cellSize}`);
      }
      if (cell.S) {
        wallSegments.push(`M${x},${y + cellSize}h${cellSize}`);
      }
    }
  }

  let solutionSvg = '';
  if (showSolution && solutionPath.length > 0) {
    const pts = [
      `${padSide + cellSize * 0.5},${padTop - 4}`,
      ...solutionPath.map(
        ({ r, c }) =>
          `${padSide + (c + 0.5) * cellSize},${padTop + (r + 0.5) * cellSize}`
      ),
      `${padSide + (cols - 0.5) * cellSize},${padTop + height + 4}`
    ].join(' ');

    const dash = Math.max(4, cellSize * 0.32);
    const gap = Math.max(3, cellSize * 0.22);
    const pathStroke = Math.max(1.5, cellSize * 0.18);

    solutionSvg = `
      <polyline
        points="${pts}"
        fill="none"
        stroke="#000"
        stroke-width="${pathStroke.toFixed(2)}"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-dasharray="${dash.toFixed(1)} ${gap.toFixed(1)}"
        opacity="0.72"
      />
    `;
  }

  const startX = padSide + cellSize * 0.5;
  const finishX = padSide + (cols - 0.5) * cellSize;
  const finishY = padTop + height;

  return `
    <div class="maze-wrap">
      <svg
        class="maze-svg"
        viewBox="0 0 ${totalW} ${totalH}"
        role="img"
        aria-label="${cols} by ${rows} printable maze"
      >
        <text
          x="${startX}"
          y="${padTop - 10}"
          text-anchor="middle"
          font-size="11"
          font-weight="700"
          letter-spacing="0.06em"
          fill="#000"
        >START ↓</text>
        ${solutionSvg}
        <path
          d="${wallSegments.join(' ')}"
          fill="none"
          stroke="#000"
          stroke-width="${wallStroke.toFixed(2)}"
          stroke-linecap="square"
        />
        <text
          x="${finishX}"
          y="${finishY + 18}"
          text-anchor="middle"
          font-size="11"
          font-weight="700"
          letter-spacing="0.06em"
          fill="#000"
        >↓ FINISH</text>
      </svg>
    </div>
  `;
}

/**
 * Render printable Maze worksheet pages.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderSheets(state) {
  const maze = generateMaze({
    cols: state.cols,
    rows: state.rows,
    seed: state.seed
  });

  const subtitle = `${maze.cols} × ${maze.rows} Grid · Seed #${state.seed || '0'}`;

  const puzzlePage = `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: state.title || 'Maze Challenge',
        subtitle,
        showNameDate: true
      })}
      ${renderMazeSvg(maze, false)}
    </section>
  `;

  if (!state.includeSolution) {
    return puzzlePage;
  }

  const solutionPage = `
    <section class="sheet-page sheet-answer-key">
      ${renderSheetHeader({
        title: state.title || 'Maze Challenge',
        subtitle,
        showNameDate: false,
        badge: 'SOLUTION'
      })}
      ${renderMazeSvg(maze, true)}
    </section>
  `;

  return `${puzzlePage}${solutionPage}`;
}
