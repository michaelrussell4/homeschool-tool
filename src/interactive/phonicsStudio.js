import { escapeHtml } from '../utils/dom.js';
import { playAudioClip, speakText } from '../utils/speech.js';
import { createRng, randInt } from '../utils/prng.js';
import phonicsData from '../data/phonics.json';
import {
  SIGHT_WORD_LISTS,
  parseCustomCards,
  renderSheets as renderFlashcardSheets
} from '../generators/printableFlashcards.js';

const CVC_FAMILIES = [
  { id: 'at', label: '-at', words: ['bat', 'cat', 'hat', 'mat', 'pat', 'rat', 'sat'] },
  { id: 'an', label: '-an', words: ['can', 'fan', 'man', 'pan', 'ran', 'tan', 'van'] },
  { id: 'en', label: '-en', words: ['den', 'hen', 'men', 'pen', 'ten'] },
  { id: 'ig', label: '-ig', words: ['big', 'dig', 'fig', 'pig', 'wig'] },
  { id: 'op', label: '-op', words: ['hop', 'mop', 'pop', 'top'] },
  { id: 'ug', label: '-ug', words: ['bug', 'dug', 'hug', 'jug', 'mug', 'rug'] }
];

export function createDefaultState() {
  return {
    subMode: 'alphabet', // 'alphabet' | 'cvc' | 'flashcards'
    letterIndex: 0,
    quizActive: false,
    quizShowPictures: false,
    quizTargetIdx: 0,
    quizChoices: [],
    quizStreak: 0,
    quizFeedback: '',
    cvcFamily: 'at',
    cvcWordIdx: 0,
    cvcBlendingStep: -1,
    deckSource: 'sight-words', // 'sight-words' | 'phonics' | 'custom'
    sightLevel: 'pre-primer',
    cardIdx: 0,
    flipped: false,
    speechRate: 0.9,
    printPerPage: 6,
    printDuplex: true
  };
}

function speakLetterPhrase(card, rate = 0.9) {
  const phrase =
    card.matchPosition === 'end'
      ? `${card.upper}, as in ${card.word}`
      : `${card.upper} is for ${card.word}`;
  speakText(phrase, { rate });
}

function speakAnchorWord(card, rate = 0.9) {
  if (card.wordAudio) {
    playAudioClip(card.wordAudio, {
      onError: () => speakText(card.word, { rate })
    });
  } else {
    speakText(card.word, { rate });
  }
}

let phonicsQuizCounter = 0;

function buildLetterQuizRound(state) {
  phonicsQuizCounter += 1;
  const rng = createRng(`${Date.now()}-${phonicsQuizCounter}-${state.quizStreak}`);
  const prevIdx = state.quizChoices.length > 0 ? state.quizTargetIdx : -1;
  const candidates = phonicsData
    .map((_, idx) => idx)
    .filter((idx) => phonicsData.length <= 1 || idx !== prevIdx);
  const targetIdx = candidates[randInt(rng, 0, candidates.length - 1)];
  const used = new Set([targetIdx]);
  const choices = [targetIdx];
  while (choices.length < 4) {
    const idx = randInt(rng, 0, phonicsData.length - 1);
    if (!used.has(idx)) {
      used.add(idx);
      choices.push(idx);
    }
  }
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  state.quizTargetIdx = targetIdx;
  state.quizChoices = choices;
  state.quizFeedback = '';
}

function highlightMatchLetter(word, letter, matchPosition) {
  const lower = word.toLowerCase();
  const idx = matchPosition === 'end' ? lower.lastIndexOf(letter) : lower.indexOf(letter);
  if (idx === -1) return escapeHtml(word);
  return (
    escapeHtml(word.slice(0, idx)) +
    `<span class="phonics-hl">${escapeHtml(word.slice(idx, idx + 1))}</span>` +
    escapeHtml(word.slice(idx + 1))
  );
}

function getFlashcardDeck(state, profile) {
  if (state.deckSource === 'phonics') {
    return phonicsData.map((c) => ({
      id: `ph-${c.letter}`,
      front: `${c.upper}${c.letter}`,
      back: `${c.word} — ${c.phoneme}`,
      image: c.image,
      speakFront: c.word,
      speakBack: `${c.word}. ${c.phoneme}`
    }));
  }
  if (state.deckSource === 'custom') {
    return parseCustomCards(profile.data.customFlashcards || '').map((c, idx) => ({
      id: `cu-${idx}-${c.front.toLowerCase()}`,
      front: c.front,
      back: c.back || '(Custom study card)',
      speakFront: c.front,
      speakBack: c.back || c.front
    }));
  }
  const list = SIGHT_WORD_LISTS[state.sightLevel] || SIGHT_WORD_LISTS['pre-primer'];
  return list.words.map((word) => ({
    id: `sw-${state.sightLevel}-${word}`,
    front: word,
    back: `Sight word (${list.label})`,
    speakFront: word,
    speakBack: word
  }));
}

/**
 * Render Interactive Phonics & Read-Along Studio.
 */
export function renderInteractive(container, state, context) {
  if (state.quizChoices.length === 0) {
    buildLetterQuizRound(state);
  }

  const renderBody = () => {
    let bodyHtml = '';

    if (state.subMode === 'alphabet') {
      const card = phonicsData[state.letterIndex] || phonicsData[0];
      const phraseLabel =
        card.matchPosition === 'end'
          ? `Hear "${card.upper} as in ${card.word}"`
          : `Hear "${card.upper} is for ${card.word}"`;

      bodyHtml = `
        <div class="alphabet-strip" role="navigation" aria-label="A to Z Letters">
          ${phonicsData
            .map(
              (item, idx) => `
              <button
                type="button"
                class="alpha-pill ${item.isVowel ? 'is-vowel' : ''} ${idx === state.letterIndex ? 'is-active' : ''}"
                data-letter-idx="${idx}"
              >${item.upper}</button>
            `
            )
            .join('')}
        </div>

        <div class="btn-row" style="margin-bottom: 14px;">
          <button type="button" class="btn ${!state.quizActive ? 'btn-primary' : 'btn-secondary'}" data-alpha-view="explore">Explore A–Z</button>
          <button type="button" class="btn ${state.quizActive ? 'btn-primary' : 'btn-secondary'}" data-alpha-view="quiz">Word &amp; Letter Quiz</button>
        </div>

        ${
          !state.quizActive
            ? `
              <div class="phonics-card">
                <div class="phonics-visual">
                  <img class="phonics-photo" src="./${escapeHtml(card.image)}" alt="${escapeHtml(card.word)}" />
                </div>
                <div class="phonics-info">
                  <div class="phonics-badges">
                    <span class="badge-pill ${card.isVowel ? 'badge-pill--vowel' : ''}">${card.isVowel ? 'Vowel' : 'Consonant'}</span>
                    ${card.matchPosition === 'end' ? '<span class="badge-pill">Ending Sound</span>' : ''}
                  </div>
                  <div class="phonics-big-letter">${escapeHtml(card.upper)} ${escapeHtml(card.letter)}</div>
                  <div class="phonics-word">${highlightMatchLetter(card.word, card.letter, card.matchPosition)}</div>
                  <div class="phonics-cue">Sound: ${escapeHtml(card.phoneme)}</div>
                  <div class="btn-row" style="margin-top: 14px;">
                    <button type="button" class="btn btn-primary" data-action="hear-word">Hear "${escapeHtml(card.word)}" ▶</button>
                    <button type="button" class="btn btn-secondary" data-action="hear-phrase">${escapeHtml(phraseLabel)}</button>
                  </div>
                  <div class="btn-row" style="margin-top: 12px;">
                    <button type="button" class="btn btn-secondary" data-letter-nav="-1">← Previous</button>
                    <button type="button" class="btn btn-secondary" data-letter-nav="1">Next →</button>
                  </div>
                </div>
              </div>
            `
            : `
              <div class="studio-card studio-card--center">
                <div class="quiz-stats"><span>Streak: <strong>${state.quizStreak}</strong></span></div>
                <p class="quiz-prompt">Tap <strong>Play Word</strong>, listen to the word, and pick its matching letter!</p>
                <div class="btn-row" style="margin-bottom: 14px;">
                  <button type="button" class="btn btn-primary" data-action="quiz-play">Play Word ▶</button>
                  <button type="button" class="btn btn-secondary" data-action="quiz-new">New Question</button>
                  <label class="control-check">
                    <input type="checkbox" data-field="quizShowPictures" ${state.quizShowPictures ? 'checked' : ''} />
                    <span>Show picture hints</span>
                  </label>
                </div>
                <div class="phonics-quiz-grid">
                  ${state.quizChoices
                    .map((idx) => {
                      const c = phonicsData[idx];
                      return `
                        <button type="button" class="phonics-quiz-card" data-quiz-pick="${idx}">
                          <span class="phonics-quiz-letter">${escapeHtml(c.upper)}${escapeHtml(c.letter)}</span>
                          ${
                            state.quizShowPictures
                              ? `<img src="./${escapeHtml(c.image)}" alt="${escapeHtml(c.word)}" />
                                 <span class="phonics-quiz-word">${escapeHtml(c.word)}</span>`
                              : ''
                          }
                        </button>
                      `;
                    })
                    .join('')}
                </div>
                ${state.quizFeedback ? `<div class="quiz-feedback ${state.quizFeedback.startsWith('Great') ? 'is-good' : 'is-try'}">${escapeHtml(state.quizFeedback)}</div>` : ''}
              </div>
            `
        }
      `;
    } else if (state.subMode === 'cvc') {
      const fam = CVC_FAMILIES.find((f) => f.id === state.cvcFamily) || CVC_FAMILIES[0];
      if (state.cvcWordIdx >= fam.words.length) state.cvcWordIdx = 0;
      const word = fam.words[state.cvcWordIdx];
      const letters = word.split('');

      bodyHtml = `
        <div class="studio-card studio-card--center">
          <div class="btn-row" style="margin-bottom: 14px;">
            ${CVC_FAMILIES.map(
              (f) => `
              <button type="button" class="pill-btn ${f.id === fam.id ? 'is-active' : ''}" data-cvc-fam="${f.id}">
                ${escapeHtml(f.label)}
              </button>
            `
            ).join('')}
          </div>

          <div class="cvc-word-pills">
            ${fam.words
              .map(
                (w, idx) => `
                <button type="button" class="pill-btn ${idx === state.cvcWordIdx ? 'is-active' : ''}" data-cvc-word="${idx}">
                  ${escapeHtml(w)}
                </button>
              `
              )
              .join('')}
          </div>

          <div class="cvc-tiles">
            ${letters
              .map(
                (ch, idx) => `
                <button
                  type="button"
                  class="cvc-tile ${idx === 1 ? 'is-vowel' : ''} ${state.cvcBlendingStep === idx ? 'is-lit' : ''}"
                  data-cvc-tile="${idx}"
                >
                  ${escapeHtml(ch)}
                </button>
              `
              )
              .join('')}
          </div>

          <div class="btn-row">
            <button type="button" class="btn btn-primary" data-action="cvc-blend">Blend Word → "${escapeHtml(word)}"</button>
            <button type="button" class="btn btn-secondary" data-action="cvc-next">Next Word</button>
          </div>
          <p class="studio-caption">Tap a tile to hear its letter, then tap Blend Word to read the whole word aloud.</p>
        </div>
      `;
    } else {
      // Read-Along Flashcards
      const deck = getFlashcardDeck(state, context.profile);
      if (state.cardIdx >= deck.length) state.cardIdx = 0;
      const card = deck[state.cardIdx];
      const mastered = new Set(context.profile.data.masteredFlashcards || []);
      const masteredCount = deck.filter((c) => mastered.has(c.id)).length;

      bodyHtml = `
        <div class="studio-grid">
          <div class="studio-card studio-card--center">
            <div class="btn-row" style="margin-bottom: 12px;">
              <select class="control-select" style="max-width: 210px;" data-field="deckSource">
                <option value="sight-words" ${state.deckSource === 'sight-words' ? 'selected' : ''}>Dolch Sight Words</option>
                <option value="phonics" ${state.deckSource === 'phonics' ? 'selected' : ''}>A–Z Phonics Cards</option>
                <option value="custom" ${state.deckSource === 'custom' ? 'selected' : ''}>Child's Custom Deck</option>
              </select>
              ${
                state.deckSource === 'sight-words'
                  ? `
                    <select class="control-select" style="max-width: 190px;" data-field="sightLevel">
                      ${Object.entries(SIGHT_WORD_LISTS)
                        .map(
                          ([id, info]) =>
                            `<option value="${id}" ${state.sightLevel === id ? 'selected' : ''}>${escapeHtml(info.label)}</option>`
                        )
                        .join('')}
                    </select>
                  `
                  : ''
              }
            </div>

            ${
              !card
                ? '<p>Add custom cards on the right (<code>Front | Back</code>) to practice.</p>'
                : `
                  <div class="spell-header-row" style="width: 100%;">
                    <span>Card ${state.cardIdx + 1} of ${deck.length}</span>
                    <span>${masteredCount} / ${deck.length} mastered</span>
                  </div>

                  <button type="button" class="flip-card ${state.flipped ? 'is-flipped' : ''}" data-action="flip-card">
                    ${
                      !state.flipped
                        ? `
                          <span class="flip-card-side">FRONT · Tap to flip</span>
                          ${card.image ? `<img class="flip-card-img" src="./${escapeHtml(card.image)}" alt="${escapeHtml(card.front)}" />` : ''}
                          <span class="flip-card-main">${escapeHtml(card.front)}</span>
                        `
                        : `
                          <span class="flip-card-side">BACK · Tap to flip</span>
                          <span class="flip-card-back">${escapeHtml(card.back)}</span>
                        `
                    }
                  </button>

                  <div class="btn-row" style="margin-top: 14px;">
                    <button type="button" class="btn btn-primary" data-action="read-card">Read Aloud</button>
                    <button type="button" class="btn btn-secondary" data-card-nav="-1">← Prev</button>
                    <button type="button" class="btn btn-secondary" data-card-nav="1">Next →</button>
                    <button type="button" class="btn btn-secondary" data-action="toggle-card-mastered">
                      ${mastered.has(card.id) ? 'Mastered ✓' : 'Mark Mastered'}
                    </button>
                  </div>

                  <div class="btn-row" style="margin-top: 10px;">
                    <span class="sidebar-hint">Speech speed:</span>
                    <div class="segmented segmented--compact">
                      <button type="button" class="segmented-btn ${state.speechRate < 0.8 ? 'is-active' : ''}" data-rate="0.7">Slow</button>
                      <button type="button" class="segmented-btn ${state.speechRate >= 0.8 ? 'is-active' : ''}" data-rate="0.9">Normal</button>
                    </div>
                  </div>
                `
            }
          </div>

          <div class="studio-card">
            <h3 class="card-heading">Custom Deck &amp; Print Settings</h3>
            <div class="control-group">
              <label class="control-label" for="ph-custom">Custom Cards for ${escapeHtml(context.profile.name)} (<code>Front | Back</code>)</label>
              <textarea
                id="ph-custom"
                class="control-textarea"
                rows="7"
                data-custom-cards
              >${escapeHtml(context.profile.data.customFlashcards || '')}</textarea>
            </div>
            <div class="control-group">
              <label class="control-label" for="ph-perpage">Printable Layout</label>
              <select id="ph-perpage" class="control-select" data-field="printPerPage">
                <option value="6" ${state.printPerPage === 6 ? 'selected' : ''}>6-Up Large Cards</option>
                <option value="9" ${state.printPerPage === 9 ? 'selected' : ''}>9-Up Compact Cards</option>
              </select>
            </div>
            <label class="control-check">
              <input type="checkbox" data-field="printDuplex" ${state.printDuplex ? 'checked' : ''} />
              <span>Include mirrored Back pages for double-sided print</span>
            </label>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="studio-toolbar">
        <div class="segmented segmented--3" role="group" aria-label="Phonics Mode">
          <button type="button" class="segmented-btn ${state.subMode === 'alphabet' ? 'is-active' : ''}" data-submode="alphabet">A–Z Letter Sounds</button>
          <button type="button" class="segmented-btn ${state.subMode === 'cvc' ? 'is-active' : ''}" data-submode="cvc">CVC Word Blender</button>
          <button type="button" class="segmented-btn ${state.subMode === 'flashcards' ? 'is-active' : ''}" data-submode="flashcards">Read-Along Deck</button>
        </div>

        <div class="studio-toolbar-actions">
          <button type="button" class="btn btn-secondary" data-action="preview-print">Preview Cut-Out Cards</button>
          <button type="button" class="btn btn-primary" data-action="print-sheet">Print Flashcards</button>
        </div>
      </div>

      ${bodyHtml}
    `;
  };

  renderBody();

  container.oninput = (event) => {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement && target.dataset.customCards !== undefined) {
      context.profile.data.customFlashcards = target.value;
      context.onStateChange();
    }
  };

  container.onchange = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const field = target.dataset.field;
    if (field === 'deckSource') {
      state.deckSource = target.value;
      state.cardIdx = 0;
      state.flipped = false;
      renderBody();
    } else if (field === 'sightLevel') {
      state.sightLevel = target.value;
      state.cardIdx = 0;
      state.flipped = false;
      renderBody();
    } else if (field === 'printPerPage') {
      state.printPerPage = Number(target.value) === 9 ? 9 : 6;
    } else if (field === 'printDuplex') {
      state.printDuplex = target.checked;
    } else if (field === 'quizShowPictures') {
      state.quizShowPictures = target.checked;
      renderBody();
    }
    context.onStateChange();
  };

  container.onclick = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const subBtn = target.closest('[data-submode]');
    if (subBtn instanceof HTMLElement) {
      state.subMode = subBtn.dataset.submode;
      renderBody();
      context.onStateChange();
      return;
    }

    const alphaIdxBtn = target.closest('[data-letter-idx]');
    if (alphaIdxBtn instanceof HTMLElement) {
      state.letterIndex = Number(alphaIdxBtn.dataset.letterIdx) || 0;
      state.quizActive = false;
      renderBody();
      context.onStateChange();
      return;
    }

    const alphaViewBtn = target.closest('[data-alpha-view]');
    if (alphaViewBtn instanceof HTMLElement) {
      state.quizActive = alphaViewBtn.dataset.alphaView === 'quiz';
      if (state.quizActive) {
        buildLetterQuizRound(state);
      }
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="hear-phrase"]')) {
      speakLetterPhrase(phonicsData[state.letterIndex]);
      return;
    }

    if (target.closest('[data-action="hear-word"]')) {
      speakAnchorWord(phonicsData[state.letterIndex]);
      return;
    }

    const letterNav = target.closest('[data-letter-nav]');
    if (letterNav instanceof HTMLElement) {
      const delta = Number(letterNav.dataset.letterNav) || 1;
      state.letterIndex = (state.letterIndex + delta + phonicsData.length) % phonicsData.length;
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="quiz-play"]')) {
      speakAnchorWord(phonicsData[state.quizTargetIdx]);
      return;
    }

    if (target.closest('[data-action="quiz-new"]')) {
      buildLetterQuizRound(state);
      renderBody();
      context.onStateChange();
      return;
    }

    const quizPick = target.closest('[data-quiz-pick]');
    if (quizPick instanceof HTMLElement) {
      const idx = Number(quizPick.dataset.quizPick);
      const goal = phonicsData[state.quizTargetIdx];
      if (idx === state.quizTargetIdx) {
        state.quizStreak += 1;
        state.quizFeedback = `Great job! "${goal.word}" matches ${goal.upper}${goal.letter} (${goal.phoneme}).`;
        renderBody();
        setTimeout(() => {
          buildLetterQuizRound(state);
          renderBody();
        }, 1100);
      } else {
        state.quizStreak = 0;
        const picked = phonicsData[idx];
        state.quizFeedback = `That's ${picked.upper} (${picked.word}). Tap Play Word and try again!`;
        renderBody();
      }
      context.onStateChange();
      return;
    }

    // CVC Word Blender
    const cvcFamBtn = target.closest('[data-cvc-fam]');
    if (cvcFamBtn instanceof HTMLElement) {
      state.cvcFamily = cvcFamBtn.dataset.cvcFam;
      state.cvcWordIdx = 0;
      state.cvcBlendingStep = -1;
      renderBody();
      context.onStateChange();
      return;
    }

    const cvcWordBtn = target.closest('[data-cvc-word]');
    if (cvcWordBtn instanceof HTMLElement) {
      state.cvcWordIdx = Number(cvcWordBtn.dataset.cvcWord) || 0;
      state.cvcBlendingStep = -1;
      renderBody();
      context.onStateChange();
      return;
    }

    const cvcTileBtn = target.closest('[data-cvc-tile]');
    if (cvcTileBtn instanceof HTMLElement) {
      const fam = CVC_FAMILIES.find((f) => f.id === state.cvcFamily) || CVC_FAMILIES[0];
      const word = fam.words[state.cvcWordIdx] || fam.words[0];
      const idx = Number(cvcTileBtn.dataset.cvcTile);
      const ch = word[idx];
      if (ch) speakText(ch, { rate: 0.9 });
      return;
    }

    if (target.closest('[data-action="cvc-blend"]')) {
      const fam = CVC_FAMILIES.find((f) => f.id === state.cvcFamily) || CVC_FAMILIES[0];
      const word = fam.words[state.cvcWordIdx] || fam.words[0];
      [0, 1, 2].forEach((step) => {
        setTimeout(() => {
          state.cvcBlendingStep = step;
          renderBody();
        }, step * 260);
      });
      setTimeout(() => {
        state.cvcBlendingStep = -1;
        renderBody();
        speakText(word, { rate: 0.88 });
      }, 840);
      return;
    }

    if (target.closest('[data-action="cvc-next"]')) {
      const fam = CVC_FAMILIES.find((f) => f.id === state.cvcFamily) || CVC_FAMILIES[0];
      state.cvcWordIdx = (state.cvcWordIdx + 1) % fam.words.length;
      state.cvcBlendingStep = -1;
      renderBody();
      context.onStateChange();
      return;
    }

    // Flashcard deck actions
    if (target.closest('[data-action="flip-card"]')) {
      state.flipped = !state.flipped;
      renderBody();
      context.onStateChange();
      return;
    }

    if (target.closest('[data-action="read-card"]')) {
      const deck = getFlashcardDeck(state, context.profile);
      const card = deck[state.cardIdx];
      if (card) speakText(state.flipped ? card.speakBack : card.speakFront, { rate: state.speechRate });
      return;
    }

    const cardNav = target.closest('[data-card-nav]');
    if (cardNav instanceof HTMLElement) {
      const deck = getFlashcardDeck(state, context.profile);
      if (deck.length > 0) {
        const delta = Number(cardNav.dataset.cardNav) || 1;
        state.cardIdx = (state.cardIdx + delta + deck.length) % deck.length;
        state.flipped = false;
        renderBody();
        context.onStateChange();
      }
      return;
    }

    if (target.closest('[data-action="toggle-card-mastered"]')) {
      const deck = getFlashcardDeck(state, context.profile);
      const card = deck[state.cardIdx];
      if (card) {
        const set = new Set(context.profile.data.masteredFlashcards || []);
        if (set.has(card.id)) set.delete(card.id);
        else set.add(card.id);
        context.profile.data.masteredFlashcards = [...set];
        renderBody();
        context.onStateChange();
      }
      return;
    }

    const rateBtn = target.closest('[data-rate]');
    if (rateBtn instanceof HTMLElement) {
      state.speechRate = Number(rateBtn.dataset.rate) || 0.9;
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
 * Render printable US Letter cut-out flashcards for the active Phonics / Read-Along deck.
 */
export function renderPrintSheets(state, profile) {
  const deckId =
    state.subMode === 'flashcards' && state.deckSource !== 'phonics'
      ? state.deckSource
      : 'phonics';

  return renderFlashcardSheets({
    deckId,
    sightLevel: state.sightLevel || 'pre-primer',
    cardsPerPage: state.printPerPage || 6,
    showCutLines: true,
    includeBacks: Boolean(state.printDuplex),
    customText: profile?.data?.customFlashcards || ''
  });
}
