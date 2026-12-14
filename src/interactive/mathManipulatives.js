import { escapeHtml, renderSheetHeader } from '../utils/dom.js';
import { createRng, randInt } from '../utils/prng.js';

const FRACTION_ROWS = [1, 2, 3, 4, 5, 6, 8, 10, 12];

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}

/**
 * Reduce a numerator/denominator fraction to lowest terms.
 * @param {number} num
 * @param {number} den
 * @returns {{ num: number, den: number }}
 */
export function simplifyFraction(num, den) {
  if (den === 0) throw new Error('Denominator cannot be zero');
  if (num === 0) return { num: 0, den: 1 };
  const sign = den < 0 ? -1 : 1;
  const g = gcd(num, den);
  return {
    num: (sign * num) / g,
    den: Math.abs(den) / g
  };
}

/**
 * Sum an array of unit-fraction denominators and return simplified fraction + decimal.
 * @param {readonly number[]} denominators
 */
export function sumFractions(denominators) {
  if (!denominators || denominators.length === 0) {
    return { num: 0, den: 1, text: '0', decimal: '0.00' };
  }
  let num = 0;
  let den = 1;
  for (const d of denominators) {
    const safeD = Math.max(1, Math.round(d));
    num = num * safeD + den;
    den *= safeD;
    const simp = simplifyFraction(num, den);
    num = simp.num;
    den = simp.den;
  }
  const whole = Math.floor(num / den);
  const rem = num % den;
  let text = '';
  if (num === 0) text = '0';
  else if (rem === 0) text = String(whole);
  else if (whole > 0) text = `${whole} ${rem}/${den}`;
  else text = `${num}/${den}`;

  return {
    num,
    den,
    text,
    decimal: (num / den).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
  };
}

function buildExampleFrames(a, b) {
  const arr = Array(20).fill(0);
  for (let i = 0; i < a && i < 20; i += 1) arr[i] = 1;
  for (let i = 0; i < b && a + i < 20; i += 1) arr[a + i] = 2;
  return arr;
}

export function createDefaultState() {
  return {
    tool: 'ten-frames',
    frameCount: 1,
    activeBrush: 1, // 1 = Teal, 2 = Amber, 0 = Eraser
    frames: buildExampleFrames(6, 4),
    challengeTarget: null,
    selectedStrips: ['2:0', '4:0', '4:1'],
    chartHighlights: Array.from({ length: 100 }, (_, i) => ((i + 1) % 5 === 0 ? 1 : 0)),
    chartSkipLabel: 'Multiples of 5'
  };
}

function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i += 1) {
    if (n % i === 0) return false;
  }
  return true;
}

/**
 * Render Interactive Math Manipulatives.
 */
export function renderInteractive(container, state, context) {
  if (state.activeBrush === undefined) state.activeBrush = 1;

  const renderBody = () => {
    let toolHtml = '';

    if (state.tool === 'ten-frames') {
      const totalCells = state.frameCount === 1 ? 10 : 20;
      const activeCells = state.frames.slice(0, totalCells);
      const tealCount = activeCells.filter((v) => v === 1).length;
      const amberCount = activeCells.filter((v) => v === 2).length;
      const sum = tealCount + amberCount;
      const remaining = totalCells - sum;

      const challengeBanner = state.challengeTarget
        ? (() => {
            const { a, b } = state.challengeTarget;
            const solved = tealCount === a && amberCount === b;
            return `
              <div class="quiz-feedback ${solved ? 'is-good' : 'is-try'}" style="margin-bottom: 12px; margin-top: 0;">
                ${
                  solved
                    ? `Great job! ${a} Teal + ${b} Amber = ${a + b}! (${remaining} empty to make ${totalCells})`
                    : `Challenge: Place <strong>${a} Teal</strong> counters and <strong>${b} Amber</strong> counters to build <strong>${a} + ${b}</strong>.`
                }
              </div>
            `;
          })()
        : '';

      const framesHtml = Array.from({ length: state.frameCount }, (_, fIdx) => {
        const slice = activeCells.slice(fIdx * 10, fIdx * 10 + 10);
        return `
          <div class="ten-frame" role="group" aria-label="Ten Frame ${fIdx + 1}">
            ${slice
              .map(
                (val, cIdx) => `
                <button
                  type="button"
                  class="ten-cell ${val === 1 ? 'is-teal' : val === 2 ? 'is-amber' : ''}"
                  data-frame-cell="${fIdx * 10 + cIdx}"
                  aria-label="Box ${fIdx * 10 + cIdx + 1}"
                >
                  <span class="ten-counter"></span>
                </button>
              `
              )
              .join('')}
          </div>
        `;
      }).join('');

      toolHtml = `
        <div class="studio-card studio-card--center">
          <div class="manip-explainer">
            <strong>How Ten-Frames Work:</strong> Each frame holds 10 boxes. Use two counter colors to picture addition facts (for example, <em>6 Teal + 4 Amber = 10</em>) and count the empty boxes left to make 10 or 20!
          </div>

          <div class="btn-row" style="margin-bottom: 12px; justify-content: center;">
            <div class="segmented" role="group" aria-label="Frame Count">
              <button type="button" class="segmented-btn ${state.frameCount === 1 ? 'is-active' : ''}" data-fcount="1">1 Ten-Frame (10)</button>
              <button type="button" class="segmented-btn ${state.frameCount === 2 ? 'is-active' : ''}" data-fcount="2">2 Ten-Frames (20)</button>
            </div>
            <button type="button" class="pill-btn" data-example="6,4,1">Example: 6 + 4 = 10</button>
            <button type="button" class="pill-btn" data-example="7,5,2">Example: 7 + 5 = 12</button>
            <button type="button" class="pill-btn" data-action="ten-challenge">Random Challenge</button>
            <button type="button" class="btn btn-secondary" data-action="clear-frames">Clear All</button>
          </div>

          <div class="brush-bar" role="group" aria-label="Counter Brush">
            <span class="brush-label">Click boxes to place:</span>
            <button type="button" class="brush-btn brush-btn--teal ${state.activeBrush === 1 ? 'is-active' : ''}" data-brush="1">
              <span class="brush-dot brush-dot--teal"></span> Teal (1st #)
            </button>
            <button type="button" class="brush-btn brush-btn--amber ${state.activeBrush === 2 ? 'is-active' : ''}" data-brush="2">
              <span class="brush-dot brush-dot--amber"></span> Amber (2nd #)
            </button>
            <button type="button" class="brush-btn ${state.activeBrush === 0 ? 'is-active' : ''}" data-brush="0">
              ○ Eraser
            </button>
          </div>

          ${challengeBanner}

          <div class="ten-frames-wrap">${framesHtml}</div>

          <div class="manip-readout">
            <span class="manip-pill manip-pill--teal">Teal: <strong>${tealCount}</strong></span>
            <span class="manip-plus">+</span>
            <span class="manip-pill manip-pill--amber">Amber: <strong>${amberCount}</strong></span>
            <span class="manip-equation">
              = <strong>${sum}</strong> &nbsp;·&nbsp; <strong>${remaining}</strong> empty ${remaining === 1 ? 'box' : 'boxes'} left to make ${totalCells}
            </span>
          </div>
        </div>
      `;
    } else if (state.tool === 'fractions') {
      const selected = new Set(state.selectedStrips);
      const selectedDenoms = [...selected].map((key) => Number(key.split(':')[0]));
      const total = sumFractions(selectedDenoms);

      toolHtml = `
        <div class="studio-card">
          <div class="manip-fraction-top">
            <div class="manip-equation">
              Selected Sum: <strong>${escapeHtml(total.text)}</strong>
              <span class="manip-decimal">(= ${escapeHtml(total.decimal)})</span>
            </div>
            <button type="button" class="btn btn-secondary" data-action="clear-fractions">Clear Selection</button>
          </div>

          <div class="fraction-wall">
            ${FRACTION_ROWS.map(
              (den) => `
              <div class="fraction-row" style="--frac-den: ${den};">
                ${Array.from({ length: den }, (_, idx) => {
                  const key = `${den}:${idx}`;
                  const active = selected.has(key);
                  return `
                    <button
                      type="button"
                      class="fraction-tile ${active ? 'is-active' : ''}"
                      data-frac="${key}"
                    >${den === 1 ? '1 Whole' : `1/${den}`}</button>
                  `;
                }).join('')}
              </div>
            `
            ).join('')}
          </div>
          <p class="studio-caption">Tap fraction bars to compare equivalent fractions and add pieces together.</p>
        </div>
      `;
    } else {
      const highlightedCount = state.chartHighlights.filter(Boolean).length;
      toolHtml = `
        <div class="studio-card">
          <div class="btn-row" style="margin-bottom: 12px;">
            ${[2, 3, 4, 5, 6, 7, 8, 9, 10]
              .map(
                (n) =>
                  `<button type="button" class="pill-btn" data-skip="${n}">×${n}</button>`
              )
              .join('')}
            <button type="button" class="pill-btn" data-skip="primes">Primes</button>
            <button type="button" class="pill-btn" data-skip="clear">Clear</button>
            <span class="manip-chart-meta">${escapeHtml(state.chartSkipLabel)} (${highlightedCount} marked)</span>
          </div>

          <div class="hundred-chart">
            ${Array.from({ length: 100 }, (_, i) => {
              const num = i + 1;
              const marked = Boolean(state.chartHighlights[i]);
              return `
                <button
                  type="button"
                  class="hundred-cell ${marked ? 'is-marked' : ''}"
                  data-chart-idx="${i}"
                >${num}</button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="studio-toolbar">
        <div class="segmented segmented--3" role="group" aria-label="Math Manipulative">
          <button type="button" class="segmented-btn ${state.tool === 'ten-frames' ? 'is-active' : ''}" data-tool="ten-frames">Ten-Frames</button>
          <button type="button" class="segmented-btn ${state.tool === 'fractions' ? 'is-active' : ''}" data-tool="fractions">Fraction Wall</button>
          <button type="button" class="segmented-btn ${state.tool === 'hundred-chart' ? 'is-active' : ''}" data-tool="hundred-chart">Hundred Chart</button>
        </div>

        <div class="studio-toolbar-actions">
          <button type="button" class="btn btn-secondary" data-action="preview-print">Preview Printable Sheet</button>
          <button type="button" class="btn btn-primary" data-action="print-sheet">Print Math Mat</button>
        </div>
      </div>

      ${toolHtml}
    `;
  };

  renderBody();

  container.onclick = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const toolBtn = target.closest('[data-tool]');
    if (toolBtn instanceof HTMLElement) {
      state.tool = toolBtn.dataset.tool;
      renderBody();
      context.onStateChange();
      return;
    }

    const fcountBtn = target.closest('[data-fcount]');
    if (fcountBtn instanceof HTMLElement) {
      state.frameCount = Number(fcountBtn.dataset.fcount) === 1 ? 1 : 2;
      state.challengeTarget = null;
      renderBody();
      context.onStateChange();
      return;
    }

    const brushBtn = target.closest('[data-brush]');
    if (brushBtn instanceof HTMLElement) {
      state.activeBrush = Number(brushBtn.dataset.brush);
      renderBody();
      context.onStateChange();
      return;
    }

    const exampleBtn = target.closest('[data-example]');
    if (exampleBtn instanceof HTMLElement) {
      const [a, b, framesNeeded] = exampleBtn.dataset.example.split(',').map(Number);
      state.frameCount = framesNeeded === 2 ? 2 : 1;
      state.frames = buildExampleFrames(a, b);
      state.challengeTarget = null;
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="ten-challenge"]')) {
      const rng = createRng(Date.now());
      const maxTotal = state.frameCount === 1 ? 10 : 20;
      const minA = state.frameCount === 1 ? 1 : 5;
      const a = randInt(rng, minA, maxTotal - 2);
      const b = randInt(rng, 1, maxTotal - a);
      state.challengeTarget = { a, b };
      state.frames = Array(20).fill(0);
      state.activeBrush = 1;
      renderBody();
      context.onStateChange();
      return;
    }

    const cellBtn = target.closest('[data-frame-cell]');
    if (cellBtn instanceof HTMLElement) {
      const idx = Number(cellBtn.dataset.frameCell);
      if (state.activeBrush === 0 || state.frames[idx] === state.activeBrush) {
        state.frames[idx] = 0;
      } else {
        state.frames[idx] = state.activeBrush;
      }
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="clear-frames"]')) {
      state.frames = Array(20).fill(0);
      state.challengeTarget = null;
      renderBody();
      context.onStateChange();
      return;
    }

    const fracBtn = target.closest('[data-frac]');
    if (fracBtn instanceof HTMLElement) {
      const key = fracBtn.dataset.frac;
      const set = new Set(state.selectedStrips);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      state.selectedStrips = [...set];
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="clear-fractions"]')) {
      state.selectedStrips = [];
      renderBody();
      context.onStateChange();
      return;
    }

    const skipBtn = target.closest('[data-skip]');
    if (skipBtn instanceof HTMLElement) {
      const val = skipBtn.dataset.skip;
      if (val === 'clear') {
        state.chartHighlights = Array(100).fill(0);
        state.chartSkipLabel = 'Custom';
      } else if (val === 'primes') {
        state.chartHighlights = Array.from({ length: 100 }, (_, i) => (isPrime(i + 1) ? 1 : 0));
        state.chartSkipLabel = 'Prime Numbers';
      } else {
        const step = Number(val) || 2;
        state.chartHighlights = Array.from({ length: 100 }, (_, i) => ((i + 1) % step === 0 ? 1 : 0));
        state.chartSkipLabel = `Multiples of ${step}`;
      }
      renderBody();
      context.onStateChange();
      return;
    }

    const chartCell = target.closest('[data-chart-idx]');
    if (chartCell instanceof HTMLElement) {
      const idx = Number(chartCell.dataset.chartIdx);
      state.chartHighlights[idx] = state.chartHighlights[idx] ? 0 : 1;
      state.chartSkipLabel = 'Custom Selection';
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="preview-print"]')) {
      context.onTogglePrintPreview();
      return;
    }
    if (target.closest('[data-action="print-sheet"]')) {
      context.onPrint();
    }
  };
}

/**
 * Render printable US Letter companion sheet for the active Math Manipulative.
 */
export function renderPrintSheets(state) {
  if (state.tool === 'fractions') {
    return `
      <section class="sheet-page">
        ${renderSheetHeader({
          title: 'Fraction Strips Wall',
          subtitle: 'Cut along rows or color equivalent fractions',
          showNameDate: true
        })}
        <div class="fraction-wall fraction-wall--print">
          ${FRACTION_ROWS.map(
            (den) => `
            <div class="fraction-row" style="--frac-den: ${den};">
              ${Array.from({ length: den }, () => `<div class="fraction-tile-print">${den === 1 ? '1 Whole' : `1/${den}`}</div>`).join('')}
            </div>
          `
          ).join('')}
        </div>
      </section>
    `;
  }

  if (state.tool === 'hundred-chart') {
    const anyMarked = state.chartHighlights.some(Boolean);
    return `
      <section class="sheet-page">
        ${renderSheetHeader({
          title: '1–100 Hundred Chart',
          subtitle: anyMarked ? `Highlighted: ${state.chartSkipLabel}` : 'Number patterns & skip counting',
          showNameDate: true
        })}
        <table class="hundred-print-table">
          <tbody>
            ${Array.from({ length: 10 }, (_, r) => {
              const cells = Array.from({ length: 10 }, (_, c) => {
                const idx = r * 10 + c;
                const marked = Boolean(state.chartHighlights[idx]);
                return `<td class="${marked ? 'is-marked' : ''}">${idx + 1}</td>`;
              }).join('');
              return `<tr>${cells}</tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>
    `;
  }

  // Blank practice ten-frames (6 frames per US Letter sheet)
  return `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: 'Blank Ten-Frames Mat',
        subtitle: 'Draw counters or place tokens to build sums to 10 and 20',
        showNameDate: true
      })}
      <div class="ten-print-grid">
        ${Array.from({ length: 6 }, (_, idx) => {
          const cells = Array.from({ length: 10 }, () => '<div class="ten-print-cell"></div>').join('');
          return `
            <div class="ten-print-block">
              <div class="ten-print-label">Frame ${idx + 1} &nbsp; ______ + ______ = ______</div>
              <div class="ten-print-frame">${cells}</div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}
