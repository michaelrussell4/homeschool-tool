import { escapeHtml, renderSheetHeader } from '../utils/dom.js';
import { speakText } from '../utils/speech.js';
import { createRng, randInt } from '../utils/prng.js';
import { CONTINENTS, US_REGIONS, US_STATES } from '../data/geography.js';

const mapSvgCache = new Map();

async function loadMapSvg(kind) {
  if (mapSvgCache.has(kind)) return mapSvgCache.get(kind);
  const path =
    kind === 'world' ? './media/maps/world-continents.svg' : './media/maps/us-states.svg';
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Could not load map SVG: ${path}`);
  const text = await res.text();
  mapSvgCache.set(kind, text);
  return text;
}

export function createDefaultState() {
  return {
    mapKind: 'us', // 'us' | 'world'
    mode: 'explore', // 'explore' | 'quiz'
    usRegion: 'all',
    selectedId: 'co',
    quizTargetId: null,
    quizChoicesRemaining: 0,
    quizTotal: 0,
    quizScore: 0,
    quizStreak: 0,
    quizFeedback: '',
    wrongFlashId: null,
    includePrintKey: true
  };
}

function getPool(state) {
  if (state.mapKind === 'world') return CONTINENTS.map((c) => ({ ...c, key: c.id }));
  return US_STATES.filter(
    (s) => state.usRegion === 'all' || s.region === state.usRegion
  ).map((s) => ({ ...s, key: s.code }));
}

function pickNextTarget(state) {
  const pool = getPool(state);
  if (pool.length === 0) return;
  const rng = createRng(Date.now() + state.quizTotal * 41);
  let candidate = pool[randInt(rng, 0, pool.length - 1)];
  if (pool.length > 1 && candidate.key === state.quizTargetId) {
    candidate = pool[(pool.indexOf(candidate) + 1) % pool.length];
  }
  state.quizTargetId = candidate.key;
  state.quizFeedback = '';
  state.wrongFlashId = null;
}

/**
 * Render Interactive US States & World Continents Map Explorer.
 */
export function renderInteractive(container, state, context) {
  if (!state.quizTargetId) pickNextTarget(state);

  const renderBody = async () => {
    const pool = getPool(state);
    const activeItem =
      pool.find((item) => item.key === state.selectedId) || pool[0];
    const targetItem =
      pool.find((item) => item.key === state.quizTargetId) || pool[0];

    let svgMarkup = '<div class="map-loading">Loading vector map...</div>';
    try {
      svgMarkup = await loadMapSvg(state.mapKind);
    } catch {
      svgMarkup = '<div class="map-loading">Map SVG unavailable offline.</div>';
    }

    container.innerHTML = `
      <div class="studio-toolbar">
        <div class="studio-toolbar-left">
          <div class="segmented" role="group" aria-label="Map Selection">
            <button type="button" class="segmented-btn ${state.mapKind === 'us' ? 'is-active' : ''}" data-map="us">United States (50)</button>
            <button type="button" class="segmented-btn ${state.mapKind === 'world' ? 'is-active' : ''}" data-map="world">World Continents (7)</button>
          </div>
          <div class="segmented" role="group" aria-label="Map Mode">
            <button type="button" class="segmented-btn ${state.mode === 'explore' ? 'is-active' : ''}" data-mode="explore">Explore</button>
            <button type="button" class="segmented-btn ${state.mode === 'quiz' ? 'is-active' : ''}" data-mode="quiz">Find-It Quiz</button>
          </div>
        </div>

        <div class="studio-toolbar-actions">
          <button type="button" class="btn btn-secondary" data-action="preview-print">Preview Blank Map</button>
          <button type="button" class="btn btn-primary" data-action="print-sheet">Print Map Sheet</button>
        </div>
      </div>

      ${
        state.mapKind === 'us'
          ? `
            <div class="btn-row" style="margin-bottom: 12px;">
              ${Object.entries(US_REGIONS)
                .map(
                  ([key, label]) => `
                  <button type="button" class="pill-btn ${state.usRegion === key ? 'is-active' : ''}" data-region="${key}">
                    ${escapeHtml(label)}
                  </button>
                `
                )
                .join('')}
            </div>
          `
          : ''
      }

      <div class="map-studio-grid">
        <div class="studio-card map-canvas-card">
          ${
            state.mode === 'quiz'
              ? `
                <div class="map-quiz-banner">
                  <div>Find: <strong>${escapeHtml(targetItem?.name || '')}</strong></div>
                  <div class="quiz-stats">
                    <span>Score: <strong>${state.quizScore}/${state.quizTotal}</strong></span>
                    <span>Streak: <strong>${state.quizStreak}</strong></span>
                  </div>
                </div>
              `
              : ''
          }
          <div class="map-svg-host map-svg-host--${state.mapKind}" data-map-host>
            ${svgMarkup}
          </div>
          ${state.quizFeedback ? `<div class="quiz-feedback ${state.quizFeedback.startsWith('Correct') ? 'is-good' : 'is-try'}">${escapeHtml(state.quizFeedback)}</div>` : ''}
        </div>

        <div class="studio-card map-info-card">
          ${
            state.mode === 'explore' && activeItem
              ? state.mapKind === 'us'
                ? `
                  <span class="badge-pill">${escapeHtml(activeItem.region)} Region</span>
                  <h3 class="map-info-title">${escapeHtml(activeItem.name)}</h3>
                  <p class="map-info-sub">Capital: <strong>${escapeHtml(activeItem.capital)}</strong></p>
                  <p class="map-info-fact">${escapeHtml(activeItem.funFact)}</p>
                  <div class="btn-row">
                    <button type="button" class="btn btn-primary" data-action="speak-geo">Hear Name &amp; Capital</button>
                  </div>
                `
                : `
                  <span class="badge-pill">Continent</span>
                  <h3 class="map-info-title">${escapeHtml(activeItem.name)}</h3>
                  <p class="map-info-sub">${escapeHtml(activeItem.countriesCount)}</p>
                  <p class="map-info-fact">${escapeHtml(activeItem.funFact)}</p>
                  <div class="btn-row">
                    <button type="button" class="btn btn-primary" data-action="speak-geo">Hear Continent Fact</button>
                  </div>
                `
              : `
                <h3 class="card-heading">Map Quiz Controls</h3>
                <p class="sidebar-hint">Click the matching ${state.mapKind === 'us' ? 'state' : 'continent'} directly on the map.</p>
                <div class="btn-row" style="margin-top: 10px;">
                  <button type="button" class="btn btn-secondary" data-action="next-target">Skip / Next</button>
                </div>
              `
          }

          <hr class="card-divider" />
          <label class="control-check">
            <input type="checkbox" data-field="includePrintKey" ${state.includePrintKey ? 'checked' : ''} />
            <span>Include Page 2 Study Key when printing</span>
          </label>
        </div>
      </div>
    `;

    // Highlight active / region-filtered / wrong elements in inline SVG
    const host = container.querySelector('[data-map-host]');
    if (host) {
      if (state.mapKind === 'us') {
        const allowed = new Set(pool.map((p) => p.code));
        host.querySelectorAll('path[class]').forEach((el) => {
          const classes = [...el.classList];
          const code = classes.find((c) => US_STATES.some((s) => s.code === c));
          if (!code) return;
          el.dataset.geoId = code;
          el.classList.toggle('is-dimmed', !allowed.has(code));
          el.classList.toggle('is-selected', state.mode === 'explore' && code === activeItem?.code);
          el.classList.toggle('is-wrong', code === state.wrongFlashId);
        });
      } else {
        host.querySelectorAll('[data-continent]').forEach((el) => {
          const id = el.getAttribute('data-continent');
          el.dataset.geoId = id || '';
          el.classList.toggle('is-selected', state.mode === 'explore' && id === activeItem?.id);
          el.classList.toggle('is-wrong', id === state.wrongFlashId);
        });
      }
    }
  };

  renderBody();

  container.onchange = (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.dataset.field === 'includePrintKey') {
      state.includePrintKey = target.checked;
      context.onStateChange();
    }
  };

  container.onclick = (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const mapBtn = target.closest('[data-map]');
    if (mapBtn instanceof HTMLElement) {
      state.mapKind = mapBtn.dataset.map === 'world' ? 'world' : 'us';
      state.selectedId = state.mapKind === 'world' ? 'north-america' : 'co';
      state.quizScore = 0;
      state.quizTotal = 0;
      state.quizStreak = 0;
      pickNextTarget(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const modeBtn = target.closest('[data-mode]');
    if (modeBtn instanceof HTMLElement) {
      state.mode = modeBtn.dataset.mode === 'quiz' ? 'quiz' : 'explore';
      if (state.mode === 'quiz') pickNextTarget(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const regionBtn = target.closest('[data-region]');
    if (regionBtn instanceof HTMLElement) {
      state.usRegion = regionBtn.dataset.region;
      const pool = getPool(state);
      if (pool[0]) state.selectedId = pool[0].key;
      pickNextTarget(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const geoEl = target.closest('[data-geo-id]');
    if (geoEl instanceof SVGElement) {
      const geoId = geoEl.dataset.geoId;
      if (!geoId) return;
      const pool = getPool(state);
      const clicked = pool.find((p) => p.key === geoId);
      if (!clicked) return;

      if (state.mode === 'explore') {
        state.selectedId = geoId;
        renderBody();
        context.onStateChange();
      } else {
        state.quizTotal += 1;
        if (geoId === state.quizTargetId) {
          state.quizScore += 1;
          state.quizStreak += 1;
          state.quizFeedback = `Correct! That is ${clicked.name}.`;
          state.wrongFlashId = null;
          renderBody();
          setTimeout(() => {
            pickNextTarget(state);
            renderBody();
          }, 900);
        } else {
          state.quizStreak = 0;
          state.wrongFlashId = geoId;
          const goal = pool.find((p) => p.key === state.quizTargetId);
          state.quizFeedback = `That was ${clicked.name}. Keep looking for ${goal?.name}!`;
          renderBody();
        }
        context.onStateChange();
      }
      return;
    }

    if (target.closest('[data-action="speak-geo"]')) {
      const pool = getPool(state);
      const item = pool.find((p) => p.key === state.selectedId) || pool[0];
      if (item) {
        const msg =
          state.mapKind === 'us'
            ? `${item.name}. Capital: ${item.capital}. ${item.funFact}`
            : `${item.name}. ${item.funFact}`;
        speakText(msg);
      }
      return;
    }

    if (target.closest('[data-action="next-target"]')) {
      pickNextTarget(state);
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
 * Render printable US Letter Outline Map worksheet + optional Study Key.
 */
export function renderPrintSheets(state, profile) {
  const isWorld = state.mapKind === 'world';
  const pool = getPool(state);
  const svgMarkup = mapSvgCache.get(state.mapKind) || '';

  const page1 = `
    <section class="sheet-page">
      ${renderSheetHeader({
        title: isWorld ? 'World Continents Outline Map' : 'United States Outline Map',
        subtitle: isWorld
          ? 'Label the seven continents below'
          : `Identify and label: ${US_REGIONS[state.usRegion] || 'All 50 States'}`,
        showNameDate: true,
        studentName: profile?.name || ''
      })}
      <div class="map-print-frame map-print-frame--${state.mapKind}">
        ${
          svgMarkup ||
          `<img class="map-print-img" src="./media/maps/${isWorld ? 'world-continents.svg' : 'us-states.svg'}" alt="Outline Map" />`
        }
      </div>
      <div class="map-print-bank">
        <strong>Word Bank (${pool.length}):</strong>
        <span>${pool.map((p) => escapeHtml(p.name)).join(' · ')}</span>
      </div>
    </section>
  `;

  if (!state.includePrintKey) return page1;

  const page2 = `
    <section class="sheet-page sheet-answer-key">
      ${renderSheetHeader({
        title: isWorld ? 'World Continents Study Key' : 'U.S. States & Capitals Reference',
        subtitle: `${pool.length} locations`,
        showNameDate: false,
        badge: 'STUDY KEY'
      })}
      <div class="map-key-columns ${isWorld ? 'map-key-columns--1' : 'map-key-columns--3'}">
        ${pool
          .map((item) =>
            isWorld
              ? `<div class="map-key-row"><strong>${escapeHtml(item.name)}</strong> — ${escapeHtml(item.funFact)}</div>`
              : `<div class="map-key-row"><strong>${escapeHtml(item.code.toUpperCase())}</strong> ${escapeHtml(item.name)} — ${escapeHtml(item.capital)}</div>`
          )
          .join('')}
      </div>
    </section>
  `;

  return `${page1}${page2}`;
}
