import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import birds from '../src/data/birds.json';
import plants from '../src/data/plants.json';
import phonics from '../src/data/phonics.json';
import { US_STATES, CONTINENTS } from '../src/data/geography.js';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('curated media integrity', () => {
  it('validates all 16 bird entries have local WebP photos, MP3 clips, and attributions', () => {
    expect(birds.length).toBeGreaterThanOrEqual(16);
    for (const bird of birds) {
      const imgStat = fs.statSync(path.join(PUBLIC_DIR, bird.image));
      const audStat = fs.statSync(path.join(PUBLIC_DIR, bird.audio));
      expect(imgStat.size).toBeGreaterThan(1000);
      expect(imgStat.size).toBeLessThanOrEqual(150 * 1024);
      expect(audStat.size).toBeGreaterThan(1000);
      expect(audStat.size).toBeLessThanOrEqual(180 * 1024);
      expect(bird.audioDurationSec).toBeGreaterThanOrEqual(0.8);
      expect(bird.audioDurationSec).toBeLessThanOrEqual(8);
      expect(bird.imageLicense.length).toBeGreaterThan(0);
      expect(bird.audioLicense.length).toBeGreaterThan(0);
    }
  });

  it('validates all 14 plant/tree entries have local WebP photos and attributions', () => {
    expect(plants.length).toBeGreaterThanOrEqual(14);
    for (const plant of plants) {
      const imgStat = fs.statSync(path.join(PUBLIC_DIR, plant.image));
      expect(imgStat.size).toBeGreaterThan(1000);
      expect(imgStat.size).toBeLessThanOrEqual(150 * 1024);
      expect(plant.imageLicense.length).toBeGreaterThan(0);
      expect(plant.clues.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('validates all 26 phonics A-Z cards satisfy letter-sound anchor rules', () => {
    expect(phonics).toHaveLength(26);
    const letters = new Set();
    for (const card of phonics) {
      letters.add(card.letter);
      const imgStat = fs.statSync(path.join(PUBLIC_DIR, card.image));
      expect(imgStat.size).toBeGreaterThan(1000);
      expect(imgStat.size).toBeLessThanOrEqual(150 * 1024);
      const lowerWord = card.word.toLowerCase();
      if (card.matchPosition === 'end') {
        expect(lowerWord.endsWith(card.letter)).toBe(true);
      } else {
        expect(lowerWord.startsWith(card.letter)).toBe(true);
      }
    }
    expect(letters.size).toBe(26);
  });

  it('validates US states and World Continents SVG maps match geography metadata', () => {
    const usSvg = fs.readFileSync(path.join(PUBLIC_DIR, 'media/maps/us-states.svg'), 'utf8');
    const worldSvg = fs.readFileSync(path.join(PUBLIC_DIR, 'media/maps/world-continents.svg'), 'utf8');
    expect(US_STATES).toHaveLength(50);
    for (const state of US_STATES) {
      expect(usSvg).toContain(`class="${state.code}"`);
    }
    expect(CONTINENTS).toHaveLength(7);
    for (const cont of CONTINENTS) {
      expect(worldSvg).toContain(`id="${cont.id}"`);
    }
  });
});
