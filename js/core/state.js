// ============================================================================
// state.js [build: 2026-12-29 colors+master+guard]
// - loadPersistentData / loadTempData が null/undefined でも落ちないようガード
// - 共通マスター（masterData.js）とキャラ別マテリアルカードの正規化
// - テキセ用2色カラー（colors.primary / colors.secondary -> --accent / --accent-sub）
// - リザルト反映時の growthHistory 追記に対応
// ============================================================================

import { loadPersistentData, savePersistentData, loadTempData, saveTempData } from "./storage.js";
import { normalizeCharacter } from "./parser.js";
import { normalizeMasterData, normalizeMaterialCards } from "./masterData.js";

// キャラの2色カラー（1色目: メイン / 2色目: サブ）を正規化
function normalizeCharColors(rawColors, fallbackAccent = "") {
  const primary = String(rawColors?.primary || fallbackAccent || "").trim();
  const secondary = String(rawColors?.secondary || "").trim();
  return { primary, secondary };
}

class AppState {
  constructor() {
    // アップロード直後や空ストレージでも落ちないようオブジェクト化を保証
    this.persistent = loadPersistentData() || {};
    this.temp = loadTempData() || {};
    this.route = "home";
    this.listeners = new Set();

    this.persistent.settings = this.persistent.settings || {};
    this.persistent.master = normalizeMasterData(this.persistent.master);

    const rawChars = Array.isArray(this.persistent.characters) ? this.persistent.characters : [];
    this.persistent.characters = rawChars.map((c) => {
      const normalized = normalizeCharacter(c);
      return {
        ...normalized,
        skills: Array.isArray(c.skills) ? c.skills : normalized.skills || [],
        generalSkills: Array.isArray(c.generalSkills) ? c.generalSkills : normalized.generalSkills || [],
        items: Array.isArray(c.items) ? c.items : normalized.items || [],
        growthHistory: Array.isArray(c.growthHistory) ? c.growthHistory : normalized.growthHistory || [],
        materialCards: normalizeMaterialCards(c.materialCards),
        colors: normalizeCharColors(c.colors, c.accent)
      };
    });

    this.persistent.results = Array.isArray(this.persistent.results) ? this.persistent.results : [];
    this.persistent.notes = Array.isArray(this.persistent.notes) ? this.persistent.notes : [];
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.applyAppearance();
    for (const fn of this.listeners) fn(this);
  }

  // テーマ・コンパクト表示・選択中キャラの2色カラーをCSS変数へ反映
  applyAppearance() {
    const settings = this.persistent.settings || {};
    const { theme, compact, accent, editMode } = settings;
    const active = this.getActiveCharacter?.();
    const primaryColor = active?.colors?.primary || accent || "";
    const secondaryColor = active?.colors?.secondary || "";

    document.documentElement.dataset.theme = theme || "light";
    document.documentElement.dataset.compact = compact ? "true" : "false";

    if (primaryColor) {
      document.documentElement.style.setProperty("--accent", primaryColor);
    } else {
      document.documentElement.style.removeProperty("--accent");
    }

    if (secondaryColor) {
      document.documentElement.style.setProperty("--accent-sub", secondaryColor);
    } else {
      document.documentElement.style.removeProperty("--accent-sub");
    }

    document.body.classList.toggle("is-editing", Boolean(editMode));
  }

  getActiveCharacter() {
    const id = this.persistent.settings?.activeCharacterId;
    return this.persistent.characters.find((c) => c.id === id) || this.persistent.characters[0] || null;
  }

  setActiveCharacter(id) {
    this.persistent.settings.activeCharacterId = id;
    savePersistentData(this.persistent);
    this.notify();
  }

  upsertCharacter(raw) {
    const prev = this.persistent.characters.find((c) => c.id === raw?.id);
    const charObj = normalizeCharacter(raw);
    const merged = {
      ...charObj,
      skills: Array.isArray(raw?.skills) ? raw.skills : prev?.skills || charObj.skills || [],
      generalSkills: Array.isArray(raw?.generalSkills) ? raw.generalSkills : prev?.generalSkills || charObj.generalSkills || [],
      items: Array.isArray(raw?.items) ? raw.items : prev?.items || charObj.items || [],
      growthHistory: Array.isArray(raw?.growthHistory) ? raw.growthHistory : prev?.growthHistory || charObj.growthHistory || [],
      materialCards: normalizeMaterialCards(raw?.materialCards ?? prev?.materialCards),
      colors: normalizeCharColors(raw?.colors ?? prev?.colors, raw?.accent ?? prev?.accent)
    };

    const idx = this.persistent.characters.findIndex((c) => c.id === merged.id);
    if (idx >= 0) {
      this.persistent.characters[idx] = merged;
    } else {
      this.persistent.characters.push(merged);
    }
    if (!this.persistent.settings.activeCharacterId) {
      this.persistent.settings.activeCharacterId = merged.id;
    }
    savePersistentData(this.persistent);
    this.notify();
    return merged;
  }

  // sheet.js / battle.js からの部分更新（マテリアルカード・2色カラーを保持して保存）
  updateCharacter(id, patch) {
    const idx = this.persistent.characters.findIndex((c) => c.id === id);
    if (idx < 0) return null;
    const current = this.persistent.characters[idx];
    const next = {
      ...current,
      ...patch,
      materialCards: patch && "materialCards" in patch
        ? normalizeMaterialCards(patch.materialCards)
        : normalizeMaterialCards(current.materialCards),
      colors: patch && "colors" in patch
        ? normalizeCharColors(patch.colors, current.colors?.primary)
        : normalizeCharColors(current.colors, current.accent)
    };
    this.persistent.characters[idx] = next;
    savePersistentData(this.persistent);
    this.notify();
    return next;
  }

  // settings.js からの共通マスター更新
  updateMaster(patch) {
    this.persistent.master = normalizeMasterData({
      ...this.persistent.master,
      ...patch
    });
    savePersistentData(this.persistent);
    this.notify();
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
        charObj.growthHistory = [
          {
            id: entry.id,
            date: entry.date,
            title: entry.title,
            exp: Number(entry.exp || 0),
            money: Number(entry.money || 0),
            honor: Number(entry.honor || 0),
            growth: entry.growth || ""
          },
          ...(Array.isArray(charObj.growthHistory) ? charObj.growthHistory : [])
        ];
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
