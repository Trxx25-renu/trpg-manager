import { showToast } from "../components/toast.js";
import {
  MATERIAL_COLORS,
  MATERIAL_RANKS,
  normalizeMaterialCards,
  calcMaterialCardsCost
} from "../core/masterData.js";

export function renderSheet(root, state) {
  const char = state.getActiveCharacter();
  if (!char) {
    root.innerHTML = `<section class="card"><p class="muted">キャラクターが未登録です。設定から追加・読み込みしてください。</p></section>`;
    return;
  }

  const isEdit = Boolean(state.persistent?.settings?.editMode);
  const master = state.persistent?.master || {};
  const masterSkills = Array.isArray(master.skills) ? master.skills : [];
  const masterGeneralSkills = Array.isArray(master.generalSkills) ? master.generalSkills : [];

  const skills = Array.isArray(char.skills) ? char.skills : [];
  const generalSkills = Array.isArray(char.generalSkills) ? char.generalSkills : [];
  const growthHistory = Array.isArray(char.growthHistory) ? char.growthHistory : [];
  const materialCards = normalizeMaterialCards(char.materialCards);
  const materialTotalValue = calcMaterialCardsCost(materialCards);

  const portraitSrc = char.portrait || char.image || char.imageUrl || "";
  const hp = Number(char.hp ?? 30);
  const maxHp = Number(char.maxHp ?? 30);
  const exp = Number(char.exp ?? 3000);
  const money = Number(char.money ?? 1200);
  const honor = Number(char.honor ?? 0);

  // 技能をマスター情報と結合して解決（skillId 参照・直接入力の両対応）
  const resolveSkill = (s) => {
    const byId = s.skillId ? masterSkills.find((m) => m.id === s.skillId) : null;
    const byName = !byId && s.name ? masterSkills.find((m) => m.name === s.name) : null;
    const ref = byId || byName;
    return {
      skillId: s.skillId || ref?.id || "",
      name: s.name || ref?.name || "名称未設定",
      table: (s.table || ref?.table) === "A" ? "A" : "B",
      level: Number(s.level || 1)
    };
  };

  const resolveGeneralSkill = (g) => {
    const byId = g.skillId ? masterGeneralSkills.find((m) => m.id === g.skillId) : null;
    const byName = !byId && g.name ? masterGeneralSkills.find((m) => m.name === g.name) : null;
    const ref = byId || byName;
    return {
      skillId: g.skillId || ref?.id || "",
      name: g.name || ref?.name || "名称未設定",
      level: Number(g.level || 1)
    };
  };

  root.innerHTML = `
    <div class="stack">
      <!-- 1. 基本情報＋立ち絵表示 -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">基本情報</h2>
          <span class="target-badge">${isEdit ? "編集中" : "閲覧"}</span>
        </div>

        <div class="sheet-hero" style="display:grid;grid-template-columns:minmax(160px, 240px) 1fr;gap:16px;align-items:start;">
          <div class="stack" style="gap:8px;">
            <div class="sheet-portrait-box" style="width:100%;aspect-ratio:1/2;border-radius:10px;border:1px solid var(--border,#e5e7eb);background:var(--surface-soft,#f8fafc);overflow:hidden;display:flex;align-items:center;justify-content:center;">
              ${portraitSrc
                ? `<img src="${escapeAttr(portraitSrc)}" alt="${escapeAttr(char.name || "立ち絵")}" style="width:100%;height:100%;object-fit:contain;object-position:center top;display:block;" />`
                : `<span class="muted" style="font-size:0.85rem;">立ち絵未設定</span>`
              }
            </div>
            ${isEdit ? `
              <input type="text" class="input" id="sheet-portrait-url" value="${escapeAttr(portraitSrc.startsWith("data:") ? "" : portraitSrc)}" placeholder="画像URLを入力" />
              <div class="row" style="gap:6px;">
                <label class="pill-btn pill-btn--soft pill-btn--sm" style="cursor:pointer;">
                  画像を選択
                  <input type="file" id="sheet-portrait-file" accept="image/*" hidden />
                </label>
                ${portraitSrc ? `<button type="button" class="pill-btn pill-btn--danger pill-btn--sm" id="btn-clear-portrait">解除</button>` : ""}
              </div>
              <button type="button" class="pill-btn pill-btn--sm" id="btn-save-portrait-url">URLを反映</button>
            ` : ""}
          </div>

          <div class="kv-list">
            <div class="kv-row">
              <span class="kv-label">名前</span>
              <span class="kv-value">${escapeHtml(char.name || "未設定")}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">種族</span>
              <span class="kv-value">${escapeHtml(char.race || "未設定")}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">レベル</span>
              <span class="kv-value tabular-nums">${Number(char.level || 1)}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">HP</span>
              <span class="kv-value tabular-nums">${hp.toLocaleString("ja-JP")} / ${maxHp.toLocaleString("ja-JP")}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">経験点</span>
              <span class="kv-value tabular-nums">${exp.toLocaleString("ja-JP")}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">所持金</span>
              <span class="kv-value tabular-nums">${money.toLocaleString("ja-JP")}G</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">名誉点</span>
              <span class="kv-value tabular-nums">${honor.toLocaleString("ja-JP")}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. 技能（共通マスター＋テーブルA/B）＆一般技能 -->
      <div class="grid-2">
        <section class="card stack">
          <div class="section-head">
            <h2 class="card__title">技能</h2>
            ${isEdit ? `<button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-skill">＋ 追加</button>` : ""}
          </div>

          ${isEdit ? `
            <div class="stack" id="skill-edit-list">
              ${skills.map((raw, i) => {
                const s = resolveSkill(raw);
                return `
                  <div class="skill-edit-row" data-skill-index="${i}">
                    <select class="select" data-field="skillId" aria-label="技能選択">
                      <option value="">（自由入力／未選択）</option>
                      ${masterSkills.map((m) => `
                        <option value="${escapeAttr(m.id)}" ${s.skillId === m.id ? "selected" : ""}>
                          ${escapeHtml(m.name)} (${m.table})
                        </
