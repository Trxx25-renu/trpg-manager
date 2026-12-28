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
    { id: "mako-herb", name: "魔香草", unitPrice: 100, category: "consumable" },
    { id: "heal-herb", name: "救命草", unitPrice: 30, category: "consumable" },
    { id: "ration", name: "保存食", unitPrice: 50, category: "consumable" },
    { id: "awaken-potion", name: "アウェイクポーション", unitPrice: 100, category: "consumable" }
  ]
};

export function normalizeMasterData(raw) {
  return {
    skills: Array.isArray(raw?.skills) && raw.skills.length
      ? raw.skills
      : DEFAULT_MASTER_DATA.skills.map((s) => ({ ...s })),
    generalSkills: Array.isArray(raw?.generalSkills) && raw.generalSkills.length
      ? raw.generalSkills
      : DEFAULT_MASTER_DATA.generalSkills.map((g) => ({ ...g })),
    items: Array.isArray(raw?.items) && raw.items.length
      ? raw.items
      : DEFAULT_MASTER_DATA.items.map((i) => ({ ...i }))
  };
}
