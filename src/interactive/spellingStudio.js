import { escapeHtml, renderSheetHeader } from '../utils/dom.js';
import { speakText } from '../utils/speech.js';

export const SPELLING_PRESETS = {
  'grade-1': {
    label: 'Grade 1 Essentials',
    text: 'cat | The black cat slept on the mat.\ndog | Our friendly dog wagged its tail.\nsun | The warm sun rises in the east.\ntree | A squirrel climbed up the oak tree.\nbook | Please open your favorite book.\nplay | We can play outside after lunch.\njump | Can you jump over the puddle?\nrain | Gentle rain fell on the garden.'
  },
  'grade-2': {
    label: 'Grade 2 Core Words',
    text: 'friend | A true friend is kind and helpful.\nbecause | We wore coats because it was chilly.\nfriendships | Good friendships grow over time.\naround | The earth travels around the sun.\npeople | Many people visited the library today.\nlittle | A little wren built a nest nearby.\nschool | Homeschool lessons start at nine.\nwater | Drink plenty of fresh water.'
  },
  'grade-3': {
    label: 'Grade 3–4 Challenge',
    text: 'beautiful | The sunset painted beautiful colors.\nscience | Today we tested magnets in science.\nmountain | Snow covered the high mountain ridge.\ntogether | We solved the puzzle together.\nimportant | Reading every day is very important.\nquestion | Raise your hand if you have a question.\ndiscover | Let us discover how seeds sprout.\ncalendar | Mark the field trip on the calendar.'
  }
};

/**
 * Parse lines of `word` or `word | sentence`.
 * @param {string} text
 * @returns {{ word: string, sentence: string }[]}
 */
export function parseSpellingList(text) {
  const seen = new Set();
  const list = [];

  for (const rawLine of String(text ?? '').split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const [rawWord, ...rest] = trimmed.split('|');
    const word = rawWord.trim();
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const sentence = rest.join('|').trim() || `Spell the word ${word}.`;
    list.push({ word, sentence });
  }

  return list;
}

/**
 * Compare target spelling against student attempt cleanly per character.
 * @param {string} target
 * @param {string} attempt
 */
export function compareSpelling(target, attempt) {
  const cleanTarget = String(target ?? '').trim();
  const cleanAttempt = String(attempt ?? '').trim();
  const isCorrect = cleanTarget.toLowerCase() === cleanAttempt.toLowerCase();

  const maxLen = Math.max(cleanTarget.length, cleanAttempt.length);
  const tokens = [];
  for (let i = 0; i < maxLen; i += 1) {
    const exp = cleanTarget[i] || '';
    const got = cleanAttempt[i] || '';
    tokens.push({
      expected: exp,
      actual: got,
      match: exp.toLowerCase() === got.toLowerCase() && exp !== ''
    });
  }

  return {
    isCorrect,
    target: cleanTarget,
    attempt: cleanAttempt,
    tokens
  };
}

export function createDefaultState() {
  return {
    listSource: 'custom',
    presetId: 'grade-2',
    currentIndex: 0,
    rate: 0.9,
    attempt: '',
    lastCheck: null,
    peeking: false
  };
}

function getActiveList(state, profile) {
  if (state.listSource === 'preset') {
    const preset = SPELLING_PRESETS[state.presetId] || SPELLING_PRESETS['grade-1'];
    return parseSpellingList(preset.text);
  }
  return parseSpellingList(profile.data.customSpellingList || SPELLING_PRESETS['grade-2'].text);
}

/**
 * Render interactive Spelling Practice & Dictation Helper.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {{ profile: any, onStateChange: () => void, onPrint: () => void, onTogglePrintPreview: () => void }} context
 */
export function renderInteractive(container, state, context) {
  let peekTimer = null;

  const renderBody = () => {
    const words = getActiveList(state, context.profile);
    if (state.currentIndex >= words.length) state.currentIndex = 0;
    const item = words[state.currentIndex];
    const masteredSet = new Set(context.profile.data.masteredSpelling || []);
    const masteredCount = words.filter((w) => masteredSet.has(w.word.toLowerCase())).length;

    const feedbackHtml = state.lastCheck
      ? state.lastCheck.isCorrect
        ? `<div class="quiz-feedback is-good">Correct! <strong>${escapeHtml(state.lastCheck.target)}</strong> is spelled right.</div>`
        : `
          <div class="quiz-feedback is-try">
            <div>Not quite — compare letter by letter:</div>
            <div class="spell-diff">
              ${state.lastCheck.tokens
                .map(
                  (t) => `
                  <span class="spell-diff-cell ${t.match ? 'is-ok' : 'is-bad'}">
                    ${escapeHtml(t.actual || '·')}
                  </span>
                `
                )
                .join('')}
            </div>
            <div class="spell-hint-word">Try again or tap <strong>Peek (2s)</strong> if needed.</div>
          </div>
        `
      : '';

    container.innerHTML = `
      <div class="studio-toolbar">
        <div class="segmented" role="group" aria-label="Word List Source">
          <button type="button" class="segmented-btn ${state.listSource === 'custom' ? 'is-active' : ''}" data-source="custom">Child's Weekly List</button>
          <button type="button" class="segmented-btn ${state.listSource === 'preset' ? 'is-active' : ''}" data-source="preset">Built-In Lists</button>
        </div>

        <div class="studio-toolbar-actions">
          <button type="button" class="btn btn-secondary" data-action="preview-print">Preview Look-Cover-Write Sheet</button>
          <button type="button" class="btn btn-primary" data-action="print-sheet">Print Spelling Sheet</button>
        </div>
      </div>

      <div class="studio-grid">
        <div class="studio-card">
          ${
            words.length === 0
              ? '<p>Add at least one word in the list editor on the right to start practicing.</p>'
              : `
                <div class="spell-header-row">
                  <span class="spell-counter">Word ${state.currentIndex + 1} of ${words.length}</span>
                  <span class="spell-mastered">${masteredCount} / ${words.length} mastered</span>
                </div>

                <div class="spell-audio-bar">
                  <button type="button" class="btn btn-primary" data-action="hear-word">Hear Word</button>
                  <button type="button" class="btn btn-secondary" data-action="hear-sentence">Hear in Sentence</button>
                  <button type="button" class="btn btn-secondary" data-action="peek">Peek (2s)</button>
                  <div class="segmented segmented--compact">
                    <button type="button" class="segmented-btn ${state.rate < 0.8 ? 'is-active' : ''}" data-rate="0.7">Slow</button>
                    <button type="button" class="segmented-btn ${state.rate >= 0.8 ? 'is-active' : ''}" data-rate="0.95">Normal</button>
                  </div>
                </div>

                <div class="spell-peek-box ${state.peeking ? 'is-visible' : ''}">
                  ${state.peeking ? escapeHtml(item.word) : 'Tap "Hear Word" and type your spelling below'}
                </div>

                <form class="spell-form" data-spell-form>
                  <input
                    type="text"
                    class="control-input spell-input"
                    data-spell-input
                    value="${escapeHtml(state.attempt)}"
                    placeholder="Type the spelling here..."
                    autocomplete="off"
                    autocorrect="off"
                    autocapitalize="off"
                    spellcheck="false"
                  />
                  <button type="submit" class="btn btn-primary">Check</button>
                </form>

                ${feedbackHtml}

                <div class="btn-row" style="margin-top: 12px;">
                  <button type="button" class="btn btn-secondary" data-nav="-1">← Prev</button>
                  <button type="button" class="btn btn-secondary" data-nav="1">Next →</button>
                  <button type="button" class="btn btn-secondary" data-action="toggle-mastered">
                    ${masteredSet.has(item.word.toLowerCase()) ? 'Mastered ✓' : 'Mark Mastered'}
                  </button>
                </div>
              `
          }
        </div>

        <div class="studio-card">
          <h3 class="card-heading">Spelling List Editor</h3>
          ${
            state.listSource === 'preset'
              ? `
                <div class="control-group">
                  <label class="control-label" for="sp-preset">Grade Preset</label>
                  <select id="sp-preset" class="control-select" data-field="presetId">
                    ${Object.entries(SPELLING_PRESETS)
                      .map(
                        ([id, info]) =>
                          `<option value="${id}" ${state.presetId === id ? 'selected' : ''}>${escapeHtml(info.label)}</option>`
                      )
                      .join('')}
                  </select>
                </div>
                <p class="sidebar-hint">Preview of words in this list:</p>
                <ul class="spell-word-chips">
                  ${words.map((w, idx) => `<li class="${idx === state.currentIndex ? 'is-current' : ''}">${escapeHtml(w.word)}</li>`).join('')}
                </ul>
              `
              : `
                <div class="control-group">
                  <label class="control-label" for="sp-custom">Weekly Words (<code>word | optional sentence</code>)</label>
                  <textarea
                    id="sp-custom"
                    class="control-textarea"
                    rows="9"
                    data-custom-spelling
                  >${escapeHtml(context.profile.data.customSpellingList || '')}</textarea>
                </div>
                <p class="sidebar-hint">Saved automatically for <strong>${escapeHtml(context.profile.name)}</strong>.</p>
              `
          }
        </div>
      </div>
    `;
  };

  renderBody();

  container.onsubmit = (event) => {
    event.preventDefault();
    const words = getActiveList(state, context.profile);
    const item = words[state.currentIndex];
    if (!item) return;

    const inputEl = container.querySelector('[data-spell-input]');
    if (inputEl instanceof HTMLInputElement) {
      state.attempt = inputEl.value;
    }

    const result = compareSpelling(item.word, state.attempt);
    state.lastCheck = result;

    if (result.isCorrect) {
      const set = new Set(context.profile.data.masteredSpelling || []);
      set.add(item.word.toLowerCase());
      context.profile.data.masteredSpelling = [...set];
    }
    renderBody();
    context.onStateChange();
  };

  container.oninput = (event) => {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement && target.dataset.customSpelling !== undefined) {
      context.profile.data.customSpellingList = target.value;
      context.onStateChange();
    } else if (target instanceof HTMLInputElement && target.dataset.spellInput !== undefined) {
      state.attempt = target.value;
    }
  };

  container.onchange = (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.dataset.field === 'presetId') {
      state.presetId = target.value;
      state.currentIndex = 0;
      state.attempt = '';
      state.lastCheck = null;
      renderBody();
      context.onStateChange();
    }
  };

  container.onclick = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const srcBtn = target.closest('[data-source]');
    if (srcBtn instanceof HTMLElement) {
      state.listSource = srcBtn.dataset.source === 'preset' ? 'preset' : 'custom';
      state.currentIndex = 0;
      state.attempt = '';
      state.lastCheck = null;
      renderBody();
      context.onStateChange();
      return;
    }

    const rateBtn = target.closest('[data-rate]');
    if (rateBtn instanceof HTMLElement) {
      state.rate = Number(rateBtn.dataset.rate) || 0.9;
      renderBody();
      context.onStateChange();
      return;
    }

    const words = getActiveList(state, context.profile);
    const item = words[state.currentIndex];

    if (target.closest('[data-action="hear-word"]') && item) {
      speakText(item.word, { rate: state.rate });
      return;
    }
    if (target.closest('[data-action="hear-sentence"]') && item) {
      speakText(item.sentence, { rate: state.rate });
      return;
    }
    if (target.closest('[data-action="peek"]') && item) {
      state.peeking = true;
      renderBody();
      if (peekTimer) clearTimeout(peekTimer);
      peekTimer = setTimeout(() => {
        state.peeking = false;
        renderBody();
      }, 2000);
      return;
    }

    const navBtn = target.closest('[data-nav]');
    if (navBtn instanceof HTMLElement && words.length > 0) {
      const delta = Number(navBtn.dataset.nav) || 1;
      state.currentIndex = (state.currentIndex + delta + words.length) % words.length;
      state.attempt = '';
      state.lastCheck = null;
      state.peeking = false;
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="toggle-mastered"]') && item) {
      const set = new Set(context.profile.data.masteredSpelling || []);
      const key = item.word.toLowerCase();
      if (set.has(key)) set.delete(key);
      else set.add(key);
      context.profile.data.masteredSpelling = [...set];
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
 * Render printable US Letter "Look – Cover – Write – Check" spelling sheet.
 */
export function renderPrintSheets(state, profile) {
  const words = getActiveList(state, profile);
  const rowsPerPage = 14;
  const pages = [];

  for (let i = 0; i < Math.max(1, words.length); i += rowsPerPage) {
    const slice = words.slice(i, i + rowsPerPage);
    while (slice.length < 10) {
      slice.push({ word: '', sentence: '' });
    }
    pages.push(`
      <section class="sheet-page">
        ${renderSheetHeader({
          title: 'Look – Cover – Write – Check',
          subtitle: 'Read the word, fold/cover the left column, write from memory, then check!',
          showNameDate: true,
          studentName: profile?.name || ''
        })}
        <table class="tracker-table spell-print-table">
          <thead>
            <tr>
              <th style="width: 24%;">1. Look (Word)</th>
              <th style="width: 26%;">2. Try 1</th>
              <th style="width: 26%;">3. Try 2</th>
              <th style="width: 24%;">4. Check / Correct</th>
            </tr>
          </thead>
          <tbody>
            ${slice
              .map(
                (item) => `
                <tr class="spell-print-row">
                  <td class="spell-print-word">${item.word ? escapeHtml(item.word) : '&nbsp;'}</td>
                  <td></td>
                  <td></td>
                  <td></td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </section>
    `);
  }

  return pages.join('');
}
