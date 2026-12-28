// ============================================================================
// masterData.js [build: 2026-12-29 exp-table+master-normalize]
// - マテリアルカード定数・正規化・換算額計算
// - 共通マスター（技能A/B・一般技能・アイテム）の初期値と正規化
// - SW2.5 技能レベル別 必要経験点（累計・Lv1〜15）と集計ヘルパー
// ============================================================================

export const MATERIAL_COLORS = [
  { id: "red", label: "赤" },
  { id: "green", label: "緑" },
  { id: "black", label: "黒" },
  { id: "white", label: "白" },
  { id: "gold", label: "金" }
];

export const MATERIAL_RANKS = [
  { id: "B", label: "B", price: 20 },
  { id: "A", label: "A", price: 200 },
  { id: "S", label: "S", price: 2000 },
  { id: "SS", label: "SS", price: 20000 }
];

export function createEmptyMaterialCards() {
  const cards = {};
  for (const color of MATERIAL_COLORS) {
    cards[color.id] = { B: 0, A: 0, S: 0, SS: 0 };
  }
  return cards;
}

export function normalizeMaterialCards(raw) {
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

export function calcMaterialCardsCost(cards) {
  const normalized = normalizeMaterialCards(cards);
  let total = 0;
  for (const color of MATERIAL_COLORS) {
    for (const rank of MATERIAL_RANKS) {
      total += normalized[color.id][rank.id] * rank.price;
    }
  }
  return total;
}

export const DEFAULT_MASTER_DATA = {
  skills: [
    { id: "fighter", name: "ファイター", table: "A" },
    { id: "grappler", name: "グラップラー", table: "A" },
    { id: "fencer", name: "フェンサー", table: "B" },
    { id: "shooter", name: "シューター", table: "B" },
    { id: "sorcerer", name: "ソーサラー", table: "A" },
    { id: "conjurer", name: "コンジャラー", table: "A" },
    { id: "priest", name: "プリースト", table: "A" },
    { id: "scout", name: "スカウト", table: "B" },
    { id: "ranger", name: "レンジャー", table: "B" },
    { id: "sage", name: "セージ", table: "B" },
    { id: "alchemist", name: "アルケミスト", table: "B" }
  ],
  generalSkills: [
    { id: "artisan", name: "クラフトマン" },
    { id: "merchant", name: "マーチャント" },
    { id: "courtier", name: "コーティエ" }
  ],
  items: [
    { id: "mako-herb", name: "魔香草", unitPrice: 100, category: "consumable", isConsumableCost: true },
    { id: "heal-herb", name: "救命草", unitPrice: 30, category: "consumable", isConsumableCost: true },
    { id: "ration", name: "保存食", unitPrice: 50, category: "consumable", isConsumableCost: true },
    { id: "awaken-potion", name: "アウェイクポーション", unitPrice: 100, category: "consumable", isConsumableCost: true }
  ]
};

export function normalizeMasterData(raw) {
  return {
    skills: Array.isArray(raw?.skills)
      ? raw.skills.map((s) => ({
          id: String(s?.id || ""),
          name: String(s?.name || ""),
          table: s?.table === "A" ? "A" : "B"
        }))
      : DEFAULT_MASTER_DATA.skills.map((s) => ({ ...s })),
    generalSkills: Array.isArray(raw?.generalSkills)
      ? raw.generalSkills.map((g) => ({
          id: String(g?.id || ""),
          name: String(g?.name || "")
        }))
      : DEFAULT_MASTER_DATA.generalSkills.map((g) => ({ ...g })),
    items: Array.isArray(raw?.items)
      ? raw.items.map((i) => ({
          id: String(i?.id || ""),
          name: String(i?.name || ""),
          unitPrice: Math.max(0, Number(i?.unitPrice ?? 0)),
          category: String(i?.category || "consumable"),
          isConsumableCost: Boolean(i?.isConsumableCost ?? (i?.category || "consumable") === "consumable")
        }))
      : DEFAULT_MASTER_DATA.items.map((i) => ({ ...i }))
  };
}

// ============================================================================
// SW2.5 技能レベル別 必要経験点（累計・Lv1〜15）
// ============================================================================
export const SKILL_EXP_TABLE = {
  A: [
    0,
    1000, 2000, 3500, 5000, 7000,
    9500, 12500, 16500, 21500, 27500,
    35000, 44000, 54500, 66500, 80000
  ],
  B: [
    0,
    500, 1500, 2500, 4000, 5500,
    7500, 10000, 13000, 17000, 22000,
    28000, 35500, 44500, 55000, 67000
  ]
};

export function getSkillCumulativeExp(table, level) {
  const key = table === "A" ? "A" : "B";
  const lv = Math.trunc(Number(level));
  if (!Number.isFinite(lv) || lv < 0) return 0;
  if (lv >= SKILL_EXP_TABLE[key].length) return null;
  return SKILL_EXP_TABLE[key][lv];
}

export function calcSkillsExpSummary(skills = [], masterSkills = []) {
  let totalExp = 0;
  let nextLevelDeltaSum = 0;
  let hasUnknownLevel = false;

  const details = skills.map((raw) => {
    const byId = raw?.skillId ? masterSkills.find((m) => m.id === raw.skillId) : null;
    const byName = !byId && raw?.name ? masterSkills.find((m) => m.name === raw.name) : null;
    const table = (raw?.table || byId?.table || byName?.table) === "A" ? "A" : "B";
    const level = Math.max(1, Math.trunc(Number(raw?.level ?? 1) || 1));

    const cumExp = getSkillCumulativeExp(table, level);
    const nextCumExp = getSkillCumulativeExp(table, level + 1);

    if (cumExp === null) {
      hasUnknownLevel = true;
      return { name: raw?.name || byId?.name || "名称未設定", table, level, cumExp: null, nextDelta: null };
    }

    totalExp += cumExp;
    const nextDelta = nextCumExp === null ? null : Math.max(0, nextCumExp - cumExp);
    if (nextDelta !== null) nextLevelDeltaSum += nextDelta;

    return {
      name: raw?.name || byId?.name || "名称未設定",
      table,
      level,
      cumExp,
      nextDelta
    };
  });

  return {
    totalExp,
    nextLevelDeltaSum,
    hasUnknownLevel,
    details
  };
}
