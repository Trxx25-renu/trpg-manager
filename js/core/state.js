// ============================================================================
// state.js [build: 2026-12-29 colors+master+geomancer-max+archives+guard]
// - loadPersistentData / loadTempData が null/undefined でも落ちないようガード
// - 共通マスター（masterData.js）とキャラ別マテリアルカードの正規化
// - テキセ用2色カラー（colors.primary / colors.secondary -> --accent / --accent-sub）
// - ジオマンサー命脈（pulse / maxPulseByDomain）の正規化と保持
// - SS・シナリオリザルト（archives）の保持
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

// ジオマンサー命脈（天・地・人の現在値と個別最大値）を正規化
function normalizeGeomancer(rawGeo, skills = []) {
  const hasGeomancerSkill = Array.isArray(skills) && skills.some((s) =>
    /ジオマンサー|geomancer/i.test(String(s?.name || ""))
  );
  const pulse = rawGeo?.pulse && typeof rawGeo.pulse === "object" ? rawGeo.pulse : {};
  const legacyMax = Math.max(0, Number(rawGeo?.maxPulse ?? 3));
  const rawMax = rawGeo?.maxPulseByDomain && typeof rawGeo.maxPulseByDomain === "object"
    ? rawGeo.maxPulseByDomain
    : {};

  const maxPulseByDomain = {
    heaven: Math.max(0, Number(rawMax.heaven ?? legacyMax)),
    earth: Math.max(0, Number(rawMax.earth ?? legacyMax)),
    human: Math.max(0, Number(rawMax.human ?? legacyMax))
  };

  return {
    enabled: rawGeo?.enabled !== undefined ? Boolean(rawGeo.enabled) : hasGeomancerSkill,
    maxPulse: Math.max(maxPulseByDomain.heaven, maxPulseByDomain.earth, maxPulseByDomain.human),
    maxPulseByDomain,
    pulse: {
      heaven: Math.max(0, Number(pulse.heaven ?? 0)),
      earth: Math.max(0, Number(pulse.earth ?? 0)),
      human: Math.max(0, Number(pulse.human ?? 0))
    },
    domains: String(rawGeo?.domains || "")
  };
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
      const skills = Array.isArray(c.skills) ? c.skills : normalized.skills || [];
      return {
        ...normalized,
        skills,
        generalSkills: Array.isArray(c.generalSkills) ? c.generalSkills : normalized.generalSkills || [],
        items: Array.isArray(c.items) ? c.items : normalized.items || [],
        growthHistory: Array.isArray(c.growthHistory) ? c.growthHistory : normalized.growthHistory || [],
        archives: Array.isArray(c.archives) ? c.archives : normalized.archives || [],
        materialCards: normalizeMaterialCards(c.materialCards),
        geomancer: normalizeGeomancer(c.geomancer, skills),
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
    const skills = Array.isArray(raw?.skills) ? raw.skills : prev?.skills || charObj.skills || [];
    const merged = {
      ...charObj,
      skills,
      generalSkills: Array.isArray(raw?.generalSkills) ? raw.generalSkills : prev?.generalSkills || charObj.generalSkills || [],
      items: Array.isArray(raw?.items) ? raw.items : prev?.items || charObj.items || [],
      growthHistory: Array.isArray(raw?.growthHistory) ? raw.growthHistory : prev?.growthHistory || charObj.growthHistory || [],
      archives: Array.isArray(raw?.archives) ? raw.archives : prev?.archives || charObj.archives || [],
      materialCards: normalizeMaterialCards(raw?.materialCards ?? prev?.materialCards),
      geomancer: normalizeGeomancer(raw?.geomancer ?? prev?.geomancer, skills),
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

  // sheet.js / battle.js からの部分更新（マテリアルカード・命脈・2色カラーを保持して保存）
  updateCharacter(id, patch) {
    const idx = this.persistent.characters.findIndex((c) => c.id === id);
    if (idx < 0) return null;
    const current = this.persistent.characters[idx];
    const nextSkills = patch && "skills" in patch ? patch.skills : current.skills;
    const next = {
      ...current,
      ...patch,
      materialCards: patch && "materialCards" in patch
        ? normalizeMaterialCards(patch.materialCards)
        : normalizeMaterialCards(current.materialCards),
      geomancer: patch && "geomancer" in patch
        ? normalizeGeomancer(patch.geomancer, nextSkills)
        : normalizeGeomancer(current.geomancer, nextSkills),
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
