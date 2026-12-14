import { createRng, randInt, randomSeedString } from '../utils/prng.js';
import { clampInt, escapeHtml, renderSheetHeader } from '../utils/dom.js';
import { speakText } from '../utils/speech.js';

const NUMBER_WORDS = [
  '', 'one', 'two', 'three', 'four', 'five', 'six',
  'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'
];

/**
 * Format 12-hour digital string like "3:05".
 * @param {number} hours 1..12
 * @param {number} minutes 0..59
 * @returns {string}
 */
export function formatTimeDigital(hours, minutes) {
  const h = ((hours - 1 + 12) % 12) + 1;
  const m = ((minutes % 60) + 60) % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

/**
 * Format kid-friendly English time description ("Quarter past three", "Half past seven").
 * @param {number} hours
 * @param {number} minutes
 * @returns {string}
 */
export function formatTimeWords(hours, minutes) {
  const h = ((hours - 1 + 12) % 12) + 1;
  const nextH = (h % 12) + 1;
  const m = ((minutes % 60) + 60) % 60;

  if (m === 0) return `${capitalize(NUMBER_WORDS[h])} o'clock`;
  if (m === 15) return `Quarter past ${NUMBER_WORDS[h]}`;
  if (m === 30) return `Half past ${NUMBER_WORDS[h]}`;
  if (m === 45) return `Quarter to ${NUMBER_WORDS[nextH]}`;
  if (m < 30) return `${m} minutes past ${NUMBER_WORDS[h]}`;
  return `${60 - m} minutes to ${NUMBER_WORDS[nextH]}`;
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

/**
 * Generate deterministic Telling Time drill problems.
 * @param {object} options
 * @param {number} [options.count=12]
 * @param {number} [options.stepMinutes=15]
 * @param {string | number} [options.seed='120300']
 */
export function generateClockProblems({ count = 12, stepMinutes = 15, seed = '120300' } = {}) {
  const rng = createRng(seed);
  const step = Math.max(1, Math.min(60, stepMinutes));
  const slotsPerHour = Math.floor(60 / step);
  const problems = [];

  for (let i = 0; i < count; i += 1) {
    const hours = randInt(rng, 1, 12);
    const slot = randInt(rng, 0, Math.max(0, slotsPerHour - 1));
    const minutes = (slot * step) % 60;
    problems.push({
      index: i + 1,
      hours,
      minutes,
      digital: formatTimeDigital(hours, minutes),
      words: formatTimeWords(hours, minutes)
    });
  }

  return problems;
}

/**
 * Render a crisp vector SVG analog clock face.
 * @param {object} options
 * @param {number} options.hours
 * @param {number} options.minutes
 * @param {boolean} [options.showHands=true]
 * @param {number} [options.size=220]
 * @param {boolean} [options.interactive=false]
 */
export function renderClockSvg({
  hours,
  minutes,
  showHands = true,
  size = 220,
  interactive = false
}) {
  const cx = 100;
  const cy = 100;
  const r = 88;

  const ticks = [];
  for (let i = 0; i < 60; i += 1) {
    const angle = (i * 6 * Math.PI) / 180;
    const isHour = i % 5 === 0;
    const rInner = isHour ? r - 11 : r - 5;
    const x1 = cx + rInner * Math.sin(angle);
    const y1 = cy - rInner * Math.cos(angle);
    const x2 = cx + r * Math.sin(angle);
    const y2 = cy - r * Math.cos(angle);
    ticks.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#000" stroke-width="${isHour ? 2.2 : 0.9}" />`
    );
  }

  const numerals = [];
  for (let h = 1; h <= 12; h += 1) {
    const angle = (h * 30 * Math.PI) / 180;
    const nr = r - 23;
    const nx = cx + nr * Math.sin(angle);
    const ny = cy - nr * Math.cos(angle) + 5;
    numerals.push(
      `<text x="${nx.toFixed(1)}" y="${ny.toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#000">${h}</text>`
    );
  }

  let handsHtml = '';
  if (showHands) {
    const minAngle = ((minutes * 6) * Math.PI) / 180;
    const hourAngle = (((hours % 12) * 30 + minutes * 0.5) * Math.PI) / 180;
    const hx = cx + 46 * Math.sin(hourAngle);
    const hy = cy - 46 * Math.cos(hourAngle);
    const mx = cx + 70 * Math.sin(minAngle);
    const my = cy - 70 * Math.cos(minAngle);

    handsHtml = `
      <line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#1d4d5c" stroke-width="5.5" stroke-linecap="round" class="clock-hour-hand" />
      <line x1="${cx}" y1="${cy}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#000" stroke-width="3.2" stroke-linecap="round" class="clock-min-hand" />
      <circle cx="${cx}" cy="${cy}" r="5" fill="#000" />
    `;
  } else {
    handsHtml = `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#000" />`;
  }

  return `
    <svg
      class="clock-svg ${interactive ? 'clock-svg--interactive' : ''}"
      width="${size}"
      height="${size}"
      viewBox="0 0 200 200"
      role="img"
      aria-label="Analog clock showing ${formatTimeDigital(hours, minutes)}"
    >
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="#000" stroke-width="3" />
      ${ticks.join('')}
      ${numerals.join('')}
      ${handsHtml}
    </svg>
  `;
}

export function createDefaultState() {
  return {
    mode: 'explore',
    hours: 3,
    minutes: 15,
    stepMinutes: 15,
    quizKind: 'set',
    quizTarget: { hours: 7, minutes: 30 },
    quizChoices: [],
    streak: 0,
    feedback: '',
    printMode: 'write-time',
    printStep: 15,
    includeAnswerKey: true,
    seed: '120300'
  };
}

let clockQuizCounter = 0;

function buildQuizRound(state) {
  clockQuizCounter += 1;
  const rng = createRng(`${Date.now()}-${clockQuizCounter}-${state.streak}`);
  const step = state.stepMinutes || 15;
  const slots = Math.floor(60 / step);
  const prevDigital =
    state.quizChoices.length > 0 && state.quizTarget
      ? formatTimeDigital(state.quizTarget.hours, state.quizTarget.minutes)
      : null;

  let target = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const hours = randInt(rng, 1, 12);
    const minutes = randInt(rng, 0, Math.max(0, slots - 1)) * step;
    if (formatTimeDigital(hours, minutes) !== prevDigital) {
      target = { hours, minutes };
      break;
    }
  }
  if (!target) {
    const fallbackHour = ((state.quizTarget?.hours || 1) % 12) + 1;
    target = { hours: fallbackHour, minutes: 0 };
  }
  state.quizTarget = target;
  state.feedback = '';

  const seen = new Set([formatTimeDigital(target.hours, target.minutes)]);
  const choices = [formatTimeDigital(target.hours, target.minutes)];
  while (choices.length < 4) {
    const h = randInt(rng, 1, 12);
    const m = randInt(rng, 0, Math.max(0, slots - 1)) * step;
    const label = formatTimeDigital(h, m);
    if (!seen.has(label)) {
      seen.add(label);
      choices.push(label);
    }
  }
  // Deterministic shuffle with rng
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  state.quizChoices = choices;
}

function adjustMinutes(state, delta) {
  const total = ((state.hours % 12) * 60 + state.minutes + delta + 720) % 720;
  const h = Math.floor(total / 60);
  state.hours = h === 0 ? 12 : h;
  state.minutes = total % 60;
}

/**
 * Render interactive Clock & Time Studio.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {{ onStateChange: () => void, onPrint: () => void, onTogglePrintPreview: () => void }} context
 */
export function renderInteractive(container, state, context) {
  if (state.quizChoices.length === 0) {
    buildQuizRound(state);
  }

  const displayTime =
    state.mode === 'quiz' && state.quizKind === 'read'
      ? state.quizTarget
      : { hours: state.hours, minutes: state.minutes };

  const renderBody = () => {
    const activeTime =
      state.mode === 'quiz' && state.quizKind === 'read'
        ? state.quizTarget
        : { hours: state.hours, minutes: state.minutes };

    const canDrag = state.mode === 'explore' || state.quizKind === 'set';

    container.innerHTML = `
      <div class="studio-toolbar">
        <div class="segmented" role="group" aria-label="Clock Mode">
          <button type="button" class="segmented-btn ${state.mode === 'explore' ? 'is-active' : ''}" data-mode="explore">Explore Clock</button>
          <button type="button" class="segmented-btn ${state.mode === 'quiz' ? 'is-active' : ''}" data-mode="quiz">Time Quiz</button>
        </div>

        <div class="studio-toolbar-actions">
          <button type="button" class="btn btn-secondary" data-action="preview-print">Preview Printable Sheet</button>
          <button type="button" class="btn btn-primary" data-action="print-sheet">Print Clock Drill</button>
        </div>
      </div>

      <div class="studio-grid">
        <div class="studio-card studio-card--center">
          <div class="clock-stage" data-clock-stage>
            ${renderClockSvg({
              hours: activeTime.hours,
              minutes: activeTime.minutes,
              showHands: true,
              size: 270,
              interactive: canDrag
            })}
          </div>
          ${
            canDrag
              ? '<p class="studio-caption">Drag anywhere around the clock face to move the minute hand.</p>'
              : ''
          }
          ${
            state.mode === 'explore'
              ? `
                <div class="clock-readout-box">
                  <div class="clock-digital">${formatTimeDigital(state.hours, state.minutes)}</div>
                  <div class="clock-words">${escapeHtml(formatTimeWords(state.hours, state.minutes))}</div>
                </div>
                <div class="btn-row">
                  <button type="button" class="btn btn-secondary" data-step="-15">-15 min</button>
                  <button type="button" class="btn btn-secondary" data-step="-5">-5 min</button>
                  <button type="button" class="btn btn-secondary" data-step="5">+5 min</button>
                  <button type="button" class="btn btn-secondary" data-step="15">+15 min</button>
                  <button type="button" class="btn btn-secondary" data-action="random-time">Random</button>
                  <button type="button" class="btn btn-primary" data-action="speak-time">Read Aloud</button>
                </div>
              `
              : `
                <div class="quiz-panel">
                  <div class="quiz-stats">
                    <span>Streak: <strong>${state.streak}</strong></span>
                  </div>
                  ${
                    state.quizKind === 'set'
                      ? `
                        <p class="quiz-prompt">Set the clock to <strong>${formatTimeDigital(state.quizTarget.hours, state.quizTarget.minutes)}</strong> (${escapeHtml(formatTimeWords(state.quizTarget.hours, state.quizTarget.minutes))})</p>
                        <div class="clock-current-hint">Your clock: <strong>${formatTimeDigital(state.hours, state.minutes)}</strong></div>
                        <div class="btn-row">
                          <button type="button" class="btn btn-primary" data-action="check-set">Check Clock</button>
                          <button type="button" class="btn btn-secondary" data-action="next-quiz">Skip / Next</button>
                        </div>
                      `
                      : `
                        <p class="quiz-prompt">What time does this clock show?</p>
                        <div class="quiz-choices">
                          ${state.quizChoices
                            .map(
                              (choice) => `
                              <button type="button" class="btn btn-secondary quiz-choice-btn" data-choice="${escapeHtml(choice)}">${escapeHtml(choice)}</button>
                            `
                            )
                            .join('')}
                        </div>
                      `
                  }
                  ${state.feedback ? `<div class="quiz-feedback ${state.feedback.startsWith('Nice') ? 'is-good' : 'is-try'}">${escapeHtml(state.feedback)}</div>` : ''}
                </div>
              `
          }
        </div>

        <div class="studio-card">
          <h3 class="card-heading">${state.mode === 'quiz' ? 'Quiz Settings' : 'Printable Worksheet Options'}</h3>

          ${
            state.mode === 'quiz'
              ? `
                <div class="control-group">
                  <span class="control-label">Quiz Type</span>
                  <div class="segmented" role="group" aria-label="Quiz Type">
                    <button type="button" class="segmented-btn ${state.quizKind === 'set' ? 'is-active' : ''}" data-qkind="set">Set the Clock</button>
                    <button type="button" class="segmented-btn ${state.quizKind === 'read' ? 'is-active' : ''}" data-qkind="read">Read the Clock</button>
                  </div>
                </div>
                <div class="control-group">
                  <label class="control-label" for="clk-step">Quiz Precision</label>
                  <select id="clk-step" class="control-select" data-field="stepMinutes">
                    <option value="60" ${state.stepMinutes === 60 ? 'selected' : ''}>On the Hour (:00)</option>
                    <option value="30" ${state.stepMinutes === 30 ? 'selected' : ''}>Half-Hours (:00, :30)</option>
                    <option value="15" ${state.stepMinutes === 15 ? 'selected' : ''}>Quarter-Hours (:00, :15, :30, :45)</option>
                    <option value="5" ${state.stepMinutes === 5 ? 'selected' : ''}>5-Minute Intervals</option>
                    <option value="1" ${state.stepMinutes === 1 ? 'selected' : ''}>1-Minute Precision</option>
                  </select>
                </div>
              `
              : ''
          }

          <div class="control-group">
            <label class="control-label" for="clk-pmode">Printable Drill Type</label>
            <select id="clk-pmode" class="control-select" data-field="printMode">
              <option value="write-time" ${state.printMode === 'write-time' ? 'selected' : ''}>Read Clock → Write Digital Time</option>
              <option value="draw-hands" ${state.printMode === 'draw-hands' ? 'selected' : ''}>Read Digital Time → Draw Hands</option>
            </select>
          </div>

          <div class="control-group">
            <label class="control-label" for="clk-pstep">Printable Precision</label>
            <select id="clk-pstep" class="control-select" data-field="printStep">
              <option value="60" ${state.printStep === 60 ? 'selected' : ''}>Hours Only</option>
              <option value="30" ${state.printStep === 30 ? 'selected' : ''}>Half-Hours</option>
              <option value="15" ${state.printStep === 15 ? 'selected' : ''}>Quarter-Hours</option>
              <option value="5" ${state.printStep === 5 ? 'selected' : ''}>5-Minute Intervals</option>
              <option value="1" ${state.printStep === 1 ? 'selected' : ''}>1-Minute Precision</option>
            </select>
          </div>

          <div class="control-group control-checks">
            <label class="control-check">
              <input type="checkbox" data-field="includeAnswerKey" ${state.includeAnswerKey ? 'checked' : ''} />
              <span>Include Page 2 Answer Key on print</span>
            </label>
          </div>

          <button type="button" class="btn btn-secondary" data-action="new-print-seed">
            Shuffle Printable Clocks (#${escapeHtml(state.seed)})
          </button>
        </div>
      </div>
    `;

    // Wire SVG pointer dragging
    if (canDrag) {
      const stage = container.querySelector('[data-clock-stage]');
      const svg = stage?.querySelector('svg');
      if (svg) {
        let dragging = false;
        let prevMinute = state.minutes;

        const updateFromPointer = (ev) => {
          const rect = svg.getBoundingClientRect();
          const dx = ev.clientX - (rect.left + rect.width / 2);
          const dy = ev.clientY - (rect.top + rect.height / 2);
          let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
          if (deg < 0) deg += 360;
          const snap = state.mode === 'quiz' ? Math.min(state.stepMinutes, 5) : 1;
          let nextMin = Math.round(deg / 6 / snap) * snap;
          if (nextMin >= 60) nextMin = 0;

          if (prevMinute > 45 && nextMin < 15) {
            state.hours = (state.hours % 12) + 1;
          } else if (prevMinute < 15 && nextMin > 45) {
            state.hours = state.hours === 1 ? 12 : state.hours - 1;
          }
          prevMinute = nextMin;
          state.minutes = nextMin;

          // Update hands & live readout immediately without rebuilding DOM mid-drag
          const minHand = svg.querySelector('.clock-min-hand');
          const hourHand = svg.querySelector('.clock-hour-hand');
          if (minHand && hourHand) {
            const minAngle = (nextMin * 6 * Math.PI) / 180;
            const hourAngle = (((state.hours % 12) * 30 + nextMin * 0.5) * Math.PI) / 180;
            hourHand.setAttribute('x2', (100 + 46 * Math.sin(hourAngle)).toFixed(1));
            hourHand.setAttribute('y2', (100 - 46 * Math.cos(hourAngle)).toFixed(1));
            minHand.setAttribute('x2', (100 + 70 * Math.sin(minAngle)).toFixed(1));
            minHand.setAttribute('y2', (100 - 70 * Math.cos(minAngle)).toFixed(1));
          }
          const digitalEl = container.querySelector('.clock-digital');
          const wordsEl = container.querySelector('.clock-words');
          const hintEl = container.querySelector('.clock-current-hint strong');
          const digitalStr = formatTimeDigital(state.hours, state.minutes);
          if (digitalEl) digitalEl.textContent = digitalStr;
          if (wordsEl) wordsEl.textContent = formatTimeWords(state.hours, state.minutes);
          if (hintEl) hintEl.textContent = digitalStr;
        };

        svg.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          dragging = true;
          svg.setPointerCapture?.(ev.pointerId);
          updateFromPointer(ev);
        });
        svg.addEventListener('pointermove', (ev) => {
          if (dragging) updateFromPointer(ev);
        });
        const endDrag = () => {
          if (dragging) {
            dragging = false;
            context.onStateChange();
          }
        };
        svg.addEventListener('pointerup', endDrag);
        svg.addEventListener('pointercancel', endDrag);
      }
    }
  };

  renderBody();

  container.onclick = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const modeBtn = target.closest('[data-mode]');
    if (modeBtn instanceof HTMLElement) {
      state.mode = modeBtn.dataset.mode === 'quiz' ? 'quiz' : 'explore';
      if (state.mode === 'quiz') buildQuizRound(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const qkindBtn = target.closest('[data-qkind]');
    if (qkindBtn instanceof HTMLElement) {
      state.quizKind = qkindBtn.dataset.qkind === 'read' ? 'read' : 'set';
      buildQuizRound(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const stepBtn = target.closest('[data-step]');
    if (stepBtn instanceof HTMLElement) {
      adjustMinutes(state, Number(stepBtn.dataset.step) || 0);
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="random-time"]')) {
      const rng = createRng(Date.now());
      state.hours = randInt(rng, 1, 12);
      state.minutes = randInt(rng, 0, 11) * 5;
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="speak-time"]')) {
      speakText(formatTimeWords(state.hours, state.minutes));
      return;
    }

    if (target.closest('[data-action="check-set"]')) {
      const mine = formatTimeDigital(state.hours, state.minutes);
      const goal = formatTimeDigital(state.quizTarget.hours, state.quizTarget.minutes);
      if (mine === goal) {
        state.streak += 1;
        state.feedback = `Nice job! ${goal} is right.`;
        setTimeout(() => {
          buildQuizRound(state);
          renderBody();
          context.onStateChange();
        }, 900);
      } else {
        state.streak = 0;
        state.feedback = `Almost! Your clock shows ${mine}. Try aiming for ${goal}.`;
      }
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="next-quiz"]')) {
      buildQuizRound(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const choiceBtn = target.closest('[data-choice]');
    if (choiceBtn instanceof HTMLElement) {
      const picked = choiceBtn.dataset.choice;
      const goal = formatTimeDigital(state.quizTarget.hours, state.quizTarget.minutes);
      if (picked === goal) {
        state.streak += 1;
        state.feedback = `Nice job! The clock shows ${goal}.`;
        setTimeout(() => {
          buildQuizRound(state);
          renderBody();
          context.onStateChange();
        }, 850);
      } else {
        state.streak = 0;
        state.feedback = `Not quite ${picked} — check the short hour hand and long minute hand!`;
      }
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="new-print-seed"]')) {
      state.seed = randomSeedString();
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

  container.onchange = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const field = target.dataset.field;
    if (!field) return;

    if (field === 'stepMinutes') {
      state.stepMinutes = clampInt(target.value, 1, 60, 15);
      buildQuizRound(state);
      renderBody();
    } else if (field === 'printMode') {
      state.printMode = target.value;
    } else if (field === 'printStep') {
      state.printStep = clampInt(target.value, 1, 60, 15);
    } else if (field === 'includeAnswerKey') {
      state.includeAnswerKey = target.checked;
    }
    context.onStateChange();
  };
}

/**
 * Render printable US Letter Telling Time drill sheets.
 * @param {ReturnType<typeof createDefaultState>} state
 */
export function renderPrintSheets(state) {
  const problems = generateClockProblems({
    count: 12,
    stepMinutes: state.printStep || 15,
    seed: state.seed
  });
  const isDrawHands = state.printMode === 'draw-hands';
  const subtitle = isDrawHands
    ? 'Draw the hour and minute hands to match each digital time'
    : 'Write the digital time shown on each clock';

  const renderGrid = (isKey) => `
    <div class="clock-print-grid">
      ${problems
        .map(
          (prob) => `
          <div class="clock-print-cell">
            <span class="clock-print-num">${prob.index}.</span>
            ${renderClockSvg({
              hours: prob.hours,
              minutes: prob.minutes,
              showHands: isKey || !isDrawHands,
              size: 132
            })}
            ${
              isDrawHands
                ? `<div class="clock-print-target">${prob.digital}</div>`
                : isKey
                  ? `<div class="clock-print-answer">${prob.digital}</div>`
                  : '<div class="clock-print-blank">____ : ____</div>'
            }
          </div>
        `
        )
        .join('')}
    </div>
  `;

  const page1 = `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: 'Telling Time Practice',
        subtitle,
        showNameDate: true,
        showScore: true,
        scoreTotal: problems.length
      })}
      ${renderGrid(false)}
    </section>
  `;

  if (!state.includeAnswerKey) return page1;

  const page2 = `
    <section class="sheet-page sheet-answer-key">
      ${renderSheetHeader({
        title: 'Telling Time Practice',
        subtitle: `Seed #${state.seed}`,
        showNameDate: false,
        badge: 'ANSWER KEY'
      })}
      ${renderGrid(true)}
    </section>
  `;

  return `${page1}${page2}`;
}
