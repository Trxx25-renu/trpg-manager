// ============================================================================
// battle.js [build: 2026-12-29 conditional-geo-matca+pulse-inputs]
// - 使用費用（今回使った/破壊したG）と補填費用（在庫不足分のG）を表示
// - 在庫が0以下（不足）になった項目を警告表示
// - 装備中かつ isConsumableCost な装備品（指輪など）を戦闘場に表示
// - プリセット／所持ジオグラフがある場合のみジオグラフ枠を表示（未所持・プリセットなし時は非表示）
// - ジオマンサー向け：展開選択＋現在値/最大値計算＋手入力（ラウンド開始獲得・展開時獲得・消費）
// - マテリアルカード未所持（かつ消費なし）時はマテリアルカード枠を非表示
// ============================================================================

import { showToast } from "../components/toast.js";
import {
  MATERIAL_COLORS,
  MATERIAL_RANKS,
  createEmptyMaterialCards,
  normalizeMaterialCards
} from "../core/masterData.js";

// プリセットを使う場合のみ配列に要素を追加（空のときは非表示条件の対象）
const GEOGRAPH_PRESETS = [];

function getRankPriceMap() {
  return Object.fromEntries(MATERIAL_RANKS.map((r) => [r.id, Number(r.price || 0)]));
}

function normalizeUsedMaterials(raw) {
  const base = createEmptyMaterialCards();
  if (!raw || typeof raw !== "object") return base;
  for (const color of MATERIAL_COLORS) {
    const src = raw[color.id];
    if (!src || typeof src !== "object") continue;
    for (const rank of MATERIAL_RANKS) {
      base[color.id][rank.id] = Math.max(0, Number(src[rank.id] ?? 0));
    }
  }
  return base;
}

function hasAnyMaterialCards(cards) {
  if (!cards || typeof cards !== "object") return false;
  return MATERIAL_COLORS.some((color) =>
    MATERIAL_RANKS.some((rank) => Math.max(0, Number(cards[color.id]?.[rank.id] || 0)) > 0)
  );
}

function normalizeCountMap(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const [id, count] of Object.entries(raw)) {
    const n = Math.max(0, Number(count ?? 0));
    if (n > 0) out[id] = n;
  }
  return out;
}

function normalizeActiveGeograph(raw) {
  return {
    name: String(raw?.name || "").trim(),
    domain: String(raw?.domain || "").trim()
  };
}

function normalizePulse(raw) {
  return {
    heaven: Math.max(0, Number(raw?.heaven ?? 0)),
    earth: Math.max(0, Number(raw?.earth ?? 0)),
    human: Math.max(0, Number(raw?.human ?? 0))
  };
}

function normalizeMaxPulse(rawGeo) {
  const fallback = Math.max(0, Number(rawGeo?.maxPulse ?? 3));
  const src = rawGeo?.maxPulseByDomain && typeof rawGeo.maxPulseByDomain === "object"
    ? rawGeo.maxPulseByDomain
    : {};
  return {
    heaven: Math.max(0, Number(src.heaven ?? fallback)),
    earth: Math.max(0, Number(src.earth ?? fallback)),
    human: Math.max(0, Number(src.human ?? fallback))
  };
}

function getOwnedGeographs(activeChar) {
  const geo = activeChar?.geomancer;
  if (Array.isArray(geo?.ownedGeographs) && geo.ownedGeographs.length) {
    return geo.ownedGeographs.map((g) => String(g || "").trim()).filter(Boolean);
  }
  return String(geo?.domains || "")
    .split(/[／/,、\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isGeomancerChar(activeChar) {
  const geo = activeChar?.geomancer;
  if (geo && typeof geo.enabled === "boolean") return geo.enabled;
  const skills = Array.isArray(activeChar?.skills) ? activeChar.skills : [];
  return skills.some((s) => /ジオマンサー|geomancer/i.test(String(s?.name || "")));
}

function applyPulseDelta(currentPulse, maxByDomain, deltaPulse, { clampMax = true } = {}) {
  const next = {};
  for (const key of ["heaven", "earth", "human"]) {
    const cur = Math.max(0, Number(currentPulse[key] || 0));
    const d = Number(deltaPulse[key] || 0);
    const maxVal = Math.max(0, Number(maxByDomain[key] ?? 0));
    const raw = Math.max(0, cur + d);
    next[key] = clampMax && maxVal > 0 && d > 0 ? Math.min(maxVal, raw) : raw;
  }
  return next;
}

function getBreakableEquippedItems(charItems = []) {
  return (Array.isArray(charItems) ? charItems : []).filter(
    (it) =>
      (it.category || "equipment") === "equipment" &&
      Boolean(it.equipped) &&
      Boolean(it.isConsumableCost)
  );
}

function calcBattleCosts({
  ownedCards,
  usedMaterials,
  masterItems,
  usedItems,
  breakableEquips,
  usedEquips
}) {
  const prices = getRankPriceMap();
  let usedCost = 0;
  let restockCost = 0;
  const shortages = [];

  let materialUsedCost = 0;
  for (const color of MATERIAL_COLORS) {
    for (const rank of MATERIAL_RANKS) {
      const owned = Math.max(0, Number(ownedCards[color.id]?.[rank.id] || 0));
      const used = Math.max(0, Number(usedMaterials[color.id]?.[rank.id] || 0));
      const price = prices[rank.id];
      const cost = used * price;
      usedCost += cost;
      materialUsedCost += cost;
      if (used > owned) {
        const lack = used - owned;
        restockCost += lack * price;
        shortages.push({ label: `${color.label}${rank.label}`, lack, cost: lack * price });
      }
    }
  }

  let itemUsedCost = 0;
  for (const item of masterItems) {
    const owned = Math.max(0, Number(item.quantity ?? item.stock ?? 0));
    const used = Math.max(0, Number(usedItems[item.id] || 0));
    const price = Math.max(0, Number(item.unitPrice || 0));
    const cost = used * price;
    usedCost += cost;
    itemUsedCost += cost;
    if (used > owned) {
      const lack = used - owned;
      restockCost += lack * price;
      shortages.push({ label: item.name, lack, cost: lack * price });
    }
  }

  let equipUsedCost = 0;
  for (const eq of breakableEquips) {
    const id = eq.id || eq.name;
    const owned = Math.
