import './styles/main.css';
import './styles/worksheets.css';
import './styles/print.css';

import * as mathDrill from './generators/mathDrill.js';
import * as copywork from './generators/copywork.js';
import * as storyPaper from './generators/storyPaper.js';
import * as logicPuzzles from './generators/logicPuzzles.js';
import * as trackers from './generators/trackers.js';
import * as printableFlashcards from './generators/printableFlashcards.js';

import * as phonicsStudio from './interactive/phonicsStudio.js';
import * as natureExplorer from './interactive/natureExplorer.js';
import * as clockStudio from './interactive/clockStudio.js';
import * as spellingStudio from './interactive/spellingStudio.js';
import * as mathManipulatives from './interactive/mathManipulatives.js';
import * as mapExplorer from './interactive/mapExplorer.js';

import { escapeHtml } from './utils/dom.js';
import { stopAllAudio } from './utils/speech.js';
import {
  addProfile,
  deleteProfile,
  exportStoreJson,
  getActiveProfile,
  importStoreJson,
  loadStore,
  renameProfile,
  saveStore
} from './utils/profiles.js';

const PRINT_TABS = [
  { id: 'math', label: 'Math Drill', module: mathDrill },
  { id: 'copywork', label: 'Copywork', module: copywork },
  { id: 'story', label: 'Story & Paper', module: storyPaper },
  { id: 'puzzles', label: 'Logic & Puzzles', module: logicPuzzles },
  { id: 'trackers', label: 'Trackers', module: trackers },
  { id: 'flashcards', label: 'Flashcards', module: printableFlashcards }
];

const INTERACTIVE_TABS = [
  { id: 'phonics', label: 'Phonics & Read-Along', module: phonicsStudio },
  { id: 'nature', label: 'Nature Explorer', module: natureExplorer },
  { id: 'clock', label: 'Clock & Time', module: clockStudio },
  { id: 'spelling', label: 'Spelling Helper', module: spellingStudio },
  { id: 'mathlab', label: 'Math Lab', module: mathManipulatives },
  { id: 'maps', label: 'Map Explorer', module: mapExplorer }
];

function createWorkspaceState() {
  return {
    generators: {
      math: mathDrill.createDefaultState(),
      copywork: copywork.createDefaultState(),
      story: storyPaper.createDefaultState(),
      puzzles: logicPuzzles.createDefaultState(),
      trackers: trackers.createDefaultState(),
      flashcards: printableFlashcards.createDefaultState()
    },
    interactive: {
      phonics: phonicsStudio.createDefaultState(),
      nature: natureExplorer.createDefaultState(),
      clock: clockStudio.createDefaultState(),
      spelling: spellingStudio.createDefaultState(),
      mathlab: mathManipulatives.createDefaultState(),
      maps: mapExplorer.createDefaultState()
    }
  };
}

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let store = loadStore(getStorage(), createWorkspaceState);

const uiState = {
  workspaceMode: 'print', // 'print' | 'interactive'
  activePrintTab: 'math',
  activeInteractiveTab: 'phonics',
  zoomMode: 'fit',
  previewingInteractivePrint: false,
  profileModalOpen: false,
  profileNotice: ''
};

let saveTimer = null;
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveStore(getStorage(), store);
  }, 250);
}

function getActivePrintDef() {
  return PRINT_TABS.find((t) => t.id === uiState.activePrintTab) || PRINT_TABS[0];
}

function getActiveInteractiveDef() {
  return (
    INTERACTIVE_TABS.find((t) => t.id === uiState.activeInteractiveTab) ||
    INTERACTIVE_TABS[0]
  );
}

function renderHeaderAndNav() {
  const profile = getActiveProfile(store);
  const tabs = uiState.workspaceMode === 'print' ? PRINT_TABS : INTERACTIVE_TABS;
  const activeId =
    uiState.workspaceMode === 'print'
      ? uiState.activePrintTab
      : uiState.activeInteractiveTab;

  const profileNameEl = document.querySelector('[data-profile-label]');
  if (profileNameEl) {
    profileNameEl.textContent = profile.name;
  }

  document.querySelectorAll('[data-wmode]').forEach((btn) => {
    if (btn instanceof HTMLElement) {
      btn.classList.toggle('is-active', btn.dataset.wmode === uiState.workspaceMode);
    }
  });

  const subtabBar = document.querySelector('[data-subtab-bar]');
  if (subtabBar) {
    subtabBar.innerHTML = tabs
      .map(
        (tab) => `
        <button
          type="button"
          class="subtab-btn ${tab.id === activeId ? 'is-active' : ''}"
          data-subtab="${tab.id}"
        >${escapeHtml(tab.label)}</button>
      `
      )
      .join('');
  }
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

      <div class="workspace-switch" role="group" aria-label="Workspace Mode">
        <button type="button" class="workspace-btn is-active" data-wmode="print">Print Studio</button>
        <button type="button" class="workspace-btn" data-wmode="interactive">Interactive Learning</button>
      </div>

      <div class="header-actions">
        <button type="button" class="btn btn-secondary profile-pill" data-action="open-profiles">
          <span class="profile-dot" aria-hidden="true"></span>
          <span data-profile-label>Student 1</span>
        </button>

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
      </div>
    </header>

    <nav class="subtab-bar no-print" aria-label="Studio Sections" data-subtab-bar></nav>

    <main class="app-workspace" data-workspace-root>
      <aside class="controls-sidebar no-print" aria-label="Worksheet Settings" data-controls-sidebar>
        <div class="sidebar-header">
          <h2 class="sidebar-heading" data-sidebar-heading></h2>
          <p class="sidebar-hint">Changes update the printable sheet live.</p>
        </div>
        <div class="sidebar-body" data-sidebar-body></div>
      </aside>

      <section class="preview-pane" aria-label="Printable Worksheet Preview" data-preview-pane>
        <div class="preview-toolbar no-print">
          <div class="preview-toolbar-left">
            <button type="button" class="btn btn-secondary hidden" data-action="exit-interactive-preview">
              ← Back to Interactive
            </button>
            <span class="preview-meta" data-preview-meta>1 page · US Letter (8.5" × 11")</span>
          </div>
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

      <section class="interactive-shell no-print hidden" data-interactive-shell></section>
    </main>

    <div class="print-only-sheets" data-interactive-print></div>
    <div class="modal-backdrop no-print hidden" data-profile-modal role="dialog" aria-modal="true" aria-label="Student Profiles"></div>
  `;
}

function updatePrintPreviewArea() {
  const profile = getActiveProfile(store);
  const stack = document.querySelector('[data-sheet-stack]');
  const meta = document.querySelector('[data-preview-meta]');
  const exitPreviewBtn = document.querySelector('[data-action="exit-interactive-preview"]');
  const interactivePrintHost = document.querySelector('[data-interactive-print]');

  if (!(stack instanceof HTMLElement)) return;

  if (uiState.workspaceMode === 'print') {
    const tab = getActivePrintDef();
    const state = profile.data.generators[tab.id];
    if (tab.id === 'flashcards') {
      state.customText = profile.data.customFlashcards || state.customText;
    }
    stack.innerHTML = tab.module.renderSheets(state);
    if (interactivePrintHost) interactivePrintHost.innerHTML = '';
    exitPreviewBtn?.classList.add('hidden');
  } else {
    const tab = getActiveInteractiveDef();
    const state = profile.data.interactive[tab.id];
    const html = tab.module.renderPrintSheets(state, profile);

    if (uiState.previewingInteractivePrint) {
      stack.innerHTML = html;
      if (interactivePrintHost) interactivePrintHost.innerHTML = '';
      exitPreviewBtn?.classList.remove('hidden');
    } else {
      stack.innerHTML = '';
      if (interactivePrintHost) interactivePrintHost.innerHTML = html;
      exitPreviewBtn?.classList.add('hidden');
    }
  }

  const pageCount = stack.querySelectorAll('.sheet-page').length;
  if (meta) {
    const label = pageCount === 1 ? '1 page' : `${pageCount} pages`;
    meta.textContent = `${label} · US Letter (8.5" × 11")`;
  }
  applyPreviewScale();
}

function renderSidebarControls() {
  const profile = getActiveProfile(store);
  const tab = getActivePrintDef();
  const state = profile.data.generators[tab.id];
  if (tab.id === 'flashcards') {
    state.customText = profile.data.customFlashcards || state.customText;
  }

  const heading = document.querySelector('[data-sidebar-heading]');
  const body = document.querySelector('[data-sidebar-body]');
  if (heading) heading.textContent = `${tab.label} Options`;
  if (!(body instanceof HTMLElement)) return;

  const freshBody = document.createElement('div');
  freshBody.className = 'sidebar-body';
  freshBody.dataset.sidebarBody = '';
  freshBody.innerHTML = tab.module.renderControls(state);
  body.replaceWith(freshBody);

  const onCustomSync =
    tab.id === 'flashcards'
      ? (text) => {
          profile.data.customFlashcards = text;
        }
      : undefined;

  tab.module.bindControls(
    freshBody,
    state,
    () => {
      updatePrintPreviewArea();
      scheduleSave();
    },
    onCustomSync
  );
}

function renderInteractiveArea() {
  const profile = getActiveProfile(store);
  const tab = getActiveInteractiveDef();
  const state = profile.data.interactive[tab.id];
  const shell = document.querySelector('[data-interactive-shell]');
  if (!(shell instanceof HTMLElement)) return;

  const freshShell = document.createElement('section');
  freshShell.className = 'interactive-shell no-print';
  freshShell.dataset.interactiveShell = '';
  shell.replaceWith(freshShell);

  tab.module.renderInteractive(freshShell, state, {
    profile,
    onStateChange: () => {
      updatePrintPreviewArea();
      scheduleSave();
    },
    onPrint: () => {
      updatePrintPreviewArea();
      window.print();
    },
    onTogglePrintPreview: () => {
      uiState.previewingInteractivePrint = !uiState.previewingInteractivePrint;
      syncWorkspaceVisibility();
      updatePrintPreviewArea();
    }
  });
}

function syncWorkspaceVisibility() {
  const workspace = document.querySelector('[data-workspace-root]');
  const sidebar = document.querySelector('[data-controls-sidebar]');
  const previewPane = document.querySelector('[data-preview-pane]');
  const interactiveShell = document.querySelector('[data-interactive-shell]');

  const showInteractive =
    uiState.workspaceMode === 'interactive' && !uiState.previewingInteractivePrint;

  workspace?.classList.toggle('app-workspace--interactive', uiState.workspaceMode !== 'print');
  sidebar?.classList.toggle('hidden', uiState.workspaceMode !== 'print');
  previewPane?.classList.toggle('hidden', showInteractive);
  interactiveShell?.classList.toggle('hidden', !showInteractive);

  if (!showInteractive) {
    requestAnimationFrame(() => applyPreviewScale());
  }
}

function applyPreviewScale() {
  const pane = document.querySelector('[data-preview-pane]');
  const stage = document.querySelector('[data-preview-stage]');
  const stack = document.querySelector('[data-sheet-stack]');
  if (
    !(pane instanceof HTMLElement) ||
    !(stage instanceof HTMLElement) ||
    !(stack instanceof HTMLElement) ||
    pane.classList.contains('hidden')
  ) {
    return;
  }

  let scale = 1;
  if (uiState.zoomMode === 'fit') {
    const availWidth = Math.max(280, pane.clientWidth - 48);
    scale = Math.min(1, availWidth / 816);
  } else {
    scale = Number(uiState.zoomMode) || 1;
  }

  stack.style.setProperty('--preview-scale', scale.toFixed(3));
  requestAnimationFrame(() => {
    const rawHeight = stack.scrollHeight;
    stage.style.minHeight = `${Math.ceil(rawHeight * scale + 32)}px`;
  });
}

function renderActiveView() {
  renderHeaderAndNav();
  syncWorkspaceVisibility();
  if (uiState.workspaceMode === 'print') {
    renderSidebarControls();
  } else if (!uiState.previewingInteractivePrint) {
    renderInteractiveArea();
  }
  updatePrintPreviewArea();
}

function renderProfileModal() {
  const backdrop = document.querySelector('[data-profile-modal]');
  if (!(backdrop instanceof HTMLElement)) return;

  if (!uiState.profileModalOpen) {
    backdrop.classList.add('hidden');
    backdrop.innerHTML = '';
    return;
  }

  const active = getActiveProfile(store);
  backdrop.classList.remove('hidden');
  backdrop.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h3>Student Profiles &amp; Saved Progress</h3>
        <button type="button" class="btn btn-secondary" data-modal-close>Close</button>
      </div>

      <p class="sidebar-hint">
        Saved locally in this browser—keeps each child's spelling list, custom flashcards, mastered words, and spotted birds/plants.
      </p>

      <div class="profile-list">
        ${store.profiles
          .map((p) => {
            const isCurrent = p.id === active.id;
            return `
              <div class="profile-row ${isCurrent ? 'is-active' : ''}">
                <button type="button" class="profile-select-btn" data-select-profile="${escapeHtml(p.id)}">
                  <strong>${escapeHtml(p.name)}</strong>
                  <span>${escapeHtml(p.grade || 'Homeschooler')}</span>
                </button>
                <div class="profile-stats">
                  <span>Birds: ${p.data.spottedBirds?.length || 0}</span>
                  <span>Plants: ${p.data.spottedPlants?.length || 0}</span>
                </div>
                ${
                  store.profiles.length > 1
                    ? `<button type="button" class="pill-btn" data-delete-profile="${escapeHtml(p.id)}">Delete</button>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="modal-section">
        <h4>Edit Active Profile (${escapeHtml(active.name)})</h4>
        <form class="profile-form" data-rename-form>
          <input type="text" class="control-input" name="name" value="${escapeHtml(active.name)}" placeholder="Child name" maxlength="40" required />
          <input type="text" class="control-input" name="grade" value="${escapeHtml(active.grade)}" placeholder="Grade / level" maxlength="30" />
          <button type="submit" class="btn btn-secondary">Save Name</button>
        </form>
      </div>

      <div class="modal-section">
        <h4>Add Another Child</h4>
        <form class="profile-form" data-add-form>
          <input type="text" class="control-input" name="name" placeholder="Child name" maxlength="40" required />
          <input type="text" class="control-input" name="grade" placeholder="Grade (e.g., 2nd Grade)" maxlength="30" />
          <button type="submit" class="btn btn-primary">Add Profile</button>
        </form>
      </div>

      <div class="modal-section modal-backup-row">
        <button type="button" class="btn btn-secondary" data-action="export-profiles">Export Backup JSON</button>
        <label class="btn btn-secondary file-btn">
          Import Backup JSON
          <input type="file" accept=".json,application/json" data-action="import-profiles" class="hidden" />
        </label>
      </div>

      ${uiState.profileNotice ? `<div class="control-status">${escapeHtml(uiState.profileNotice)}</div>` : ''}
    </div>
  `;
}

function initApp() {
  renderShell();
  renderActiveView();

  const header = document.querySelector('.app-header');
  header?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const modeBtn = target.closest('[data-wmode]');
    if (modeBtn instanceof HTMLElement) {
      const next = modeBtn.dataset.wmode === 'interactive' ? 'interactive' : 'print';
      if (next === uiState.workspaceMode) return;
      stopAllAudio();
      uiState.workspaceMode = next;
      uiState.previewingInteractivePrint = false;
      renderActiveView();
      return;
    }

    if (target.closest('[data-action="open-profiles"]')) {
      uiState.profileModalOpen = true;
      uiState.profileNotice = '';
      renderProfileModal();
      return;
    }

    if (target.closest('[data-action="print"]')) {
      updatePrintPreviewArea();
      window.print();
    }
  });

  const subtabBar = document.querySelector('[data-subtab-bar]');
  subtabBar?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const btn = target.closest('[data-subtab]');
    if (!(btn instanceof HTMLElement)) return;
    const nextId = btn.dataset.subtab;
    if (!nextId) return;

    stopAllAudio();
    uiState.previewingInteractivePrint = false;
    if (uiState.workspaceMode === 'print') {
      if (nextId === uiState.activePrintTab) return;
      uiState.activePrintTab = nextId;
    } else {
      if (nextId === uiState.activeInteractiveTab) return;
      uiState.activeInteractiveTab = nextId;
    }
    renderActiveView();
  });

  const toolbar = document.querySelector('.preview-toolbar');
  toolbar?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    if (target.closest('[data-action="exit-interactive-preview"]')) {
      uiState.previewingInteractivePrint = false;
      renderActiveView();
      return;
    }

    const zoomBtn = target.closest('[data-zoom]');
    if (zoomBtn instanceof HTMLElement) {
      uiState.zoomMode = zoomBtn.dataset.zoom || 'fit';
      toolbar.querySelectorAll('[data-zoom]').forEach((btn) => {
        btn.classList.toggle('is-active', btn === zoomBtn);
      });
      applyPreviewScale();
    }
  });

  const modal = document.querySelector('[data-profile-modal]');
  modal?.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    if (target === modal || target.closest('[data-modal-close]')) {
      uiState.profileModalOpen = false;
      renderProfileModal();
      return;
    }

    const selBtn = target.closest('[data-select-profile]');
    if (selBtn instanceof HTMLElement) {
      stopAllAudio();
      store.activeProfileId = selBtn.dataset.selectProfile;
      saveStore(getStorage(), store);
      uiState.profileNotice = 'Switched active profile.';
      renderProfileModal();
      renderActiveView();
      return;
    }

    const delBtn = target.closest('[data-delete-profile]');
    if (delBtn instanceof HTMLElement) {
      if (deleteProfile(store, delBtn.dataset.deleteProfile)) {
        saveStore(getStorage(), store);
        uiState.profileNotice = 'Profile deleted.';
        renderProfileModal();
        renderActiveView();
      }
      return;
    }

    if (target.closest('[data-action="export-profiles"]')) {
      const json = exportStoreJson(store);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'homeschool-print-studio-profiles.json';
      a.click();
      URL.revokeObjectURL(url);
      uiState.profileNotice = 'Backup downloaded.';
      renderProfileModal();
    }
  });

  modal?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const fd = new FormData(form);
    const name = String(fd.get('name') || '');
    const grade = String(fd.get('grade') || '');

    if (form.matches('[data-rename-form]')) {
      renameProfile(store, getActiveProfile(store).id, name, grade);
      saveStore(getStorage(), store);
      uiState.profileNotice = 'Profile updated.';
      renderProfileModal();
      renderHeaderAndNav();
    } else if (form.matches('[data-add-form]')) {
      addProfile(store, { name, grade }, createWorkspaceState);
      saveStore(getStorage(), store);
      uiState.profileNotice = 'Added and switched to new profile.';
      renderProfileModal();
      renderActiveView();
    }
  });

  modal?.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.dataset.action !== 'import-profiles') {
      return;
    }
    const file = target.files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      try {
        store = importStoreJson(txt, createWorkspaceState);
        saveStore(getStorage(), store);
        uiState.profileNotice = 'Backup imported successfully.';
        renderProfileModal();
        renderActiveView();
      } catch {
        uiState.profileNotice = 'Could not import JSON file—please choose a valid backup.';
        renderProfileModal();
      }
    });
  });

  const pane = document.querySelector('[data-preview-pane]');
  if (pane && typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => applyPreviewScale());
    observer.observe(pane);
  }
}

initApp();
