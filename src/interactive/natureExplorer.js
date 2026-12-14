import { escapeHtml, renderSheetHeader } from '../utils/dom.js';
import { playAudioClip, stopAllAudio } from '../utils/speech.js';
import { createRng, randInt, shuffle } from '../utils/prng.js';
import birdsData from '../data/birds.json';
import plantsData from '../data/plants.json';

let natureQuizRoundCounter = 0;

export function createDefaultState() {
  return {
    domain: 'birds', // 'birds' | 'plants'
    mode: 'explore', // 'explore' | 'song-quiz' | 'photo-quiz'
    plantFilter: 'all', // 'all' | 'tree' | 'plant'
    selectedBirdId: birdsData[0]?.id || 'american-robin',
    selectedPlantId: plantsData[0]?.id || 'sugar-maple',
    playingAudioId: null,
    quizTargetId: null,
    quizChoices: [],
    quizStreak: 0,
    quizFeedback: '',
    showCredits: false
  };
}

/**
 * Build a quiz question with category-matched distractors and no consecutive repeat.
 * @param {object} options
 * @param {readonly { id: string, category?: string }[]} options.pool
 * @param {string | null} [options.previousTargetId=null]
 * @param {() => number} options.rng
 */
export function buildNatureQuizQuestion({ pool, previousTargetId = null, rng }) {
  const eligible =
    pool.length > 1 && previousTargetId
      ? pool.filter((item) => item.id !== previousTargetId)
      : pool;
  const target = eligible[randInt(rng, 0, eligible.length - 1)];

  let distractors = [];
  if (target.category) {
    const sameCategory = shuffle(
      rng,
      pool.filter((item) => item.id !== target.id && item.category === target.category)
    );
    distractors = sameCategory.slice(0, 3);
    if (distractors.length < 3) {
      const pickedIds = new Set([target.id, ...distractors.map((d) => d.id)]);
      const rest = shuffle(
        rng,
        pool.filter((item) => !pickedIds.has(item.id))
      );
      distractors.push(...rest.slice(0, 3 - distractors.length));
    }
  } else {
    distractors = shuffle(
      rng,
      pool.filter((item) => item.id !== target.id)
    ).slice(0, 3);
  }

  const choices = shuffle(rng, [target, ...distractors]);
  return {
    targetId: target.id,
    choiceIds: choices.map((c) => c.id)
  };
}

function buildQuizRound(state) {
  const pool = state.domain === 'birds' ? birdsData : plantsData;
  natureQuizRoundCounter += 1;
  const rng = createRng(`${Date.now()}-${natureQuizRoundCounter}-${state.quizStreak}`);
  const { targetId, choiceIds } = buildNatureQuizQuestion({
    pool,
    previousTargetId: state.quizTargetId,
    rng
  });
  state.quizTargetId = targetId;
  state.quizChoices = choiceIds;
  state.quizFeedback = '';
}

/**
 * Render Interactive Nature Explorer (Birds Sight & Song + Trees & Plants).
 */
export function renderInteractive(container, state, context) {
  if (!state.quizTargetId || state.quizChoices.length === 0) {
    buildQuizRound(state);
  }

  const renderBody = () => {
    const spottedBirds = new Set(context.profile.data.spottedBirds || []);
    const spottedPlants = new Set(context.profile.data.spottedPlants || []);

    let contentHtml = '';

    if (state.domain === 'birds') {
      const activeBird = birdsData.find((b) => b.id === state.selectedBirdId) || birdsData[0];

      if (state.mode === 'explore') {
        const isPlaying = state.playingAudioId === activeBird.id;
        const isSpotted = spottedBirds.has(activeBird.id);

        contentHtml = `
          <div class="nature-layout">
            <div class="nature-gallery">
              ${birdsData
                .map((bird) => {
                  const sel = bird.id === activeBird.id;
                  const seen = spottedBirds.has(bird.id);
                  return `
                    <button type="button" class="nature-thumb ${sel ? 'is-active' : ''}" data-bird-id="${bird.id}">
                      <img src="./${escapeHtml(bird.image)}" alt="${escapeHtml(bird.commonName)}" loading="lazy" />
                      <span class="nature-thumb-name">${escapeHtml(bird.commonName)}</span>
                      ${seen ? '<span class="nature-spotted-dot" title="Spotted!">✓</span>' : ''}
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="studio-card nature-detail">
              <img class="nature-hero" src="./${escapeHtml(activeBird.image)}" alt="${escapeHtml(activeBird.commonName)}" />
              <div class="nature-title-row">
                <div>
                  <h3 class="nature-title">${escapeHtml(activeBird.commonName)}</h3>
                  <div class="nature-sci">${escapeHtml(activeBird.scientificName)}</div>
                </div>
                <button type="button" class="btn ${isSpotted ? 'btn-primary' : 'btn-secondary'}" data-spot-bird="${activeBird.id}">
                  ${isSpotted ? 'Spotted! ✓' : 'Mark Spotted'}
                </button>
              </div>

              <div class="nature-audio-card">
                <button type="button" class="btn btn-primary" data-play-bird="${activeBird.id}">
                  ${isPlaying ? 'Stop Call ■' : 'Play Bird Song ▶'}
                </button>
                <div class="nature-mnemonic">
                  <strong>Call Mnemonic:</strong> ${escapeHtml(activeBird.mnemonic)}
                </div>
              </div>

              <div class="nature-meta-block">
                <strong>Field Marks to Spot:</strong>
                <ul>
                  ${activeBird.fieldMarks.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}
                </ul>
              </div>
              <p class="nature-habitat"><strong>Habitat:</strong> ${escapeHtml(activeBird.habitat)}</p>
            </div>
          </div>
        `;
      } else {
        const target = birdsData.find((b) => b.id === state.quizTargetId) || birdsData[0];
        const choices = state.quizChoices.map((id) => birdsData.find((b) => b.id === id)).filter(Boolean);
        const isSongQuiz = state.mode === 'song-quiz';
        const isPlaying = state.playingAudioId === target.id;

        contentHtml = `
          <div class="studio-card studio-card--center">
            <div class="quiz-stats"><span>Streak: <strong>${state.quizStreak}</strong></span></div>
            ${
              isSongQuiz
                ? `
                  <p class="quiz-prompt">Listen to the bird call, then tap the bird that sings it!</p>
                  <div class="btn-row" style="margin-bottom: 14px;">
                    <button type="button" class="btn btn-primary" data-play-bird="${target.id}">
                      ${isPlaying ? 'Stop Call ■' : 'Play Mystery Bird Song ▶'}
                    </button>
                    <button type="button" class="btn btn-secondary" data-action="new-quiz">Next Bird</button>
                  </div>
                  <p class="studio-caption">Hint: ${escapeHtml(target.mnemonic)}</p>
                `
                : `
                  <p class="quiz-prompt">Which bird is shown in this photograph?</p>
                  <img class="nature-quiz-photo" src="./${escapeHtml(target.image)}" alt="Mystery bird to identify" />
                  <div class="btn-row" style="margin: 10px 0 14px;">
                    <button type="button" class="btn btn-secondary" data-play-bird="${target.id}">
                      ${isPlaying ? 'Stop Call ■' : 'Audio Hint ▶'}
                    </button>
                    <button type="button" class="btn btn-secondary" data-action="new-quiz">Skip / Next</button>
                  </div>
                `
            }

            <div class="nature-quiz-grid">
              ${choices
                .map(
                  (c) => `
                  <button type="button" class="nature-quiz-choice" data-quiz-pick="${c.id}">
                    ${isSongQuiz ? `<img src="./${escapeHtml(c.image)}" alt="${escapeHtml(c.commonName)}" />` : ''}
                    <span>${escapeHtml(c.commonName)}</span>
                  </button>
                `
                )
                .join('')}
            </div>
            ${state.quizFeedback ? `<div class="quiz-feedback ${state.quizFeedback.startsWith('Yes') ? 'is-good' : 'is-try'}">${escapeHtml(state.quizFeedback)}</div>` : ''}
          </div>
        `;
      }
    } else {
      // Trees & Plants
      const filteredPlants = plantsData.filter(
        (p) => state.plantFilter === 'all' || p.category === state.plantFilter
      );
      const activePlant =
        filteredPlants.find((p) => p.id === state.selectedPlantId) ||
        filteredPlants[0] ||
        plantsData[0];

      if (state.mode === 'explore') {
        const isSpotted = spottedPlants.has(activePlant.id);
        contentHtml = `
          <div class="btn-row" style="margin-bottom: 12px;">
            <button type="button" class="pill-btn ${state.plantFilter === 'all' ? 'is-active' : ''}" data-pfilter="all">All (${plantsData.length})</button>
            <button type="button" class="pill-btn ${state.plantFilter === 'tree' ? 'is-active' : ''}" data-pfilter="tree">Trees (7)</button>
            <button type="button" class="pill-btn ${state.plantFilter === 'plant' ? 'is-active' : ''}" data-pfilter="plant">Plants &amp; Wildflowers (7)</button>
          </div>

          <div class="nature-layout">
            <div class="nature-gallery">
              ${filteredPlants
                .map((plant) => {
                  const sel = plant.id === activePlant.id;
                  const seen = spottedPlants.has(plant.id);
                  return `
                    <button type="button" class="nature-thumb ${sel ? 'is-active' : ''}" data-plant-id="${plant.id}">
                      <img src="./${escapeHtml(plant.image)}" alt="${escapeHtml(plant.commonName)}" loading="lazy" />
                      <span class="nature-thumb-name">${escapeHtml(plant.commonName)}</span>
                      ${seen ? '<span class="nature-spotted-dot" title="Spotted!">✓</span>' : ''}
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="studio-card nature-detail">
              <img class="nature-hero" src="./${escapeHtml(activePlant.image)}" alt="${escapeHtml(activePlant.commonName)}" />
              <div class="nature-title-row">
                <div>
                  <h3 class="nature-title">${escapeHtml(activePlant.commonName)}</h3>
                  <div class="nature-sci">${escapeHtml(activePlant.scientificName)} · ${activePlant.category === 'tree' ? 'Tree' : 'Plant / Wildflower'}</div>
                </div>
                <button type="button" class="btn ${isSpotted ? 'btn-primary' : 'btn-secondary'}" data-spot-plant="${activePlant.id}">
                  ${isSpotted ? 'Spotted! ✓' : 'Mark Spotted'}
                </button>
              </div>

              ${
                activePlant.safetyWarning
                  ? `<div class="nature-safety-banner">${escapeHtml(activePlant.safetyWarning)}</div>`
                  : ''
              }

              <div class="nature-meta-block">
                <strong>Identification Clues:</strong>
                <ul>
                  ${activePlant.clues.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
                </ul>
              </div>
              <p class="nature-habitat"><strong>Did You Know?</strong> ${escapeHtml(activePlant.funFact)}</p>
            </div>
          </div>
        `;
      } else {
        const target = plantsData.find((p) => p.id === state.quizTargetId) || plantsData[0];
        const choices = state.quizChoices.map((id) => plantsData.find((p) => p.id === id)).filter(Boolean);

        contentHtml = `
          <div class="studio-card studio-card--center">
            <div class="quiz-stats"><span>Streak: <strong>${state.quizStreak}</strong></span></div>
            <p class="quiz-prompt">Which tree or plant is shown in this photograph?</p>
            <img class="nature-quiz-photo" src="./${escapeHtml(target.image)}" alt="Mystery plant to identify" />
            <div class="btn-row" style="margin: 10px 0 14px;">
              <button type="button" class="btn btn-secondary" data-action="new-quiz">Skip / Next</button>
            </div>
            <div class="nature-quiz-grid">
              ${choices
                .map(
                  (c) => `
                  <button type="button" class="nature-quiz-choice" data-quiz-pick="${c.id}">
                    <span>${escapeHtml(c.commonName)}</span>
                  </button>
                `
                )
                .join('')}
            </div>
            ${state.quizFeedback ? `<div class="quiz-feedback ${state.quizFeedback.startsWith('Yes') ? 'is-good' : 'is-try'}">${escapeHtml(state.quizFeedback)}</div>` : ''}
          </div>
        `;
      }
    }

    const modeTabs =
      state.domain === 'birds'
        ? `
          <div class="segmented segmented--3" role="group" aria-label="Bird Activity">
            <button type="button" class="segmented-btn ${state.mode === 'explore' ? 'is-active' : ''}" data-mode="explore">Field Guide</button>
            <button type="button" class="segmented-btn ${state.mode === 'song-quiz' ? 'is-active' : ''}" data-mode="song-quiz">Name That Song</button>
            <button type="button" class="segmented-btn ${state.mode === 'photo-quiz' ? 'is-active' : ''}" data-mode="photo-quiz">Sight ID Quiz</button>
          </div>
        `
        : `
          <div class="segmented" role="group" aria-label="Plant Activity">
            <button type="button" class="segmented-btn ${state.mode === 'explore' ? 'is-active' : ''}" data-mode="explore">Field Guide</button>
            <button type="button" class="segmented-btn ${state.mode !== 'explore' ? 'is-active' : ''}" data-mode="photo-quiz">Visual ID Quiz</button>
          </div>
        `;

    const creditsDrawer = state.showCredits
      ? `
        <div class="credits-drawer">
          <h4>Media Credits &amp; Open Licenses (Wikimedia Commons)</h4>
          <div class="credits-list">
            ${(state.domain === 'birds' ? birdsData : plantsData)
              .map(
                (item) => `
                <div class="credit-row">
                  <strong>${escapeHtml(item.commonName)}</strong>: Photo by ${escapeHtml(item.imageCredit)} (${escapeHtml(item.imageLicense)})${
                    item.audioCredit ? ` · Audio by ${escapeHtml(item.audioCredit)} (${escapeHtml(item.audioLicense)})` : ''
                  }
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    container.innerHTML = `
      <div class="studio-toolbar">
        <div class="studio-toolbar-left">
          <div class="segmented" role="group" aria-label="Nature Category">
            <button type="button" class="segmented-btn ${state.domain === 'birds' ? 'is-active' : ''}" data-domain="birds">Birds &amp; Songs (16)</button>
            <button type="button" class="segmented-btn ${state.domain === 'plants' ? 'is-active' : ''}" data-domain="plants">Trees &amp; Plants (14)</button>
          </div>
          ${modeTabs}
        </div>

        <div class="studio-toolbar-actions">
          <button type="button" class="btn btn-secondary" data-action="preview-print">Preview Field Checklist</button>
          <button type="button" class="btn btn-primary" data-action="print-sheet">Print Nature Checklist</button>
        </div>
      </div>

      ${contentHtml}

      <div class="credits-footer">
        <button type="button" class="pill-btn" data-action="toggle-credits">
          ${state.showCredits ? 'Hide Media Credits' : 'Show Media Credits & Licenses'}
        </button>
        ${creditsDrawer}
      </div>
    `;
  };

  renderBody();

  container.onclick = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const domainBtn = target.closest('[data-domain]');
    if (domainBtn instanceof HTMLElement) {
      stopAllAudio();
      state.playingAudioId = null;
      state.domain = domainBtn.dataset.domain === 'plants' ? 'plants' : 'birds';
      if (state.domain === 'plants' && state.mode === 'song-quiz') state.mode = 'explore';
      buildQuizRound(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const modeBtn = target.closest('[data-mode]');
    if (modeBtn instanceof HTMLElement) {
      stopAllAudio();
      state.playingAudioId = null;
      state.mode = modeBtn.dataset.mode;
      if (state.mode !== 'explore') buildQuizRound(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const pfilterBtn = target.closest('[data-pfilter]');
    if (pfilterBtn instanceof HTMLElement) {
      state.plantFilter = pfilterBtn.dataset.pfilter;
      renderBody();
      context.onStateChange();
      return;
    }

    const birdBtn = target.closest('[data-bird-id]');
    if (birdBtn instanceof HTMLElement) {
      stopAllAudio();
      state.playingAudioId = null;
      state.selectedBirdId = birdBtn.dataset.birdId;
      renderBody();
      context.onStateChange();
      return;
    }

    const plantBtn = target.closest('[data-plant-id]');
    if (plantBtn instanceof HTMLElement) {
      state.selectedPlantId = plantBtn.dataset.plantId;
      renderBody();
      context.onStateChange();
      return;
    }

    const playBtn = target.closest('[data-play-bird]');
    if (playBtn instanceof HTMLElement) {
      const birdId = playBtn.dataset.playBird;
      if (state.playingAudioId === birdId) {
        stopAllAudio();
        state.playingAudioId = null;
        renderBody();
        return;
      }
      const bird = birdsData.find((b) => b.id === birdId);
      if (bird) {
        playAudioClip(bird.audio, {
          onStart: () => {
            state.playingAudioId = birdId;
            renderBody();
          },
          onEnd: () => {
            if (state.playingAudioId === birdId) {
              state.playingAudioId = null;
              renderBody();
            }
          }
        });
      }
      return;
    }

    const spotBirdBtn = target.closest('[data-spot-bird]');
    if (spotBirdBtn instanceof HTMLElement) {
      const id = spotBirdBtn.dataset.spotBird;
      const set = new Set(context.profile.data.spottedBirds || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      context.profile.data.spottedBirds = [...set];
      renderBody();
      context.onStateChange();
      return;
    }

    const spotPlantBtn = target.closest('[data-spot-plant]');
    if (spotPlantBtn instanceof HTMLElement) {
      const id = spotPlantBtn.dataset.spotPlant;
      const set = new Set(context.profile.data.spottedPlants || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      context.profile.data.spottedPlants = [...set];
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="new-quiz"]')) {
      stopAllAudio();
      state.playingAudioId = null;
      buildQuizRound(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const pickBtn = target.closest('[data-quiz-pick]');
    if (pickBtn instanceof HTMLElement) {
      const pickedId = pickBtn.dataset.quizPick;
      const pool = state.domain === 'birds' ? birdsData : plantsData;
      const goal = pool.find((x) => x.id === state.quizTargetId);
      if (pickedId === state.quizTargetId) {
        state.quizStreak += 1;
        state.quizFeedback = `Yes! That is the ${goal?.commonName}.`;
        renderBody();
        setTimeout(() => {
          stopAllAudio();
          state.playingAudioId = null;
          buildQuizRound(state);
          renderBody();
        }, 1050);
      } else {
        state.quizStreak = 0;
        const picked = pool.find((x) => x.id === pickedId);
        state.quizFeedback = `That's ${picked?.commonName} — try another!`;
        renderBody();
      }
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="toggle-credits"]')) {
      state.showCredits = !state.showCredits;
      renderBody();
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
 * Render printable Nature Walk Checklist & Scavenger Hunt sheet.
 */
export function renderPrintSheets(state, profile) {
  const isBirds = state.domain === 'birds';
  const items = isBirds ? birdsData : plantsData;
  const rowsPerPage = 8;
  const pages = [];

  for (let i = 0; i < items.length; i += rowsPerPage) {
    const slice = items.slice(i, i + rowsPerPage);
    pages.push(`
      <section class="sheet-page">
        ${renderSheetHeader({
          title: isBirds ? 'Backyard Bird Walk Checklist' : 'Trees & Plants Nature Scavenger Hunt',
          subtitle: 'Check off each species you spot and note where you found it',
          showNameDate: i === 0,
          studentName: profile?.name || ''
        })}
        <table class="tracker-table nature-print-table">
          <thead>
            <tr>
              <th style="width: 7%; text-align: center;">Seen</th>
              <th style="width: 14%;">Photo</th>
              <th style="width: 49%;">Species &amp; Key Clues</th>
              <th style="width: 30%;">Where / Date Spotted</th>
            </tr>
          </thead>
          <tbody>
            ${slice
              .map((item) => {
                const clueText = isBirds ? item.fieldMarks[0] : item.clues[0];
                return `
                  <tr class="nature-print-row">
                    <td class="cl-box-cell"><span class="cl-checkbox" aria-hidden="true"></span></td>
                    <td class="nature-print-thumb-cell">
                      <img class="nature-print-thumb" src="./${escapeHtml(item.image)}" alt="${escapeHtml(item.commonName)}" />
                    </td>
                    <td>
                      <div class="nature-print-name">${escapeHtml(item.commonName)}</div>
                      <div class="nature-print-sci">${escapeHtml(item.scientificName)}</div>
                      <div class="nature-print-clue">${escapeHtml(clueText)}</div>
                    </td>
                    <td></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </section>
    `);
  }

  return pages.join('');
}
