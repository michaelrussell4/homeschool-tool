import './styles/main.css';
import './styles/worksheets.css';
import './styles/print.css';

import * as mathDrill from './generators/mathDrill.js';
import * as copywork from './generators/copywork.js';
import * as logicPuzzles from './generators/logicPuzzles.js';
import * as trackers from './generators/trackers.js';

const TABS = [
  { id: 'math', label: 'Math Drill', module: mathDrill },
  { id: 'copywork', label: 'Copywork', module: copywork },
  { id: 'puzzles', label: 'Logic & Puzzles', module: logicPuzzles },
  { id: 'trackers', label: 'Trackers', module: trackers }
];

const appState = {
  activeTab: 'math',
  zoomMode: 'fit',
  generators: {
    math: mathDrill.createDefaultState(),
    copywork: copywork.createDefaultState(),
    puzzles: logicPuzzles.createDefaultState(),
    trackers: trackers.createDefaultState()
  }
};

function getActiveTabDef() {
  return TABS.find((t) => t.id === appState.activeTab) || TABS[0];
}

function renderShell() {
  const root = document.getElementById('app');
  if (!root) return;

  root.innerHTML = `
    <header class="app-header no-print">
      <div class="brand">
        <svg class="brand-icon" viewBox="0 0 28 28" aria-hidden="true">
          <rect x="3" y="4" width="22" height="20" rx="3" fill="none" stroke="currentColor" stroke-width="2" />
          <line x1="8" y1="10" x2="20" y2="10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          <line x1="8" y1="14.5" x2="20" y2="14.5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.5 2" />
          <line x1="8" y1="19" x2="16" y2="19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <div class="brand-text">
          <span class="brand-title">Homeschool Print Studio</span>
          <span class="brand-tagline">Zero-Backend · Ad-Free · Vector Print</span>
        </div>
      </div>

      <nav class="tab-nav" aria-label="Worksheet Generators">
        ${TABS.map(
          (tab) => `
            <button
              type="button"
              class="tab-btn ${tab.id === appState.activeTab ? 'is-active' : ''}"
              data-tab="${tab.id}"
            >${tab.label}</button>
          `
        ).join('')}
      </nav>

      <button type="button" class="btn btn-primary print-btn" data-action="print">
        <svg class="btn-icon" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M5 7V3h10v4M5 14H3.5A1.5 1.5 0 0 1 2 12.5v-4A1.5 1.5 0 0 1 3.5 7h13A1.5 1.5 0 0 1 18 8.5v4a1.5 1.5 0 0 1-1.5 1.5H15m-9-2h8v5H6v-5Z"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
        </svg>
        <span>Print / Save PDF</span>
      </button>
    </header>

    <main class="app-workspace">
      <aside class="controls-sidebar no-print" aria-label="Worksheet Settings">
        <div class="sidebar-header">
          <h2 class="sidebar-heading" data-sidebar-heading></h2>
          <p class="sidebar-hint">Changes update the printable sheet live.</p>
        </div>
        <div class="sidebar-body" data-sidebar-body></div>
      </aside>

      <section class="preview-pane" aria-label="Printable Worksheet Preview">
        <div class="preview-toolbar no-print">
          <span class="preview-meta" data-preview-meta>1 page · US Letter (8.5" × 11")</span>
          <div class="zoom-group" role="group" aria-label="Preview Zoom">
            <button type="button" class="zoom-btn is-active" data-zoom="fit">Fit</button>
            <button type="button" class="zoom-btn" data-zoom="0.75">75%</button>
            <button type="button" class="zoom-btn" data-zoom="1">100%</button>
          </div>
        </div>

        <div class="preview-stage" data-preview-stage>
          <div class="sheet-stack" data-sheet-stack></div>
        </div>
      </section>
    </main>
  `;
}

function updatePreview() {
  const tab = getActiveTabDef();
  const state = appState.generators[tab.id];
  const stack = document.querySelector('[data-sheet-stack]');
  const meta = document.querySelector('[data-preview-meta]');
  if (!(stack instanceof HTMLElement)) return;

  stack.innerHTML = tab.module.renderSheets(state);
  const pageCount = stack.querySelectorAll('.sheet-page').length;
  if (meta) {
    const label = pageCount === 1 ? '1 page' : `${pageCount} pages`;
    meta.textContent = `${label} · US Letter (8.5" × 11")`;
  }
  applyPreviewScale();
}

function renderSidebarControls() {
  const tab = getActiveTabDef();
  const state = appState.generators[tab.id];
  const heading = document.querySelector('[data-sidebar-heading]');
  const body = document.querySelector('[data-sidebar-body]');
  if (heading) heading.textContent = `${tab.label} Options`;
  if (!(body instanceof HTMLElement)) return;

  // Replace body node cleanly so old generator listeners are discarded
  const freshBody = document.createElement('div');
  freshBody.className = 'sidebar-body';
  freshBody.dataset.sidebarBody = '';
  freshBody.innerHTML = tab.module.renderControls(state);
  body.replaceWith(freshBody);

  tab.module.bindControls(freshBody, state, updatePreview);
}

function applyPreviewScale() {
  const pane = document.querySelector('.preview-pane');
  const stage = document.querySelector('[data-preview-stage]');
  const stack = document.querySelector('[data-sheet-stack]');
  if (
    !(pane instanceof HTMLElement) ||
    !(stage instanceof HTMLElement) ||
    !(stack instanceof HTMLElement)
  ) {
    return;
  }

  let scale = 1;
  if (appState.zoomMode === 'fit') {
    // 8.5in at 96dpi = 816px; leave 48px stage padding
    const availWidth = Math.max(280, pane.clientWidth - 48);
    scale = Math.min(1, availWidth / 816);
  } else {
    scale = Number(appState.zoomMode) || 1;
  }

  stack.style.setProperty('--preview-scale', scale.toFixed(3));
  // Reserve exact scaled height so scrollbars do not leave empty space when scaled down
  requestAnimationFrame(() => {
    const rawHeight = stack.scrollHeight;
    stage.style.minHeight = `${Math.ceil(rawHeight * scale + 32)}px`;
  });
}

function initApp() {
  renderShell();
  renderSidebarControls();
  updatePreview();

  const header = document.querySelector('.app-header');
  header?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const tabBtn = target.closest('[data-tab]');
    if (tabBtn instanceof HTMLElement) {
      const nextTab = tabBtn.dataset.tab;
      if (!nextTab || nextTab === appState.activeTab) return;
      appState.activeTab = nextTab;
      header.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === tabBtn);
      });
      renderSidebarControls();
      updatePreview();
      return;
    }

    if (target.closest('[data-action="print"]')) {
      window.print();
    }
  });

  const toolbar = document.querySelector('.preview-toolbar');
  toolbar?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const zoomBtn = target.closest('[data-zoom]');
    if (!(zoomBtn instanceof HTMLElement)) return;
    appState.zoomMode = zoomBtn.dataset.zoom || 'fit';
    toolbar.querySelectorAll('[data-zoom]').forEach((btn) => {
      btn.classList.toggle('is-active', btn === zoomBtn);
    });
    applyPreviewScale();
  });

  const pane = document.querySelector('.preview-pane');
  if (pane && typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => applyPreviewScale());
    observer.observe(pane);
  }
}

initApp();
