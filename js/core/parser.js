export function normalizeCharacter(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const id = String(src.id || `char-${Date.now()}`);
  const name = String(src.name || src.characterName || "名称未設定").trim();
  const race = String(src.race || "").trim();
  const level = Math.max(1, Number(src.level ?? 1) || 1);

  const hp = Number(src.hp ?? src.currentHp ?? src.maxHp ?? 30);
  const maxHp = Number(src.maxHp ?? src.hp ?? 30);
  const exp = Number(src.exp ?? 0);
  const money = Number(src.money ?? src.gold ?? 0);
  const honor = Number(src.honor ?? 0);

  const portrait = String(src.portrait || src.image || src.imageUrl || "");

  const primary = String(src.colors?.primary || src.accent || "").trim();
  const secondary = String(src.colors?.secondary || "").trim();

  return {
    ...src,
    id,
    name,
    race,
    level,
    hp: Number.isFinite(hp) ? hp : 30,
    maxHp: Number.isFinite(maxHp) ? maxHp : 30,
    exp: Number.isFinite(exp) ? exp : 0,
    money: Number.isFinite(money) ? money : 0,
    honor: Number.isFinite(honor) ? honor : 0,
    portrait,
    image: portrait,
    accent: primary,
    colors: { primary, secondary },
    skills: Array.isArray(src.skills) ? src.skills : [],
    generalSkills: Array.isArray(src.generalSkills) ? src.generalSkills : [],
    items: Array.isArray(src.items) ? src.items : [],
    growthHistory: Array.isArray(src.growthHistory) ? src.growthHistory : [],
    materialCards: src.materialCards && typeof src.materialCards === "object" ? src.materialCards : undefined
  };
}
