// ============================================================================
// masterData.js [build: 2026-12-29 master-geographs-normalized]
// - 技能マスター（A/B累計経験点）・一般技能マスター
// - アイテム・装備品マスター（isConsumableCost 対応）
// - ジオグラフプリセットマスター（geographs 正規化）
// - マテリアルカード定義・価格・合計計算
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

export const DEFAULT_MASTER_DATA = {
  skills: [
    { id: "sk-fighter", name: "ファイター", table: "B" },
    { id: "sk-grappler", name: "グラップラー", table: "B" },
    { id: "sk-fencer", name: "フェンサー", table: "B" },
    { id: "sk-shooter", name: "シューター", table: "B" },
    { id: "sk-sorcerer", name: "ソーサラー", table: "A" },
    { id: "sk-conjurer", name: "コンジャラー", table: "A" },
    { id: "sk-priest", name: "プリースト", table: "A" },
    { id: "sk-magitech", name: "マギテック", table: "A" },
    { id: "sk-scout", name: "スカウト", table: "B" },
    { id: "sk-ranger", name: "レンジャー", table: "B" },
    { id: "sk-sage", name: "セージ", table: "B" },
    { id: "sk-enhancer", name: "エンハンサー", table: "B" },
    { id: "sk-bard", name: "バード", table: "B" },
    { id: "sk-alchemist", name: "アルケミスト", table: "B" },
    { id: "sk-daemon", name: "デーモンルーラー", table: "A" },
    { id: "sk-geomancer", name: "ジオマンサー", table: "B" }
  ],
  generalSkills: [
    { id: "gs-artisan", name: "アーティザン" },
    { id: "gs-cook", name: "コック" },
    { id: "gs-seamstress", name: "裁縫" },
    { id: "gs-scholar", name: "文献学" }
  ],
  items: [
    { id: "item-heal-potion", name: "ヒーリングポーション", category: "consumable", unitPrice: 100, stock: 0, isConsumableCost: true },
    { id: "item-magi-herb", name: "魔香草", category: "consumable", unitPrice: 100, stock: 0, isConsumableCost: true },
    { id: "item-dex-ring", name: "器用さの腕輪", category: "equipment", unitPrice: 500, stock: 0, isConsumableCost: true }
  ],
  geographs: []
};

const CUMULATIVE_EXP_TABLE_A = [
  0, 1000, 2000, 3500, 5000, 7000, 9500, 12500, 16000, 20000,
  25000, 30000, 36000, 42000, 49000, 56000
];

const CUMULATIVE_EXP_TABLE_B = [
  0, 500, 1500, 2500, 4000, 5500, 7500, 10000, 13000, 16500,
  20500, 25000, 30000, 35500, 41500, 48000
];

export function createEmptyMaterialCards() {
  const cards = {};
  for (const c of MATERIAL_COLORS) {
    cards[c.id] = { B: 0, A: 0, S: 0, SS: 0 };
  }
  return cards;
}

export function normalizeMaterialCards(raw) {
  const base = createEmptyMaterialCards();
  if (!raw || typeof raw !== "object") return base;
  for (const c of MATERIAL_COLORS) {
    const src = raw[c.id];
    if (!src || typeof src !== "object") continue;
    for (const r of MATERIAL_RANKS) {
      base[c.id][r.id] = Math.max(0, Number(src[r.id] ?? 0));
    }
  }
  return base;
}

export function calcMaterialCardsCost(cards) {
  const normalized = normalizeMaterialCards(cards);
  let total = 0;
  for (const c of MATERIAL_COLORS) {
    for (const r of MATERIAL_RANKS) {
      total += Number(normalized[c.id][r.id] || 0) * Number(r.price || 0);
    }
  }
  return total;
}

export function normalizeMasterGeographs(rawGeographs) {
  const list = Array.isArray(rawGeographs) ? rawGeographs : [];
  const seen = new Set();
  const out = [];

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const name = typeof item === "string"
      ? item.trim()
      : String(item?.name || "").trim();
    const domain = typeof item === "object"
      ? String(item?.domain || "").trim()
      : "";
    const id = typeof item === "object" && item?.id
      ? String(item.id)
      : `geo-${i}`;

    if (!name && !domain) continue;
    if (name && seen.has(name)) continue;
    if (name) seen.add(name);
    out.push({ id, name, domain });
  }
  return out;
}

export function normalizeMasterData(raw) {
  const src = raw && typeof raw === "object" ? raw : {};

  const skills = Array.isArray(src.skills)
    ? src.skills.map((s, idx) => ({
        id: String(s?.id || `sk-${idx}`),
        name: String(s?.name || "").trim(),
        table: s?.table === "A" ? "A" : "B"
      })).filter((s) => s.name !== "")
    : DEFAULT_MASTER_DATA.skills.map((s) => ({ ...s }));

  const generalSkills = Array.isArray(src.generalSkills)
    ? src.generalSkills.map((g, idx) => ({
        id: String(g?.id || `gs-${idx}`),
        name: String(g?.name || "").trim()
      })).filter((g) => g.name !== "")
    : DEFAULT_MASTER_DATA.generalSkills.map((g) => ({ ...g }));

  const items = Array.isArray(src.items)
    ? src.items.map((it, idx) => {
        const category = ["consumable", "equipment", "other"].includes(it?.category)
          ? it.category
          : "consumable";
        const defaultFlag = category === "consumable";
        return {
          id: String(it?.id || `item-${idx}`),
          name: String(it?.name || "").trim(),
          category,
          unitPrice: Math.max(0, Number(it?.unitPrice ?? 0)),
          stock: Math.max(0, Number(it?.stock ?? it?.quantity ?? 0)),
          isConsumableCost:
            it?.isConsumableCost !== undefined
              ? Boolean(it.isConsumableCost)
              : defaultFlag
        };
      }).filter((it) => it.name !== "")
    : DEFAULT_MASTER_DATA.items.map((it) => ({ ...it }));

  const geographs = src.geographs !== undefined
    ? normalizeMasterGeographs(src.geographs)
    : normalizeMasterGeographs(DEFAULT_MASTER_DATA.geographs);

  return {
    skills,
    generalSkills,
    items,
    geographs
  };
}

export function calcSkillsExpSummary(charSkills = [], masterSkills = []) {
  const details = [];
  let totalExp = 0;

  for (const s of Array.isArray(charSkills) ? charSkills : []) {
    const byId = s?.skillId ? masterSkills.find((m) => m.id === s.skillId) : null;
    const byName = !byId && s?.name ? masterSkills.find((m) => m.name === s.name) : null;
    const table = (s?.table || byId?.table || byName?.table) === "A" ? "A" : "B";
    const lv = Math.max(0, Math.trunc(Number(s?.level ?? 0)));
    const tableArr = table === "A" ? CUMULATIVE_EXP_TABLE_A : CUMULATIVE_EXP_TABLE_B;
    const cumExp = lv < tableArr.length ? tableArr[lv] : null;

    if (cumExp !== null) totalExp += cumExp;
    details.push({
      name: String(s?.name || byId?.name || byName?.name || "名称未設定"),
      table,
      level: lv,
      cumExp
    });
  }

  return { totalExp, details };
}
