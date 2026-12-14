import { createRng, randInt, randomSeedString } from '../utils/prng.js';
import { clampInt, escapeHtml, renderSheetHeader } from '../utils/dom.js';

const OP_SYMBOLS = {
  add: '+',
  sub: '−',
  mul: '×',
  div: '÷'
};

const OP_LABELS = {
  add: 'Addition (+)',
  sub: 'Subtraction (−)',
  mul: 'Multiplication (×)',
  div: 'Division (÷)',
  mixed: 'Mixed Operations'
};

/**
 * Create default state for the Math Drill generator.
 */
export function createDefaultState() {
  return {
    title: 'Math Facts Practice',
    operation: 'add',
    mixedOps: {
      add: true,
      sub: true,
      mul: true,
      div: true
    },
    min: 1,
    max: 12,
    count: 24,
    layout: 'vertical',
    noNegatives: true,
    showNumbers: true,
    includeAnswerKey: true,
    seed: '482910'
  };
}

/**
 * Generate a single math problem for a given operation.
 * @param {() => number} rng
 * @param {'add' | 'sub' | 'mul' | 'div'} op
 * @param {number} lo
 * @param {number} hi
 * @param {boolean} noNegatives
 */
function buildSingleProblem(rng, op, lo, hi, noNegatives) {
  if (op === 'div') {
    const minDivisor = Math.max(1, lo);
    const maxDivisor = Math.max(minDivisor, hi);
    const divisor = randInt(rng, minDivisor, maxDivisor);
    const minQuotient = Math.max(0, lo);
    const maxQuotient = Math.max(minQuotient, hi);
    const quotient = randInt(rng, minQuotient, maxQuotient);
    return {
      a: divisor * quotient,
      b: divisor,
      op,
      symbol: OP_SYMBOLS.div,
      answer: quotient
    };
  }

  let a = randInt(rng, lo, hi);
  let b = randInt(rng, lo, hi);

  if (op === 'sub' && noNegatives && a < b) {
    [a, b] = [b, a];
  }

  const answer =
    op === 'add' ? a + b : op === 'sub' ? a - b : a * b;

  return {
    a,
    b,
    op,
    symbol: OP_SYMBOLS[op],
    answer
  };
}

/**
 * Generate deterministic math drill problems from state.
 * @param {ReturnType<typeof createDefaultState>} state
 */
export function generateMathProblems(state) {
  const rng = createRng(state.seed);
  const rawMin = clampInt(state.min, 0, 9999, 1);
  const rawMax = clampInt(state.max, 0, 9999, 12);
  const lo = Math.min(rawMin, rawMax);
  const hi = Math.max(rawMin, rawMax);
  const count = clampInt(state.count, 4, 60, 24);

  const enabledMixed = ['add', 'sub', 'mul', 'div'].filter(
    (key) => state.mixedOps?.[key]
  );
  const mixedPool = enabledMixed.length > 0 ? enabledMixed : ['add'];

  const problems = [];
  let prevKey = '';

  for (let i = 0; i < count; i += 1) {
    let candidate = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const op =
        state.operation === 'mixed'
          ? mixedPool[randInt(rng, 0, mixedPool.length - 1)]
          : state.operation;
      candidate = buildSingleProblem(rng, op, lo, hi, Boolean(state.noNegatives));
      const key = `${candidate.a}|${candidate.op}|${candidate.b}`;
      if (key !== prevKey) {
        prevKey = key;
        break;
      }
    }
    problems.push({
      index: i + 1,
      ...candidate
    });
  }

  return problems;
}

/**
 * Render sidebar controls HTML for Math Drill.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderControls(state) {
  const mixedHidden = state.operation === 'mixed' ? '' : 'hidden';

  return `
    <div class="control-group">
      <label class="control-label" for="math-title">Worksheet Title</label>
      <input
        id="math-title"
        class="control-input"
        type="text"
        data-field="title"
        value="${escapeHtml(state.title)}"
        maxlength="60"
      />
    </div>

    <div class="control-group">
      <label class="control-label" for="math-op">Operation</label>
      <select id="math-op" class="control-select" data-field="operation">
        ${Object.entries(OP_LABELS)
          .map(
            ([value, label]) =>
              `<option value="${value}" ${state.operation === value ? 'selected' : ''}>${escapeHtml(label)}</option>`
          )
          .join('')}
      </select>
    </div>

    <div class="control-group ${mixedHidden}" data-mixed-group>
      <span class="control-label">Included in Mixed</span>
      <div class="checkbox-grid">
        ${[
          ['add', '+ Addition'],
          ['sub', '− Subtraction'],
          ['mul', '× Multiplication'],
          ['div', '÷ Division']
        ]
          .map(
            ([key, label]) => `
            <label class="control-check">
              <input type="checkbox" data-mixed-op="${key}" ${state.mixedOps[key] ? 'checked' : ''} />
              <span>${label}</span>
            </label>`
          )
          .join('')}
      </div>
    </div>

    <div class="control-row">
      <div class="control-group">
        <label class="control-label" for="math-min">Min Number</label>
        <input
          id="math-min"
          class="control-input"
          type="number"
          min="0"
          max="999"
          data-field="min"
          value="${escapeHtml(state.min)}"
        />
      </div>
      <div class="control-group">
        <label class="control-label" for="math-max">Max Number</label>
        <input
          id="math-max"
          class="control-input"
          type="number"
          min="0"
          max="999"
          data-field="max"
          value="${escapeHtml(state.max)}"
        />
      </div>
    </div>

    <div class="control-group">
      <div class="control-label-row">
        <label class="control-label" for="math-count">Problem Count</label>
        <span class="control-readout" data-readout="count">${escapeHtml(state.count)}</span>
      </div>
      <input
        id="math-count"
        class="control-range"
        type="range"
        min="6"
        max="60"
        step="1"
        data-field="count"
        value="${escapeHtml(state.count)}"
      />
    </div>

    <div class="control-group">
      <span class="control-label">Problem Layout</span>
      <div class="segmented" role="group" aria-label="Problem Layout">
        <button
          type="button"
          class="segmented-btn ${state.layout === 'vertical' ? 'is-active' : ''}"
          data-layout="vertical"
        >Vertical</button>
        <button
          type="button"
          class="segmented-btn ${state.layout === 'horizontal' ? 'is-active' : ''}"
          data-layout="horizontal"
        >Horizontal</button>
      </div>
    </div>

    <div class="control-group control-checks">
      <label class="control-check">
        <input type="checkbox" data-field="noNegatives" ${state.noNegatives ? 'checked' : ''} />
        <span>No negative answers (subtraction)</span>
      </label>
      <label class="control-check">
        <input type="checkbox" data-field="showNumbers" ${state.showNumbers ? 'checked' : ''} />
        <span>Show problem numbers</span>
      </label>
      <label class="control-check">
        <input type="checkbox" data-field="includeAnswerKey" ${state.includeAnswerKey ? 'checked' : ''} />
        <span>Include Page 2 Answer Key</span>
      </label>
    </div>

    <div class="control-group">
      <label class="control-label" for="math-seed">Problem Set Seed</label>
      <div class="seed-row">
        <input
          id="math-seed"
          class="control-input"
          type="text"
          data-field="seed"
          value="${escapeHtml(state.seed)}"
          maxlength="24"
        />
        <button type="button" class="btn btn-secondary" data-action="new-seed">
          New Problem Set
        </button>
      </div>
    </div>
  `;
}

/**
 * Bind DOM listeners for Math Drill controls.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {() => void} onChange
 */
export function bindControls(container, state, onChange) {
  const mixedGroup = container.querySelector('[data-mixed-group]');
  const countReadout = container.querySelector('[data-readout="count"]');

  container.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;

    const field = target.dataset.field;
    if (field === 'title') {
      state.title = target.value;
      onChange();
    } else if (field === 'min') {
      state.min = clampInt(target.value, 0, 999, 0);
      onChange();
    } else if (field === 'max') {
      state.max = clampInt(target.value, 0, 999, 12);
      onChange();
    } else if (field === 'count') {
      state.count = clampInt(target.value, 6, 60, 24);
      if (countReadout) countReadout.textContent = String(state.count);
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
    if (field === 'operation') {
      state.operation = target.value;
      if (mixedGroup) {
        mixedGroup.classList.toggle('hidden', state.operation !== 'mixed');
      }
      onChange();
    } else if (field === 'noNegatives' || field === 'showNumbers' || field === 'includeAnswerKey') {
      state[field] = target.checked;
      onChange();
    } else if (target.dataset.mixedOp) {
      const opKey = target.dataset.mixedOp;
      state.mixedOps[opKey] = target.checked;
      // Ensure at least one operation stays checked
      const anyChecked = Object.values(state.mixedOps).some(Boolean);
      if (!anyChecked) {
        state.mixedOps[opKey] = true;
        target.checked = true;
      }
      onChange();
    }
  });

  container.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const layoutBtn = target.closest('[data-layout]');
    if (layoutBtn instanceof HTMLElement) {
      state.layout = layoutBtn.dataset.layout;
      container.querySelectorAll('[data-layout]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === layoutBtn);
      });
      onChange();
      return;
    }

    const seedBtn = target.closest('[data-action="new-seed"]');
    if (seedBtn) {
      state.seed = randomSeedString();
      const seedInput = container.querySelector('[data-field="seed"]');
      if (seedInput instanceof HTMLInputElement) {
        seedInput.value = state.seed;
      }
      onChange();
    }
  });
}

function getGridColumns(layout, count) {
  if (layout === 'horizontal') {
    return count <= 24 ? 2 : 3;
  }
  if (count <= 20) return 4;
  if (count <= 30) return 5;
  return 6;
}

function renderProblemGrid(problems, state, isAnswerKey) {
  const cols = getGridColumns(state.layout, problems.length);
  const compactClass = problems.length > 36 ? 'math-grid--compact' : '';

  const itemsHtml = problems
    .map((prob) => {
      const numBadge = state.showNumbers
        ? `<span class="math-num">${prob.index}.</span>`
        : '';

      if (state.layout === 'horizontal') {
        const answerSlot = isAnswerKey
          ? `<span class="math-h-answer">${prob.answer}</span>`
          : `<span class="math-h-blank"></span>`;
        return `
          <div class="math-card math-card--horizontal">
            ${numBadge}
            <div class="math-h-expr">
              <span>${prob.a}</span>
              <span class="math-h-op">${prob.symbol}</span>
              <span>${prob.b}</span>
              <span class="math-h-eq">=</span>
              ${answerSlot}
            </div>
          </div>
        `;
      }

      const answerRow = isAnswerKey
        ? `<div class="math-v-answer">${prob.answer}</div>`
        : `<div class="math-v-blank"></div>`;

      return `
        <div class="math-card math-card--vertical">
          ${numBadge}
          <div class="math-v-stack">
            <div class="math-v-top">${prob.a}</div>
            <div class="math-v-bottom">
              <span class="math-v-op">${prob.symbol}</span>
              <span class="math-v-b">${prob.b}</span>
            </div>
            <div class="math-v-bar"></div>
            ${answerRow}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div
      class="math-grid math-grid--${state.layout} ${compactClass}"
      style="--math-cols: ${cols};"
    >
      ${itemsHtml}
    </div>
  `;
}

/**
 * Render worksheet HTML pages for Math Drill.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderSheets(state) {
  const problems = generateMathProblems(state);
  const lo = Math.min(clampInt(state.min, 0, 9999, 1), clampInt(state.max, 0, 9999, 12));
  const hi = Math.max(clampInt(state.min, 0, 9999, 1), clampInt(state.max, 0, 9999, 12));
  const opLabel = OP_LABELS[state.operation] || OP_LABELS.add;
  const subtitle = `${opLabel} · Numbers ${lo}–${hi} · ${problems.length} Problems`;

  const worksheetPage = `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: state.title || 'Math Facts Practice',
        subtitle,
        showNameDate: true,
        showScore: true,
        scoreTotal: problems.length
      })}
      ${renderProblemGrid(problems, state, false)}
    </section>
  `;

  if (!state.includeAnswerKey) {
    return worksheetPage;
  }

  const answerKeyPage = `
    <section class="sheet-page sheet-answer-key">
      ${renderSheetHeader({
        title: state.title || 'Math Facts Practice',
        subtitle: `${subtitle} · Seed #${state.seed || '0'}`,
        showNameDate: false,
        badge: 'ANSWER KEY'
      })}
      ${renderProblemGrid(problems, state, true)}
    </section>
  `;

  return `${worksheetPage}${answerKeyPage}`;
}
