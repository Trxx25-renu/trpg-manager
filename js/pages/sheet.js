// ============================================================================
// sheet.js [build: 2026-12-29 two-column-money-equip-geomancer-archive]
// - 左列：立ち絵 → 基本情報（2色カラー） → 技能（A/B累計）・一般技能 → マテリアルカード → ジオマンサー命脈
// - 右列：所持金計算枠（売却/購入/調整） → 装備品（equipped・isConsumableCost・所持数） → 成長歴
// - 下部全幅：折りたたみ式 SS・シナリオリザルト（完結版）アーカイブ
// ============================================================================

import { showToast } from "../components/toast.js";
import {
  MATERIAL_COLORS,
  MATERIAL_RANKS,
  normalizeMaterialCards,
  calcMaterialCardsCost,
  calcSkillsExpSummary
} from "../core/masterData.js";

function toPickerValue(hex, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(String(hex || "").trim()) ? String(hex).trim() : fallback;
}

function normalizeHexInput(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  return s.startsWith("#") ? s : `#${s}`;
}

function normalizeEquipItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((it, idx) => ({
    id: String(it?.id || `eq-${idx}`), name: String(it?.name \vert{}\vert{} ""), category: it?.category === "consumable" ? "consumable" : "equipment", unitPrice: Math.max(0, Number(it?.unitPrice ?? 0)), quantity: Math.max(0, Number(it?.quantity ?? 1)), equipped: Boolean(it?.equipped), isConsumableCost: Boolean(it?.isConsumableCost) })); }  function normalizeArchives(rawArchives) { if (!Array.isArray(rawArchives)) return []; return rawArchives.map((a, idx) => ({ id: String(a?.id \vert{}\vert{} `arc-${idx}`),
    type: a?.type === "ss" ? "ss" : "result",
    date: String(a?.date || ""),
    title: String(a?.title || ""),
    body: String(a?.body || "")
  }));
}

function normalizeGeomancer(raw, skills = []) {
  const hasGeomancerSkill = skills.some((s) =>
    /ジオマンサー|geomancer/i.test(String(s?.name || ""))
  );
  const pulse = raw?.pulse && typeof raw.pulse === "object" ? raw.pulse : {};
  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : hasGeomancerSkill,
    maxPulse: Math.max(0, Number(raw?.maxPulse ?? 3)),
    pulse: {
      heaven: Math.max(0, Number(pulse.heaven ?? 0)),
      earth: Math.max(0, Number(pulse.earth ?? 0)),
      human: Math.max(0, Number(pulse.human ?? 0))
    },
    domains: String(raw?.domains || "")
  };
}

function calcMoneyAdjustment(currentMoney, rawAmount, mode = "adjust") {
  const before = Math.trunc(Number(currentMoney) || 0);
  const num = Math.trunc(Number(rawAmount) || 0);
  let delta = 0;
  if (mode === "sell") {
    delta = Math.abs(num);
  } else if (mode === "buy") {
    delta = -Math.abs(num);
  } else {
    delta = num;
  }
  return { before, delta, after: before + delta };
}

export function renderSheet(root, state) {
  const char = state.getActiveCharacter?.();
  if (!char) {
    root.innerHTML = `<section class="card"><p class="muted">キャラクターが未登録です。設定から追加・読み込みしてください。</p></section>`;
    return;
  }

  const isEdit = Boolean(state.persistent?.settings?.editMode);
  const master = state.persistent?.master || {};
  const masterSkills = Array.isArray(master.skills) ? master.skills : [];
  const masterGeneralSkills = Array.isArray(master.generalSkills) ? master.generalSkills : [];
  const masterItems = Array.isArray(master.items) ? master.items : [];

  const skills = Array.isArray(char.skills) ? char.skills : [];
  const generalSkills = Array.isArray(char.generalSkills) ? char.generalSkills : [];
  const growthHistory = Array.isArray(char.growthHistory) ? char.growthHistory : [];
  const equipItems = normalizeEquipItems(char.items);
  const archives = normalizeArchives(char.archives);
  const materialCards = normalizeMaterialCards(char.materialCards);
  const materialTotalValue = calcMaterialCardsCost(materialCards);
  const geomancer = normalizeGeomancer(char.geomancer, skills);

  const skillExpSummary = calcSkillsExpSummary(skills, masterSkills);
  const expMapByIndex = new Map(skillExpSummary.details.map((d, idx) => [idx, d]));

  const primaryColor = char.colors?.primary || state.persistent?.settings?.accent || "";
  const secondaryColor = char.colors?.secondary || "";
  const portraitSrc = char.portrait || char.image || char.imageUrl || "";

  const hp = Number(char.hp ?? 30);
  const maxHp = Number(char.maxHp ?? 30);
  const exp = Number(char.exp ?? 3000);
  const remainingExp = exp - skillExpSummary.totalExp;
  const money = Number(char.money ?? 1200);
  const honor = Number(char.honor ?? 0);

  const moneyDraft = state.temp?.moneyCalc || { mode: "sell", amount: 0, qty: 1, memo: "" };
  const previewCalc = calcMoneyAdjustment(money, moneyDraft.amount, moneyDraft.mode);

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

  const pulseSum = geomancer.pulse.heaven + geomancer.pulse.earth + geomancer.pulse.human;

  root.innerHTML = `
    <div class="stack" style="gap:var(--space-md, 16px);">
      <div class="sheet-columns">
        <!-- 左カラム：立ち絵 → 基本情報 → 技能・一般技能 → マテリアルカード → ジオマンサー命脈 -->
        <div class="sheet-col sheet-col--resources">
          <section class="card stack">
            <div class="sheet-portrait-frame">
              ${portraitSrc
                ? `<img src="${escapeAttr(portraitSrc)}" alt="${escapeAttr(char.name || "立ち絵")}" />`
                : `<span class="muted">立ち絵未設定</span>`
              }
            </div>
            ${isEdit ? `
              <div class="stack" style="gap:6px;">
                <input type="text" class="input" id="sheet-portrait-url" value="${escapeAttr(portraitSrc.startsWith("data:") ? "" : portraitSrc)}" placeholder="画像URLを入力" />
                <div class="row" style="gap:6px;flex-wrap:wrap;">
                  <label class="pill-btn pill-btn--soft pill-btn--sm" style="cursor:pointer;">
                    画像を選択
                    <input type="file" id="sheet-portrait-file" accept="image/*" hidden />
                  </label>
                  <button type="button" class="pill-btn pill-btn--sm" id="btn-save-portrait-url">URL反映</button>
                  ${portraitSrc ? `<button type="button" class="pill-btn pill-btn--danger pill-btn--sm" id="btn-clear-portrait">解除</button>` : ""}
                </div>
              </div>
            ` : ""}
          </section>

          <section class="card stack">
            <div class="section-head">
              <h2 class="card__title">基本情報</h2>
              <span class="target-badge">${isEdit ? "編集中" : "閲覧"}</span>
            </div>

            <div class="kv-list">
              <div class="kv-row"><span class="kv-label">名前</span><span class="kv-value">${escapeHtml(char.name || "未設定")}</span></div>
              <div class="kv-row"><span class="kv-label">種族</span><span class="kv-value">${escapeHtml(char.race || "未設定")}</span></div>
              <div class="kv-row"><span class="kv-label">レベル</span><span class="kv-value tabular-nums">${Number(char.level || 1)}</span></div>
              <div class="kv-row"><span class="kv-label">HP</span><span class="kv-value tabular-nums">${hp.toLocaleString("ja-JP")} / ${maxHp.toLocaleString("ja-JP")}</span></div>
              <div class="kv-row">
                <span class="kv-label">経験点（累計 / 残）</span>
                <span class="kv-value tabular-nums">${exp.toLocaleString("ja-JP")} <span class="muted">（消費 ${skillExpSummary.totalExp.toLocaleString("ja-JP")} / 残 ${remainingExp.toLocaleString("ja-JP")}）</span></span>
              </div>
              <div class="kv-row"><span class="kv-label">名誉点</span><span class="kv-value tabular-nums">${honor.toLocaleString("ja-JP")}</span></div>
            </div>

            <div class="card" style="padding:10px;background:var(--surface-soft,#f8fafc);">
              <div class="section-head" style="margin-bottom:6px;">
                <h3 class="card__subtitle">テキセカラー（2色）</h3>
                <div class="row" style="gap:4px;flex-wrap:wrap;">
                  ${primaryColor ? `<button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-copy-color="${escapeAttr(primaryColor)}">1色目</button>` : ""}
                  ${secondaryColor ? `<button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-copy-color="${escapeAttr(secondaryColor)}">2色目</button>` : ""}
                </div>
              </div>
              ${isEdit ? `
                <div class="stack" style="gap:6px;">
                  <div class="row" style="gap:6px;">
                    <input type="color" id="color-primary-picker" value="${toPickerValue(primaryColor, "#4f46e5")}" />
                    <input type="text" class="input" id="color-primary-hex" value="${escapeAttr(primaryColor)}" placeholder="#4f46e5" />
                  </div>
                  <div class="row" style="gap:6px;">
                    <input type="color" id="color-secondary-picker" value="${toPickerValue(secondaryColor, "#0ea5e9")}" />
                    <input type="text" class="input" id="color-secondary-hex" value="${escapeAttr(secondaryColor)}" placeholder="#0ea5e9" />
                  </div>
                  <div class="row" style="gap:6px;">
                    <button type="button" class="pill-btn pill-btn--sm" id="btn-save-colors">2色を保存</button>
                    <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-clear-colors">リセット</button>
                  </div>
                </div>
              ` : `
                <div class="row" style="gap:10px;flex-wrap:wrap;">
                  <span class="row" style="gap:4px;"><span style="width:14px;height:14px;border-radius:4px;border:1px solid var(--border,#cbd5e1);background:${escapeAttr(primaryColor || "transparent")};display:inline-block;"></span><strong class="tabular-nums">${escapeHtml(primaryColor || "未設定")}</strong></span>
                  <span class="row" style="gap:4px;"><span style="width:14px;height:14px;border-radius:4px;border:1px solid var(--border,#cbd5e1);background:${escapeAttr(secondaryColor || "transparent")};display:inline-block;"></span><strong class="tabular-nums">${escapeHtml(secondaryColor || "未設定")}</strong></span>
                </div>
              `}
            </div>
          </section>

          <section class="card stack">
            <div class="section-head">
              <h2 class="card__title">技能（A/B累計）</h2>
              <div class="row" style="gap:6px;">
                <span class="target-badge target-badge--subtle tabular-nums">計 ${skillExpSummary.totalExp.toLocaleString("ja-JP")} EXP</span>
                ${isEdit ? `<button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-skill">＋</button>` : ""}
              </div>
            </div>

            ${isEdit ? `
              <div class="stack" id="skill-edit-list">
                ${skills.map((raw, i) => {
                  const s = resolveSkill(raw);
                  return `
                    <div class="skill-edit-row" data-skill-index="${i}">
                      <select class="select" data-field="skillId">
                        <option value="">自由入力</option>
                        ${masterSkills.map((m) => `<option value="${escapeAttr(m.id)}" ${s.skillId === m.id ? "selected" : ""}>${escapeHtml(m.name)} (${m.table})</option>`).join("")}
                      </select>
                      <input type="text" class="input" data-field="name" value="${escapeAttr(s.name)}" placeholder="技能名" />
                      <select class="select" data-field="table">
                        <option value="A" ${s.table === "A" ? "selected" : ""}>A</option>
                        <option value="B" ${s.table === "B" ? "selected" : ""}>B</option>
                      </select>
                      <input type="number" class="input input--sm" data-field="level" value="${s.level}" min="1" max="15" />
                      <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-skill="${i}">削除</button>
                    </div>
                  `;
                }).join("")}
                <button type="button" class="pill-btn pill-btn--sm" id="btn-save-skills">技能を保存</button>
              </div>
            ` : `
              <div class="kv-list">
                ${skills.map((raw, i) => {
                  const s = resolveSkill(raw);
                  const info = expMapByIndex.get(i);
                  const cumText = info?.cumExp !== null && info?.cumExp !== undefined ? `${info.cumExp.toLocaleString("ja-JP")} EXP` : "上限外";
                  return `
                    <div class="kv-row">
                      <span class="kv-label">${escapeHtml(s.name)} <span class="table-badge table-badge--${s.table === "A" ? "a" : "b"}">${s.table}</span></span>
                      <span class="kv-value tabular-nums">Lv.${s.level} <span class="muted">(${cumText})</span></span>
                    </div>
                  `;
                }).join("") || `<span class="muted">技能未登録</span>`}
              </div>
            `}

            <div class="stats-rows">
              <div class="section-head" style="margin-bottom:4px;">
                <strong style="font-size:0.86rem;">一般技能</strong>
                ${isEdit ? `<button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-general-skill">＋</button>` : ""}
              </div>
              ${isEdit ? `
                <div class="stack" id="general-skill-edit-list">
                  ${generalSkills.map((raw, i) => {
                    const g = resolveGeneralSkill(raw);
                    return `
                      <div class="skill-edit-row skill-edit-row--general" data-general-index="${i}">
                        <select class="select" data-field="skillId">
                          <option value="">自由入力</option>
                          ${masterGeneralSkills.map((m) => `<option value="${escapeAttr(m.id)}" ${g.skillId === m.id ? "selected" : ""}>${escapeHtml(m.name)}</option>`).join("")}
                        </select>
                        <input type="text" class="input" data-field="name" value="${escapeAttr(g.name)}" placeholder="一般技能名" />
                        <input type="number" class="input input--sm" data-field="level" value="${g.level}" min="1" max="15" />
                        <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-general="${i}">削除</button>
                      </div>
                    `;
                  }).join("")}
                  <button type="button" class="pill-btn pill-btn--sm" id="btn-save-general-skills">一般技能を保存</button>
                </div>
              ` : `
                <div class="kv-list">
                  ${generalSkills.map((raw) => {
                    const g = resolveGeneralSkill(raw);
                    return `<div class="kv-row"><span class="kv-label">${escapeHtml(g.name)}</span><span class="kv-value tabular-nums">Lv.${g.level}</span></div>`;
                  }).join("") || `<span class="muted">一般技能未登録</span>`}
                </div>
              `}
            </div>
          </section>

          <section class="card stack">
            <div class="section-head">
              <h2 class="card__title">マテリアルカード</h2>
              <span class="target-badge target-badge--subtle tabular-nums">${materialTotalValue.toLocaleString("ja-JP")}G</span>
            </div>
            <div style="overflow-x:auto;">
              <table class="data-table" style="width:100%;border-collapse:collapse;text-align:center;">
                <thead>
                  <tr>
                    <th style="text-align:left;padding:4px;">色</th>
                    ${MATERIAL_RANKS.map((r) => `<th style="padding:4px;font-size:0.78rem;">${r.label}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${MATERIAL_COLORS.map((c) => `
                    <tr>
                      <th style="text-align:left;padding:4px;">${c.label}</th>
                      ${MATERIAL_RANKS.map((r) => {
                        const count = Number(materialCards[c.id][r.id] || 0);
                        return `
                          <td style="padding:4px;">
                            ${isEdit
                              ? `<input type="number" class="input input--sm tabular-nums" style="width:52px;text-align:right;" min="0" data-mc-color="${c.id}" data-mc-rank="${r.id}" value="${count}" />`
                              : `<span class="tabular-nums">${count}</span>`
                            }
                          </td>
                        `;
                      }).join("")}
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
            ${isEdit ? `<button type="button" class="pill-btn pill-btn--sm" id="btn-save-material-cards">マテリアルカードを保存</button>` : ""}
          </section>

          ${geomancer.enabled || isEdit ? `
            <section class="card stack">
              <div class="section-head">
                <h2 class="card__title">ジオマンサー命脈</h2>
                <span class="target-badge target-badge--subtle tabular-nums">計 ${pulseSum} / 上限 ${geomancer.maxPulse}</span>
              </div>
              <div class="kv-grid">
                <div class="kv-item">天：<strong>${geomancer.pulse.heaven}</strong></div>
                <div class="kv-item">地：<strong>${geomancer.pulse.earth}</strong></div>
                <div class="kv-item">人：<strong>${geomancer.pulse.human}</strong></div>
                <div class="kv-item">相域：<span>${escapeHtml(geomancer.domains || "未設定")}</span></div>
              </div>
              ${isEdit ? `
                <div class="stack" style="gap:6px;">
                  <label class="row" style="gap:6px;font-size:0.85rem;">
                    <input type="checkbox" id="geo-enabled" ${geomancer.enabled ? "checked" : ""} />
                    <span>命脈枠を表示する</span>
                  </label>
                  <div class="grid-2" style="gap:6px;">
                    <label class="field"><span class="field__label">天</span><input type="number" class="input input--sm" id="geo-heaven" min="0" value="${geomancer.pulse.heaven}" /></label>
                    <label class="field"><span class="field__label">地</span><input type="number" class="input input--sm" id="geo-earth" min="0" value="${geomancer.pulse.earth}" /></label>
                    <label class="field"><span class="field__label">人</span><input type="number" class="input input--sm" id="geo-human" min="0" value="${geomancer.pulse.human}" /></label>
                    <label class="field"><span class="field__label">上限目安</span><input type="number" class="input input--sm" id="geo-max" min="0" value="${geomancer.maxPulse}" /></label>
                  </div>
                  <input type="text" class="input" id="geo-domains" value="${escapeAttr(geomancer.domains)}" placeholder="相域メモ" />
                  <button type="button" class="pill-btn pill-btn--sm" id="btn-save-geomancer">命脈を保存</button>
                </div>
              ` : ""}
            </section>
          ` : ""}
        </div>

        <!-- 右カラム：所持金計算枠 → 装備品 → 成長歴 -->
        <div class="sheet-col sheet-col--equipment">
          <section class="card stack">
            <div class="section-head">
              <h2 class="card__title">所持金計算枠</h2>
              <strong class="tabular-nums" style="font-size:1.1rem;">${money.toLocaleString("ja-JP")}G</strong>
            </div>

            <div class="grid-2" style="gap:8px;">
              <select class="select" id
