import { escapeHtml } from '../utils/dom.js';
import birdsData from '../data/birds.json';
import plantsData from '../data/plants.json';
import phonicsData from '../data/phonics.json';

export const SIGHT_WORD_LISTS = {
  'pre-primer': {
    label: 'Dolch Pre-Primer',
    words: [
      'a', 'and', 'away', 'big', 'blue', 'can', 'come', 'down', 'find', 'for',
      'funny', 'go', 'help', 'here', 'in', 'is', 'it', 'jump', 'little', 'look',
      'make', 'me', 'my', 'not', 'one', 'play', 'red', 'run', 'said', 'see',
      'the', 'three', 'to', 'two', 'up', 'we', 'where', 'yellow', 'you'
    ]
  },
  primer: {
    label: 'Dolch Primer',
    words: [
      'all', 'am', 'are', 'at', 'ate', 'be', 'black', 'brown', 'but', 'came',
      'did', 'do', 'eat', 'four', 'get', 'good', 'have', 'he', 'into', 'like',
      'must', 'new', 'no', 'now', 'on', 'our', 'out', 'please', 'pretty', 'ran',
      'ride', 'saw', 'say', 'she', 'so', 'soon', 'that', 'there', 'they', 'this',
      'too', 'under', 'want', 'was', 'well', 'went', 'what', 'white', 'who', 'will',
      'with', 'yes'
    ]
  },
  'grade-1': {
    label: 'Dolch Grade 1',
    words: [
      'after', 'again', 'an', 'any', 'as', 'ask', 'by', 'could', 'every', 'fly',
      'from', 'give', 'going', 'had', 'has', 'her', 'him', 'his', 'how', 'just',
      'know', 'let', 'live', 'may', 'of', 'old', 'once', 'open', 'over', 'put',
      'round', 'some', 'stop', 'take', 'thank', 'them', 'then', 'think', 'walk',
      'were', 'when'
    ]
  }
};

/**
 * Create default state for Printable Flashcards generator.
 */
export function createDefaultState() {
  return {
    deckId: 'phonics',
    sightLevel: 'pre-primer',
    cardsPerPage: 6,
    showCutLines: true,
    includeBacks: true,
    customText:
      'photosynthesis | How plants turn sunlight into food\nperimeter | Distance around the outside of a shape\nevaporation | Liquid water turning into water vapor\nfraction | Equal parts of a whole'
  };
}

/**
 * Parse `Front | Back` flashcard lines.
 * @param {string} text
 * @returns {{ front: string, back: string }[]}
 */
export function parseCustomCards(text) {
  return String(text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|');
      return {
        front: (parts[0] || '').trim(),
        back: parts.slice(1).join('|').trim()
      };
    })
    .filter((card) => card.front.length > 0);
}

/**
 * Mirror each row's column order (padding incomplete trailing rows with null)
 * so double-sided "flip on long edge" printing aligns backs directly behind fronts.
 * @template T
 * @param {readonly T[]} pageItems
 * @param {number} cols
 * @returns {(T | null)[]}
 */
export function mirrorRowsForDuplex(pageItems, cols) {
  const safeCols = Math.max(1, cols);
  const mirrored = [];
  for (let i = 0; i < pageItems.length; i += safeCols) {
    const row = pageItems.slice(i, i + safeCols);
    while (row.length < safeCols) {
      row.push(null);
    }
    row.reverse();
    mirrored.push(...row);
  }
  return mirrored;
}

/**
 * Build normalized flashcard objects for any deck source.
 */
export function buildDeckCards({ deckId, sightLevel = 'pre-primer', customText = '' }) {
  if (deckId === 'birds') {
    return birdsData.map((bird) => ({
      id: bird.id,
      frontBadge: 'Bird ID',
      frontTitle: bird.commonName,
      frontImage: bird.image,
      backTitle: bird.commonName,
      backSub: bird.scientificName,
      backBody: `Call: ${bird.mnemonic}`,
      backBullets: bird.fieldMarks.slice(0, 2)
    }));
  }

  if (deckId === 'plants') {
    return plantsData.map((plant) => ({
      id: plant.id,
      frontBadge: plant.category === 'tree' ? 'Tree' : 'Plant',
      frontTitle: plant.commonName,
      frontImage: plant.image,
      backTitle: plant.commonName,
      backSub: plant.scientificName,
      backBody: plant.safetyWarning || plant.funFact,
      backBullets: plant.clues.slice(0, 2)
    }));
  }

  if (deckId === 'sight-words') {
    const list = SIGHT_WORD_LISTS[sightLevel] || SIGHT_WORD_LISTS['pre-primer'];
    return list.words.map((word, idx) => ({
      id: `sight-${idx}`,
      frontBadge: list.label,
      frontLargeText: word,
      backTitle: word,
      backSub: list.label,
      backBody: 'Read smoothly without sounding out letter by letter.'
    }));
  }

  if (deckId === 'custom') {
    return parseCustomCards(customText).map((card, idx) => ({
      id: `custom-${idx}`,
      frontBadge: 'Study Card',
      frontLargeText: card.front,
      backTitle: card.front,
      backBody: card.back || '(Write notes here)'
    }));
  }

  // Default: A-Z phonics
  return phonicsData.map((item) => ({
    id: `phonics-${item.letter}`,
    frontBadge: item.isVowel ? 'Vowel' : 'Consonant',
    frontLargeText: `${item.upper}${item.letter}`,
    frontImage: item.image,
    backTitle: item.word,
    backSub: item.phoneme,
    backBody:
      item.matchPosition === 'end'
        ? `Listen for ${item.upper} at the end of ${item.word.toLowerCase()}.`
        : `${item.upper} makes ${item.phoneme.split(' ')[0]} at the start of ${item.word.toLowerCase()}.`
  }));
}

/**
 * Render sidebar controls HTML for Printable Flashcards.
 * @param {ReturnType<typeof createDefaultState>} state
 */
export function renderControls(state) {
  const showSight = state.deckId === 'sight-words';
  const showCustom = state.deckId === 'custom';

  return `
    <div class="control-group">
      <label class="control-label" for="fc-deck">Flashcard Deck</label>
      <select id="fc-deck" class="control-select" data-field="deckId">
        <option value="phonics" ${state.deckId === 'phonics' ? 'selected' : ''}>A–Z Phonics Letters &amp; Pictures</option>
        <option value="birds" ${state.deckId === 'birds' ? 'selected' : ''}>North American Birds (16)</option>
        <option value="plants" ${state.deckId === 'plants' ? 'selected' : ''}>Trees &amp; Common Plants (14)</option>
        <option value="sight-words" ${state.deckId === 'sight-words' ? 'selected' : ''}>Sight Words (Dolch Lists)</option>
        <option value="custom" ${state.deckId === 'custom' ? 'selected' : ''}>Custom Study Cards</option>
      </select>
    </div>

    <div class="control-group ${showSight ? '' : 'hidden'}" data-sight-group>
      <label class="control-label" for="fc-sight">Sight Word List</label>
      <select id="fc-sight" class="control-select" data-field="sightLevel">
        ${Object.entries(SIGHT_WORD_LISTS)
          .map(
            ([id, info]) =>
              `<option value="${id}" ${state.sightLevel === id ? 'selected' : ''}>${escapeHtml(info.label)} (${info.words.length})</option>`
          )
          .join('')}
      </select>
    </div>

    <div class="control-group ${showCustom ? '' : 'hidden'}" data-custom-group>
      <label class="control-label" for="fc-custom">Custom Cards (Front | Back per line)</label>
      <textarea
        id="fc-custom"
        class="control-textarea"
        rows="7"
        data-field="customText"
        placeholder="Front | Back"
      >${escapeHtml(state.customText)}</textarea>
    </div>

    <div class="control-group">
      <span class="control-label">Cards Per Page</span>
      <div class="segmented" role="group" aria-label="Cards Per Page">
        <button type="button" class="segmented-btn ${state.cardsPerPage === 6 ? 'is-active' : ''}" data-perpage="6">6-Up (2×3 Large)</button>
        <button type="button" class="segmented-btn ${state.cardsPerPage === 9 ? 'is-active' : ''}" data-perpage="9">9-Up (3×3 Compact)</button>
      </div>
    </div>

    <div class="control-group control-checks">
      <label class="control-check">
        <input type="checkbox" data-field="showCutLines" ${state.showCutLines ? 'checked' : ''} />
        <span>Show dashed cut lines</span>
      </label>
      <label class="control-check">
        <input type="checkbox" data-field="includeBacks" ${state.includeBacks ? 'checked' : ''} />
        <span>Include mirrored Back pages (for double-sided print)</span>
      </label>
    </div>
  `;
}

/**
 * Bind DOM listeners for Printable Flashcards.
 * @param {HTMLElement} container
 * @param {ReturnType<typeof createDefaultState>} state
 * @param {() => void} onChange
 * @param {(text: string) => void} [onCustomSync]
 */
export function bindControls(container, state, onChange, onCustomSync) {
  const sightGroup = container.querySelector('[data-sight-group]');
  const customGroup = container.querySelector('[data-custom-group]');

  container.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement)) return;
    if (target.dataset.field === 'customText') {
      state.customText = target.value;
      if (typeof onCustomSync === 'function') onCustomSync(state.customText);
      onChange();
    }
  });

  container.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const field = target.dataset.field;
    if (field === 'deckId') {
      state.deckId = target.value;
      sightGroup?.classList.toggle('hidden', state.deckId !== 'sight-words');
      customGroup?.classList.toggle('hidden', state.deckId !== 'custom');
      onChange();
    } else if (field === 'sightLevel') {
      state.sightLevel = target.value;
      onChange();
    } else if (field === 'showCutLines' || field === 'includeBacks') {
      state[field] = target.checked;
      onChange();
    }
  });

  container.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const btn = target.closest('[data-perpage]');
    if (!(btn instanceof HTMLElement)) return;
    state.cardsPerPage = Number(btn.dataset.perpage) === 9 ? 9 : 6;
    container.querySelectorAll('[data-perpage]').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });
    onChange();
  });
}

function renderCardFront(card, isNineUp) {
  const imgHtml = card.frontImage
    ? `<img class="fc-print-img" src="./${escapeHtml(card.frontImage)}" alt="${escapeHtml(card.frontTitle || card.backTitle)}" />`
    : '';
  const largeHtml = card.frontLargeText
    ? `<div class="fc-print-large ${card.frontImage ? 'fc-print-large--with-img' : ''}">${escapeHtml(card.frontLargeText)}</div>`
    : '';
  const titleHtml =
    card.frontTitle && !card.frontLargeText
      ? `<div class="fc-print-title">${escapeHtml(card.frontTitle)}</div>`
      : '';

  return `
    <div class="fc-print-card ${isNineUp ? 'fc-print-card--9' : 'fc-print-card--6'}">
      ${card.frontBadge ? `<span class="fc-print-badge">${escapeHtml(card.frontBadge)}</span>` : ''}
      ${largeHtml}
      ${imgHtml}
      ${titleHtml}
    </div>
  `;
}

function renderCardBack(card, isNineUp) {
  if (!card) {
    return `<div class="fc-print-card fc-print-card--empty ${isNineUp ? 'fc-print-card--9' : 'fc-print-card--6'}"></div>`;
  }

  const bulletsHtml = Array.isArray(card.backBullets)
    ? `<ul class="fc-print-bullets">${card.backBullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
    : '';

  return `
    <div class="fc-print-card fc-print-card--back ${isNineUp ? 'fc-print-card--9' : 'fc-print-card--6'}">
      <div class="fc-print-back-title">${escapeHtml(card.backTitle)}</div>
      ${card.backSub ? `<div class="fc-print-back-sub">${escapeHtml(card.backSub)}</div>` : ''}
      ${card.backBody ? `<p class="fc-print-back-body">${escapeHtml(card.backBody)}</p>` : ''}
      ${bulletsHtml}
    </div>
  `;
}

/**
 * Render printable Flashcard sheets (fronts and optional duplex-mirrored backs).
 * @param {ReturnType<typeof createDefaultState>} state
 */
export function renderSheets(state) {
  const cards = buildDeckCards(state);
  if (cards.length === 0) {
    return `
      <section class="sheet-page">
        <div class="fc-empty-sheet">Add at least one card line (<code>Front | Back</code>) to print flashcards.</div>
      </section>
    `;
  }

  const perPage = state.cardsPerPage === 9 ? 9 : 6;
  const cols = perPage === 9 ? 3 : 2;
  const isNineUp = perPage === 9;
  const cutClass = state.showCutLines ? 'fc-print-grid--cut' : '';

  const pages = [];
  for (let i = 0; i < cards.length; i += perPage) {
    const slice = cards.slice(i, i + perPage);
    const padded = [...slice];
    while (padded.length < perPage) {
      padded.push(null);
    }

    pages.push(`
      <section class="sheet-page sheet-flashcards">
        <div class="fc-print-grid fc-print-grid--${perPage} ${cutClass}">
          ${padded
            .map((card) =>
              card
                ? renderCardFront(card, isNineUp)
                : `<div class="fc-print-card fc-print-card--empty ${isNineUp ? 'fc-print-card--9' : 'fc-print-card--6'}"></div>`
            )
            .join('')}
        </div>
      </section>
    `);

    if (state.includeBacks) {
      const mirrored = mirrorRowsForDuplex(padded, cols);
      pages.push(`
        <section class="sheet-page sheet-flashcards sheet-flashcards-back">
          <div class="fc-print-grid fc-print-grid--${perPage} ${cutClass}">
            ${mirrored.map((card) => renderCardBack(card, isNineUp)).join('')}
          </div>
        </section>
      `);
    }
  }

  return pages.join('');
}
