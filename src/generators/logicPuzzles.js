import * as wordSearch from './wordSearch.js';
import * as maze from './maze.js';

/**
 * Create default state for Logic & Puzzles coordinator.
 */
export function createDefaultState() {
  return {
    subMode: 'word-search',
    wordSearch: wordSearch.createDefaultState(),
    maze: maze.createDefaultState()
  };
}

function renderSubControls(state) {
  return state.subMode === 'maze'
    ? maze.renderControls(state.maze)
    : wordSearch.renderControls(state.wordSearch);
}

function bindSubControls(subContainer, state, onChange) {
  if (state.subMode === 'maze') {
    maze.bindControls(subContainer, state.maze, onChange);
  } else {
    wordSearch.bindControls(subContainer, state.wordSearch, onChange);
  }
}

/**
 * Render Logic & Puzzles sidebar controls.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderControls(state) {
  return `
    <div class="control-group">
      <span class="control-label">Puzzle Type</span>
      <div class="segmented" role="group" aria-label="Puzzle Type">
        <button
          type="button"
          class="segmented-btn ${state.subMode === 'word-search' ? 'is-active' : ''}"
          data-submode="word-search"
        >Word Search</button>
        <button
          type="button"
          class="segmented-btn ${state.subMode === 'maze' ? 'is-active' : ''}"
          data-submode="maze"
        >Printable Maze</button>
      </div>
    </div>
    <div data-subcontrols>
      ${renderSubControls(state)}
    </div>
  `;
}

/**
 * Bind DOM listeners for Logic & Puzzles controls.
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

    const nextMode = btn.dataset.submode === 'maze' ? 'maze' : 'word-search';
    if (nextMode === state.subMode) return;

    state.subMode = nextMode;
    container.querySelectorAll('[data-submode]').forEach((el) => {
      el.classList.toggle('is-active', el === btn);
    });

    // Replace subContainer node cleanly so old sub-listeners are discarded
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

/**
 * Render printable sheets for the active Logic & Puzzles generator.
 * @param {ReturnType<typeof createDefaultState>} state
 * @returns {string}
 */
export function renderSheets(state) {
  return state.subMode === 'maze'
    ? maze.renderSheets(state.maze)
    : wordSearch.renderSheets(state.wordSearch);
}
