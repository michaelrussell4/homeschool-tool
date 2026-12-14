/**
 * Per-child saved profiles persisted in localStorage with safe in-memory fallback.
 */

export const STORAGE_KEY = 'hps_profiles_v2';

function makeProfileId() {
  return `child-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Create an empty per-child workspace data object.
 * @param {() => Record<string, unknown>} createWorkspaceState
 * @param {object} [overrides]
 */
export function createProfileData(createWorkspaceState, overrides = {}) {
  const base = createWorkspaceState();
  return {
    ...base,
    ...overrides,
    customFlashcards:
      overrides.customFlashcards ??
      'photosynthesis | How plants turn sunlight into food\nperimeter | Distance around the outside of a shape\nevaporation | Liquid water turning into water vapor\nfraction | Equal parts of a whole',
    customSpellingList:
      overrides.customSpellingList ??
      'because | We stayed inside because it rained.\nfriend | A good friend shares kindly.\nbeautiful | The autumn leaves look beautiful.\nscience | Today we have a science experiment.\nmountain | Snow covered the high mountain peak.\ntogether | Let us read the story together.',
    masteredFlashcards: Array.isArray(overrides.masteredFlashcards)
      ? overrides.masteredFlashcards
      : [],
    masteredSpelling: Array.isArray(overrides.masteredSpelling)
      ? overrides.masteredSpelling
      : [],
    spottedBirds: Array.isArray(overrides.spottedBirds) ? overrides.spottedBirds : [],
    spottedPlants: Array.isArray(overrides.spottedPlants) ? overrides.spottedPlants : []
  };
}

/**
 * Create a default store with one starter profile.
 * @param {() => Record<string, unknown>} createWorkspaceState
 */
export function createDefaultStore(createWorkspaceState) {
  const id = 'default-student';
  return {
    version: 2,
    activeProfileId: id,
    profiles: [
      {
        id,
        name: 'Student 1',
        grade: 'Elementary',
        data: createProfileData(createWorkspaceState)
      }
    ]
  };
}

function normalizeStore(raw, createWorkspaceState) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.profiles) || raw.profiles.length === 0) {
    return createDefaultStore(createWorkspaceState);
  }

  const profiles = raw.profiles
    .filter((p) => p && typeof p === 'object' && p.id && p.name)
    .map((p) => ({
      id: String(p.id),
      name: String(p.name).slice(0, 40),
      grade: String(p.grade || '').slice(0, 30),
      data: createProfileData(createWorkspaceState, p.data || {})
    }));

  if (profiles.length === 0) {
    return createDefaultStore(createWorkspaceState);
  }

  const activeExists = profiles.some((p) => p.id === raw.activeProfileId);
  return {
    version: 2,
    activeProfileId: activeExists ? raw.activeProfileId : profiles[0].id,
    profiles
  };
}

/**
 * Load profile store safely from storage (or fallback to default).
 * @param {Storage | null | undefined} storage
 * @param {() => Record<string, unknown>} createWorkspaceState
 */
export function loadStore(storage, createWorkspaceState) {
  try {
    const raw = storage?.getItem?.(STORAGE_KEY);
    if (!raw) return createDefaultStore(createWorkspaceState);
    return normalizeStore(JSON.parse(raw), createWorkspaceState);
  } catch {
    return createDefaultStore(createWorkspaceState);
  }
}

/**
 * Save profile store safely to storage.
 * @param {Storage | null | undefined} storage
 * @param {ReturnType<typeof createDefaultStore>} store
 * @returns {boolean}
 */
export function saveStore(storage, store) {
  try {
    storage?.setItem?.(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

/**
 * Return the active profile object.
 * @param {ReturnType<typeof createDefaultStore>} store
 */
export function getActiveProfile(store) {
  return (
    store.profiles.find((p) => p.id === store.activeProfileId) || store.profiles[0]
  );
}

/**
 * Add a new child profile and switch to it.
 * @param {ReturnType<typeof createDefaultStore>} store
 * @param {{ name: string, grade?: string }} info
 * @param {() => Record<string, unknown>} createWorkspaceState
 */
export function addProfile(store, { name, grade = '' }, createWorkspaceState) {
  const cleanName = String(name ?? '').trim().slice(0, 40) || `Student ${store.profiles.length + 1}`;
  const cleanGrade = String(grade ?? '').trim().slice(0, 30);
  const id = makeProfileId();
  const profile = {
    id,
    name: cleanName,
    grade: cleanGrade,
    data: createProfileData(createWorkspaceState)
  };
  store.profiles.push(profile);
  store.activeProfileId = id;
  return profile;
}

/**
 * Rename an existing child profile.
 * @param {ReturnType<typeof createDefaultStore>} store
 * @param {string} id
 * @param {string} name
 * @param {string} [grade]
 */
export function renameProfile(store, id, name, grade) {
  const target = store.profiles.find((p) => p.id === id);
  if (!target) return false;
  const cleanName = String(name ?? '').trim().slice(0, 40);
  if (cleanName) target.name = cleanName;
  if (grade !== undefined) target.grade = String(grade).trim().slice(0, 30);
  return true;
}

/**
 * Delete a child profile if more than one profile exists.
 * @param {ReturnType<typeof createDefaultStore>} store
 * @param {string} id
 * @returns {boolean}
 */
export function deleteProfile(store, id) {
  if (store.profiles.length <= 1) return false;
  const idx = store.profiles.findIndex((p) => p.id === id);
  if (idx === -1) return false;
  store.profiles.splice(idx, 1);
  if (store.activeProfileId === id) {
    store.activeProfileId = store.profiles[0].id;
  }
  return true;
}

/**
 * Serialize store to formatted JSON string for backup export.
 * @param {ReturnType<typeof createDefaultStore>} store
 */
export function exportStoreJson(store) {
  return JSON.stringify(store, null, 2);
}

/**
 * Parse and validate imported JSON store backup.
 * @param {string} rawJson
 * @param {() => Record<string, unknown>} createWorkspaceState
 */
export function importStoreJson(rawJson, createWorkspaceState) {
  const parsed = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
    throw new Error('Invalid profile backup JSON.');
  }
  return normalizeStore(parsed, createWorkspaceState);
}
