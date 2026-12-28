import { loadPersistentData, savePersistentData, loadTempData, saveTempData } from "./storage.js";
import { normalizeCharacter } from "./parser.js";

class AppState {
  constructor() {
    this.persistent = loadPersistentData();
    this.temp = loadTempData();
    this.route = "home";
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.applyAppearance();
    for (const fn of this.listeners) fn(this);
  }

  applyAppearance() {
    const { theme, compact, accent, editMode } = this.persistent.settings;
    document.documentElement.dataset.theme = theme || "light";
    document.documentElement.dataset.compact = compact ? "true" : "false";
    if (accent) {
      document.documentElement.style.setProperty("--accent", accent);
    }
    document.body.classList.toggle("is-editing", Boolean(editMode));
  }

  getActiveCharacter() {
    const id = this.persistent.settings.activeCharacterId;
    return this.persistent.characters.find((c) => c.id === id) || this.persistent.characters[0] || null;
  }

  setActiveCharacter(id) {
    this.persistent.settings.activeCharacterId = id;
    savePersistentData(this.persistent);
    this.notify();
  }

  upsertCharacter(raw) {
    const charObj = normalizeCharacter(raw);
    const idx = this.persistent.characters.findIndex((c) => c.id === charObj.id);
    if (idx >= 0) {
      this.persistent.characters[idx] = charObj;
    } else {
      this.persistent.characters.push(charObj);
    }
    if (!this.persistent.settings.activeCharacterId) {
      this.persistent.settings.activeCharacterId = charObj.id;
    }
    savePersistentData(this.persistent);
    this.notify();
    return charObj;
  }

  deleteCharacter(id) {
    this.persistent.characters = this.persistent.characters.filter((c) => c.id !== id);
    if (this.persistent.settings.activeCharacterId === id) {
      this.persistent.settings.activeCharacterId = this.persistent.characters[0]?.id || null;
    }
    savePersistentData(this.persistent);
    this.notify();
  }

  updateSettings(patch) {
    this.persistent.settings = { ...this.persistent.settings, ...patch };
    savePersistentData(this.persistent);
    this.notify();
  }

  updateTempBattle(patch) {
    this.temp.battle = { ...this.temp.battle, ...patch };
    saveTempData(this.temp);
    this.notify();
  }

  updateSsDraft(patch) {
    this.temp.ssDraft = { ...this.temp.ssDraft, ...patch };
    saveTempData(this.temp);
  }

  addResult(entry, applyToCharacter = false) {
    this.persistent.results.unshift(entry);
    if (applyToCharacter && entry.characterId) {
      const charObj = this.persistent.characters.find((c) => c.id === entry.characterId);
      if (charObj) {
        charObj.exp = Number(charObj.exp || 0) + Number(entry.exp || 0);
        charObj.honor = Number(charObj.honor || 0) + Number(entry.honor || 0);
        charObj.money = Number(charObj.money || 0) + Number(entry.money || 0);
      }
    }
    savePersistentData(this.persistent);
    this.notify();
  }

  addNote(note) {
    this.persistent.notes.unshift(note);
    savePersistentData(this.persistent);
    this.notify();
  }

  deleteNote(id) {
    this.persistent.notes = this.persistent.notes.filter((n) => n.id !== id);
    savePersistentData(this.persistent);
    this.notify();
  }
}

export const state = new AppState();
