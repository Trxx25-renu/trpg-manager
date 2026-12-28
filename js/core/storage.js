import { EMPTY_PERSISTENT_DATA, EMPTY_TEMP_DATA } from "../../data/default-data.js";

const PERSISTENT_KEY = "trpg_manager_persistent_v1";
const TEMP_KEY = "trpg_manager_temp_v1";

export function loadPersistentData() {
  try {
    const raw = localStorage.getItem(PERSISTENT_KEY);
    if (!raw) return structuredClone(EMPTY_PERSISTENT_DATA);
    const parsed = JSON.parse(raw);
    return {
      characters: Array.isArray(parsed.characters) ? parsed.characters : [],
      results: Array.isArray(parsed.results) ? parsed.results : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      settings: { ...EMPTY_PERSISTENT_DATA.settings, ...(parsed.settings || {}) }
    };
  } catch {
    return structuredClone(EMPTY_PERSISTENT_DATA);
  }
}

export function savePersistentData(data) {
  localStorage.setItem(PERSISTENT_KEY, JSON.stringify(data));
}

export function loadTempData() {
  try {
    const raw = sessionStorage.getItem(TEMP_KEY);
    if (!raw) return structuredClone(EMPTY_TEMP_DATA);
    const parsed = JSON.parse(raw);
    return {
      battle: { ...EMPTY_TEMP_DATA.battle, ...(parsed.battle || {}) },
      ssDraft: { ...EMPTY_TEMP_DATA.ssDraft, ...(parsed.ssDraft || {}) }
    };
  } catch {
    return structuredClone(EMPTY_TEMP_DATA);
  }
}

export function saveTempData(data) {
  sessionStorage.setItem(TEMP_KEY, JSON.stringify(data));
}

export function clearTempData() {
  sessionStorage.removeItem(TEMP_KEY);
}
