import { describe, expect, it } from 'vitest';
import {
  addProfile,
  createDefaultStore,
  deleteProfile,
  exportStoreJson,
  getActiveProfile,
  importStoreJson,
  loadStore,
  renameProfile,
  saveStore
} from '../src/utils/profiles.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v))
  };
}

const makeWorkspace = () => ({
  generators: { math: { count: 24 } },
  interactive: { clock: { hours: 3, minutes: 0 } }
});

describe('per-child profile storage', () => {
  it('creates, renames, switches, and protects the last remaining profile', () => {
    const store = createDefaultStore(makeWorkspace);
    expect(store.profiles).toHaveLength(1);
    expect(deleteProfile(store, store.profiles[0].id)).toBe(false);

    const added = addProfile(store, { name: 'Clara', grade: '2nd Grade' }, makeWorkspace);
    expect(store.profiles).toHaveLength(2);
    expect(getActiveProfile(store).id).toBe(added.id);

    renameProfile(store, added.id, 'Clara M.', '3rd Grade');
    expect(getActiveProfile(store).name).toBe('Clara M.');
    expect(getActiveProfile(store).grade).toBe('3rd Grade');

    expect(deleteProfile(store, added.id)).toBe(true);
    expect(store.profiles).toHaveLength(1);
    expect(getActiveProfile(store).id).toBe(store.profiles[0].id);
  });

  it('persists to storage and round-trips JSON export/import cleanly', () => {
    const storage = makeMemoryStorage();
    const store = createDefaultStore(makeWorkspace);
    addProfile(store, { name: 'Leo', grade: 'Kindergarten' }, makeWorkspace);
    getActiveProfile(store).data.spottedBirds.push('american-robin');

    expect(saveStore(storage, store)).toBe(true);
    const reloaded = loadStore(storage, makeWorkspace);
    expect(reloaded.profiles).toHaveLength(2);
    expect(getActiveProfile(reloaded).data.spottedBirds).toEqual(['american-robin']);

    const json = exportStoreJson(reloaded);
    const imported = importStoreJson(json, makeWorkspace);
    expect(imported.profiles.map((p) => p.name)).toEqual(['Student 1', 'Leo']);
  });
});
