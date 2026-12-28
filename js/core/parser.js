export function normalizeCharacter(raw) {
  const c = raw && typeof raw === "object" ? raw : {};
  return {
    id: c.id || `char-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: String(c.name || "名称未設定"),
    isTestData: Boolean(c.isTestData),
    race: String(c.race || ""),
    level: Number(c.level || 1),
    exp: c.exp !== undefined && c.exp !== "" ? Number(c.exp) : 3000,
    money: c.money !== undefined && c.money !== "" ? Number(c.money) : 1200,
    honor: c.honor !== undefined && c.honor !== "" ? Number(c.honor) : 0,
    hp: Number(c.hp ?? c.maxHp ?? 30),
    maxHp: Number(c.maxHp ?? c.hp ?? 30),
    tags: Array.isArray(c.tags) ? c.tags.map(String) : [],
    raceFeature: String(c.raceFeature || ""),
    generalSkills: String(c.generalSkills || ""),
    title: String(c.title || ""),
    specialAbilities: String(c.specialAbilities || ""),
    memo: String(c.memo || ""),
    updatedAt: c.updatedAt || new Date().toISOString(),
    growthHistory: Array.isArray(c.growthHistory) ? c.growthHistory : [],
    portraits: {
      "00.通常": "",
      "01.笑顔": "",
      "02.困惑": "",
      "03.戦闘": "",
      ...(c.portraits || {})
    },
    items: Array.isArray(c.items) ? c.items : [],
    skills: Array.isArray(c.skills) ? c.skills : []
  };
}

export function parseImportPayload(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (Array.isArray(parsed)) {
    return { characters: parsed.map(normalizeCharacter) };
  }
  if (parsed && Array.isArray(parsed.characters)) {
    return {
      characters: parsed.characters.map(normalizeCharacter),
      results: Array.isArray(parsed.results) ? parsed.results : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : []
    };
  }
  if (parsed && parsed.name) {
    return { characters: [normalizeCharacter(parsed)] };
  }
  throw new Error("対応していないJSON形式です。");
}
