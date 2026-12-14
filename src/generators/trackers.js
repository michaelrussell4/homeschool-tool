import { clampInt, escapeHtml, renderSheetHeader } from '../utils/dom.js';

const DEFAULT_TASKS = [
  'Morning Reading (20 min)',
  'Math Lesson & Practice',
  'Copywork / Handwriting',
  'Spelling & Phonics',
  'Science or Nature Study',
  'History / Read-Aloud',
  'Outdoor Play / PE'
].join('\n');

const STAR_SVG = `
  <svg class="tracker-star" viewBox="0 0 24 24" aria-hidden="true">
    <polygon
      points="12,2.5 14.9,8.6 21.6,9.5 16.7,14.2 17.9,20.8 12,17.6 6.1,20.8 7.3,14.2 2.4,9.5 9.1,8.6"
      fill="none"
      stroke="#000"
      stroke-width="1.6"
      stroke-linejoin="round"
    />
  </svg>
`;

/**
 * Create default state for Reading & Study Trackers.
 */
export function createDefaultState() {
  return {
    subMode: 'reading-log',
    readingLog: {
      title: 'Weekly Reading Log',
      studentName: '',
      weekOf: '',
      goal: '20 minutes / day',
      rowFormat: 'week7',
      showRatingStars: true,
      showParentInitials: true,
      showReflection: true
    },
    checklist: {
      title: 'Daily Study Checklist',
      studentName: '',
      subtitle: 'Steady progress every day',
      layout: 'weekly-grid',
      tasksText: DEFAULT_TASKS,
      extraBlankRows: 2,
      showNotesBox: true
    }
  };
}

function renderReadingControls(rl) {
  return `
    <div class="control-group">
      <label class="control-label" for="rl-title">Header Title</label>
      <input
        id="rl-title"
        class="control-input"
        type="text"
        data-rl-field="title"
        value="${escapeHtml(rl.title)}"
        maxlength="60"
      />
    </div>

    <div class="control-row">
      <div class="control-group">
        <label class="control-label" for="rl-student">Student Name (optional)</label>
        <input
          id="rl-student"
          class="control-input"
          type="text"
          data-rl-field="studentName"
          value="${escapeHtml(rl.studentName)}"
          placeholder="Blank write-in line"
          maxlength="40"
        />
      </div>
      <div class="control-group">
        <label class="control-label" for="rl-week">Week Of (optional)</label>
        <input
          id="rl-week"
          class="control-input"
          type="text"
          data-rl-field="weekOf"
          value="${escapeHtml(rl.weekOf)}"
          placeholder="Blank write-in line"
          maxlength="30"
        />
      </div>
    </div>

    <div class="control-group">
      <label class="control-label" for="rl-goal">Reading Goal</label>
      <input
        id="rl-goal"
        class="control-input"
        type="text"
        data-rl-field="goal"
        value="${escapeHtml(rl.goal)}"
        maxlength="60"
      />
    </div>

    <div class="control-group">
      <label class="control-label" for="rl-rows">Row Format</label>
      <select id="rl-rows" class="control-select" data-rl-field="rowFormat">
        <option value="week7" ${rl.rowFormat === 'week7' ? 'selected' : ''}>Monday – Sunday (7 days)</option>
        <option value="school5" ${rl.rowFormat === 'school5' ? 'selected' : ''}>Monday – Friday (5 school days)</option>
        <option value="open12" ${rl.rowFormat === 'open12' ? 'selected' : ''}>12 Open Book Entries</option>
      </select>
    </div>

    <div class="control-group control-checks">
      <label class="control-check">
        <input type="checkbox" data-rl-field="showRatingStars" ${rl.showRatingStars ? 'checked' : ''} />
        <span>Include 5-star book rating column</span>
      </label>
      <label class="control-check">
        <input type="checkbox" data-rl-field="showParentInitials" ${rl.showParentInitials ? 'checked' : ''} />
        <span>Include Parent Initials column</span>
      </label>
      <label class="control-check">
        <input type="checkbox" data-rl-field="showReflection" ${rl.showReflection ? 'checked' : ''} />
        <span>Include Weekly Reflection box</span>
      </label>
    </div>
  `;
}

function renderChecklistControls(cl) {
  return `
    <div class="control-group">
      <label class="control-label" for="cl-title">Header Title</label>
      <input
        id="cl-title"
        class="control-input"
        type="text"
        data-cl-field="title"
        value="${escapeHtml(cl.title)}"
        maxlength="60"
      />
    </div>

    <div class="control-row">
      <div class="control-group">
        <label class="control-label" for="cl-student">Student Name (optional)</label>
        <input
          id="cl-student"
          class="control-input"
          type="text"
          data-cl-field="studentName"
          value="${escapeHtml(cl.studentName)}"
          placeholder="Blank write-in line"
          maxlength="40"
        />
      </div>
      <div class="control-group">
        <label class="control-label" for="cl-extra">Extra Blank Rows</label>
        <input
          id="cl-extra"
          class="control-input"
          type="number"
          min="0"
          max="6"
          data-cl-field="extraBlankRows"
          value="${escapeHtml(cl.extraBlankRows)}"
        />
      </div>
    </div>

    <div class="control-group">
      <label class="control-label" for="cl-sub">Subtitle / Weekly Focus</label>
      <input
        id="cl-sub"
        class="control-input"
        type="text"
        data-cl-field="subtitle"
        value="${escapeHtml(cl.subtitle)}"
        maxlength="70"
      />
    </div>

    <div class="control-group">
      <span class="control-label">Checklist Format</span>
      <div class="segmented" role="group" aria-label="Checklist Format">
        <button
          type="button"
          class="segmented-btn ${cl.layout === 'weekly-grid' ? 'is-active' : ''}"
          data-cl-layout="weekly-grid"
        >5-Day Week Grid</button>
        <button
          type="button"
          class="segmented-btn ${cl.layout === 'daily' ? 'is-active' : ''}"
          data-cl-layout="daily"
        >Single-Day List</button>
      </div>
    </div>

    <div class="control-group">
      <label class="control-label" for="cl-tasks">Subjects / Daily Tasks (one per line)</label>
      <textarea
        id="cl-tasks"
        class="control-textarea"
        rows="7"
        data-cl-field="tasksText"
        placeholder="Enter subjects or daily checklist items..."
      >${escapeHtml(cl.tasksText)}</textarea>
    </div>

    <div class="control-group control-checks">
      <label class="control-check">
        <input type="checkbox" data-cl-field="showNotesBox" ${cl.showNotesBox ? 'checked' : ''} />
        <span>Include Notes & Goals box at bottom</span>
      </label>
    </div>
  `;
}

function renderSubControls(state) {
  return state.subMode === 'daily-checklist'
    ? renderChecklistControls(state.checklist)
    : renderReadingControls(state.readingLog);
}

function bindSubControls(subContainer, state, onChange) {
  subContainer.addEventListener('input', (event) => {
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

    if (target.dataset.rlField) {
      const key = target.dataset.rlField;
      state.readingLog[key] = target.value;
      onChange();
    } else if (target.dataset.clField) {
      const key = target.dataset.clField;
      state.checklist[key] =
        key === 'extraBlankRows'
          ? clampInt(target.value, 0, 6, 2)
          : target.value;
      onChange();
    }
  });

  subContainer.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;

    if (target.dataset.rlField) {
      const key = target.dataset.rlField;
      state.readingLog[key] =
        target instanceof HTMLInputElement && target.type === 'checkbox'
          ? target.checked
          : target.value;
      onChange();
    } else if (target.dataset.clField && target instanceof HTMLInputElement && target.type === 'checkbox') {
      state.checklist[target.dataset.clField] = target.checked;
      onChange();
    }
  });

  subContainer.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const layoutBtn = target.closest('[data-cl-layout]');
    if (layoutBtn instanceof HTMLElement) {
      state.checklist.layout = layoutBtn.dataset.clLayout;
      subContainer.querySelectorAll('[data-cl-layout]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === layoutBtn);
      });
      onChange();
    }
  });
}

/**
 * Render sidebar controls HTML for Trackers.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderControls(state) {
  return `
    <div class="control-group">
      <span class="control-label">Tracker Template</span>
      <div class="segmented" role="group" aria-label="Tracker Template">
        <button
          type="button"
          class="segmented-btn ${state.subMode === 'reading-log' ? 'is-active' : ''}"
          data-submode="reading-log"
        >Weekly Reading Log</button>
        <button
          type="button"
          class="segmented-btn ${state.subMode === 'daily-checklist' ? 'is-active' : ''}"
          data-submode="daily-checklist"
        >Daily Checklist</button>
      </div>
    </div>
    <div data-subcontrols>
      ${renderSubControls(state)}
    </div>
  `;
}

/**
 * Bind DOM listeners for Trackers controls.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {() => void} onChange
 */
export function bindControls(container, state, onChange) {
  let subContainer = container.querySelector('[data-subcontrols]');
  if (subContainer instanceof HTMLElement) {
    bindSubControls(subContainer, state, onChange);
  }

  container.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const btn = target.closest('[data-submode]');
    if (!(btn instanceof HTMLElement)) return;

    const nextMode =
      btn.dataset.submode === 'daily-checklist' ? 'daily-checklist' : 'reading-log';
    if (nextMode === state.subMode) return;

    state.subMode = nextMode;
    container.querySelectorAll('[data-submode]').forEach((el) => {
      el.classList.toggle('is-active', el === btn);
    });

    if (subContainer instanceof HTMLElement) {
      const fresh = document.createElement('div');
      fresh.dataset.subcontrols = '';
      fresh.innerHTML = renderSubControls(state);
      subContainer.replaceWith(fresh);
      subContainer = fresh;
      bindSubControls(subContainer, state, onChange);
    }

    onChange();
  });
}

function renderReadingLogSheet(rl) {
  const days7 = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday'
  ];
  const rowLabels =
    rl.rowFormat === 'school5'
      ? days7.slice(0, 5)
      : rl.rowFormat === 'open12'
        ? Array.from({ length: 12 }, (_, i) => String(i + 1))
        : days7;

  const isNumbered = rl.rowFormat === 'open12';
  const dayColHeader = isNumbered ? '#' : 'Day';
  const starsHtml = `<div class="tracker-stars">${STAR_SVG.repeat(5)}</div>`;

  const rowsHtml = rowLabels
    .map(
      (label) => `
      <tr class="tracker-row ${isNumbered ? 'tracker-row--compact' : ''}">
        <td class="tracker-day-cell">${escapeHtml(label)}</td>
        <td></td>
        <td></td>
        <td class="tracker-center-cell"></td>
        ${rl.showRatingStars ? `<td class="tracker-stars-cell">${starsHtml}</td>` : ''}
        ${rl.showParentInitials ? '<td class="tracker-center-cell"></td>' : ''}
      </tr>
    `
    )
    .join('');

  const reflectionHtml = rl.showReflection
    ? `
      <div class="tracker-notes-box">
        <div class="tracker-notes-heading">Weekly Reading Reflection &amp; Favorite Passage</div>
        <div class="tracker-ruled-line"></div>
        <div class="tracker-ruled-line"></div>
        <div class="tracker-ruled-line"></div>
      </div>
    `
    : '';

  const goalStrip = rl.goal
    ? `<div class="tracker-goal-bar"><strong>Goal:</strong> ${escapeHtml(rl.goal)}</div>`
    : '';

  return `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: rl.title || 'Weekly Reading Log',
        subtitle: rl.weekOf ? `Week of ${rl.weekOf}` : 'Reading Tracker',
        showNameDate: true,
        studentName: rl.studentName,
        dateText: rl.weekOf
      })}
      ${goalStrip}
      <table class="tracker-table">
        <thead>
          <tr>
            <th class="${isNumbered ? 'col-num' : 'col-day'}">${dayColHeader}</th>
            <th class="col-book">Book Title</th>
            <th class="col-author">Author</th>
            <th class="col-mins">Minutes / Pages</th>
            ${rl.showRatingStars ? '<th class="col-stars">Rating</th>' : ''}
            ${rl.showParentInitials ? '<th class="col-init">Initials</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" class="tracker-total-label">Weekly Total</td>
            <td class="tracker-total-cell"></td>
            ${rl.showRatingStars ? '<td></td>' : ''}
            ${rl.showParentInitials ? '<td></td>' : ''}
          </tr>
        </tfoot>
      </table>
      ${reflectionHtml}
    </section>
  `;
}

function renderChecklistSheet(cl) {
  const tasks = String(cl.tasksText ?? '')
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean);

  const extra = clampInt(cl.extraBlankRows, 0, 6, 2);
  const allRows = [...tasks, ...Array.from({ length: extra }, () => '')];

  const isWeekly = cl.layout === 'weekly-grid';
  const boxCell = '<td class="cl-box-cell"><span class="cl-checkbox" aria-hidden="true"></span></td>';

  const tableHtml = isWeekly
    ? `
      <table class="tracker-table cl-table">
        <thead>
          <tr>
            <th class="cl-col-task">Subject / Activity</th>
            <th class="cl-col-day">Mon</th>
            <th class="cl-col-day">Tue</th>
            <th class="cl-col-day">Wed</th>
            <th class="cl-col-day">Thu</th>
            <th class="cl-col-day">Fri</th>
          </tr>
        </thead>
        <tbody>
          ${allRows
            .map(
              (task) => `
              <tr class="cl-row">
                <td class="cl-task-cell">${task ? escapeHtml(task) : '&nbsp;'}</td>
                ${boxCell.repeat(5)}
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `
    : `
      <table class="tracker-table cl-table">
        <thead>
          <tr>
            <th class="cl-col-check">Done</th>
            <th class="cl-col-task">Subject / Daily Task</th>
            <th class="cl-col-notes">Assignment / Notes</th>
            <th class="cl-col-time">Time</th>
          </tr>
        </thead>
        <tbody>
          ${allRows
            .map(
              (task) => `
              <tr class="cl-row">
                ${boxCell}
                <td class="cl-task-cell">${task ? escapeHtml(task) : '&nbsp;'}</td>
                <td></td>
                <td></td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;

  const notesHtml = cl.showNotesBox
    ? `
      <div class="tracker-notes-box">
        <div class="tracker-notes-heading">Notes, Memory Work &amp; Goals</div>
        <div class="tracker-ruled-line"></div>
        <div class="tracker-ruled-line"></div>
        <div class="tracker-ruled-line"></div>
        <div class="tracker-ruled-line"></div>
      </div>
    `
    : '';

  return `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: cl.title || 'Daily Study Checklist',
        subtitle: cl.subtitle || '',
        showNameDate: true,
        studentName: cl.studentName
      })}
      ${tableHtml}
      ${notesHtml}
    </section>
  `;
}

/**
 * Render printable Tracker sheets.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderSheets(state) {
  return state.subMode === 'daily-checklist'
    ? renderChecklistSheet(state.checklist)
    : renderReadingLogSheet(state.readingLog);
}
