import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC_MEDIA = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'src', 'data');

const MAX_WEBP_BYTES = 150 * 1024;
const MAX_MP3_BYTES = 180 * 1024;

async function assertMediaFile(relPath, maxBytes) {
  const fullPath = path.join(PUBLIC_MEDIA, relPath);
  const stat = await fs.stat(fullPath);
  if (!stat.isFile() || stat.size === 0) {
    throw new Error(`Empty or missing file: ${relPath}`);
  }
  if (maxBytes && stat.size > maxBytes) {
    throw new Error(`File exceeds ${maxBytes} bytes (${stat.size}): ${relPath}`);
  }
  return stat.size;
}

async function verify() {
  const birds = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'birds.json'), 'utf8'));
  const plants = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'plants.json'), 'utf8'));
  const phonics = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'phonics.json'), 'utf8'));

  if (birds.length < 16) throw new Error(`Expected >= 16 birds, got ${birds.length}`);
  if (plants.length < 14) throw new Error(`Expected >= 14 plants, got ${plants.length}`);
  if (phonics.length !== 26) throw new Error(`Expected 26 phonics cards, got ${phonics.length}`);

  for (const bird of birds) {
    await assertMediaFile(bird.image, MAX_WEBP_BYTES);
    await assertMediaFile(bird.audio, MAX_MP3_BYTES);
    if (!bird.imageLicense || !bird.imageCredit) {
      throw new Error(`Missing image attribution for bird: ${bird.id}`);
    }
    if (!bird.audioLicense || !bird.audioCredit) {
      throw new Error(`Missing audio attribution for bird: ${bird.id}`);
    }
    if (!bird.audioDurationSec || bird.audioDurationSec < 0.8 || bird.audioDurationSec > 8) {
      throw new Error(`Invalid audio duration for bird ${bird.id}: ${bird.audioDurationSec}`);
    }
  }

  for (const plant of plants) {
    await assertMediaFile(plant.image, MAX_WEBP_BYTES);
    if (!plant.imageLicense || !plant.imageCredit) {
      throw new Error(`Missing image attribution for plant: ${plant.id}`);
    }
  }

  const seenLetters = new Set();
  for (const card of phonics) {
    const letter = card.letter.toLowerCase();
    seenLetters.add(letter);
    await assertMediaFile(card.image, MAX_WEBP_BYTES);
    if (card.wordAudio) {
      await assertMediaFile(card.wordAudio, MAX_MP3_BYTES);
    }
    if (!card.imageLicense || !card.imageCredit) {
      throw new Error(`Missing image attribution for phonics card: ${letter}`);
    }
    const lowerWord = card.word.toLowerCase();
    if (card.matchPosition === 'end') {
      if (!lowerWord.endsWith(letter)) {
        throw new Error(`Phonics end-match failed: ${card.word} does not end with ${letter}`);
      }
    } else if (!lowerWord.startsWith(letter)) {
      throw new Error(`Phonics start-match failed: ${card.word} does not start with ${letter}`);
    }
  }

  if (seenLetters.size !== 26) {
    throw new Error(`Expected 26 unique letters a-z, got ${seenLetters.size}`);
  }

  const usSvg = await fs.readFile(path.join(PUBLIC_MEDIA, 'media', 'maps', 'us-states.svg'), 'utf8');
  if (!usSvg.includes('<svg') || !usSvg.includes('class="co"')) {
    throw new Error('us-states.svg missing expected state path classes');
  }

  const worldSvg = await fs.readFile(
    path.join(PUBLIC_MEDIA, 'media', 'maps', 'world-continents.svg'),
    'utf8'
  );
  for (const cont of [
    'north-america',
    'south-america',
    'europe',
    'africa',
    'asia',
    'australia',
    'antarctica'
  ]) {
    if (!worldSvg.includes(`id="${cont}"`)) {
      throw new Error(`world-continents.svg missing continent group ${cont}`);
    }
  }

  console.log(
    `Media verified: ${birds.length} birds, ${plants.length} plants, ${phonics.length} phonics cards, 2 SVG maps.`
  );
}

verify().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
