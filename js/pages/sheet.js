// ============================================================================
// sheet.js [build: 2026-12-29 two-column-money-equip-geomancer-max-archive]
// - 左列：立ち絵 → 基本情報（2色カラー） → 技能（A/B累計）・一般技能 → マテリアルカード → ジオマンサー命脈（個別最大値）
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
    id: String(it?.id || `eq-${idx}`),
    name: String(it?.name || ""),
    category: it?.category === "consumable" ? "consumable" : "equipment",
    unitPrice: Math.max(0, Number(it?.unitPrice ?? 0)),
    quantity: Math.max(0, Number(it?.quantity ?? 1)),
    equipped: Boolean(it?.equipped),
    isConsumableCost: Boolean(it?.isConsumableCost)
  }));
}

function normalizeArchives(rawArchives) {
  if (!Array.isArray(rawArchives)) return [];
  return rawArchives.map((a, idx) => ({
    id: String(a?.id || `arc-${idx}`),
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
  const legacyMax = Math.max(0, Number(raw?.maxPulse ?? 3));
  const rawMax = raw?.maxPulseByDomain && typeof raw.maxPulseByDomain === "object"
    ? raw.maxPulseByDomain
    : {};

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : hasGeomancerSkill,
    maxPulse: legacyMax,
    maxPulseByDomain: {
      heaven: Math.max(0, Number(rawMax.heaven ?? legacyMax)),
      earth: Math.max(0, Number(rawMax.earth ?? legacyMax)),
      human: Math.max(0, Number(rawMax.human ?? legacyMax))
    },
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
  const maxPulseSum =
    geomancer.maxPulseByDomain.heaven +
    geomancer.maxPulseByDomain.earth +
    geomancer.maxPulseByDomain.human;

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
                <span class="target-badge target-badge--subtle tabular-nums">計 ${pulseSum} / 上限計 ${maxPulseSum}</span>
              </div>
              <div class="kv-grid">
                ${[
                  { key: "heaven", label: "天" },
                  { key: "earth", label: "地" },
                  { key: "human", label: "人" }
                ].map((d) => {
                  const val = geomancer.pulse[d.key];
                  const maxVal = geomancer.maxPulseByDomain[d.key];
                  const isOver = maxVal > 0 && val > maxVal;
                  return `
                    <div class="kv-item tabular-nums" style="${isOver ? "border-color:#dc2626;color:#dc2626;" : ""}">
                      ${d.label}：<strong>${val}</strong> / <span class="muted">${maxVal}</span>
                    </div>
                  `;
                }).join("")}
                <div class="kv-item">相域：<span>${escapeHtml(geomancer.domains || "未設定")}</span></div>
              </div>
              ${isEdit ? `
                <div class="stack" style="gap:8px;">
                  <label class="row" style="gap:6px;font-size:0.85rem;">
                    <input type="checkbox" id="geo-enabled" ${geomancer.enabled ? "checked" : ""} />
                    <span>命脈枠を表示する</span>
                  </label>
                  <div class="grid-3" style="gap:6px;">
                    <label class="field"><span class="field__label">天（現在）</span><input type="number" class="input input--sm tabular-nums" id="geo-heaven" min="0" value="${geomancer.pulse.heaven}" /></label>
                    <label class="field"><span class="field__label">地（現在）</span><input type="number" class="input input--sm tabular-nums" id="geo-earth" min="0" value="${geomancer.pulse.earth}" /></label>
                    <label class="field"><span class="field__label">人（現在）</span><input type="number" class="input input--sm tabular-nums" id="geo-human" min="0" value="${geomancer.pulse.human}" /></label>
                  </div>
                  <div class="grid-3" style="gap:6px;">
                    <label class="field"><span class="field__label">天（最大）</span><input type="number" class="input input--sm tabular-nums" id="geo-max-heaven" min="0" value="${geomancer.maxPulseByDomain.heaven}" /></label>
                    <label class="field"><span class="field__label">地（最大）</span><input type="number" class="input input--sm tabular-nums" id="geo-max-earth" min="0" value="${geomancer.maxPulseByDomain.earth}" /></label>
                    <label class="field"><span class="field__label">人（最大）</span><input type="number" class="input input--sm tabular-nums" id="geo-max-human" min="0" value="${geomancer.maxPulseByDomain.human}" /></label>
                  </div>
                  <input type="text" class="input" id="geo-domains" value="${escapeAttr(geomancer.domains)}" placeholder="相域メモ" />
                  <button type="button" class="pill-btn pill-btn--sm" id="btn-save-geomancer">命脈・最大値を保存</button>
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
              <select class="select" id="money-mode">
                <option value="sell" ${moneyDraft.mode === "sell" ? "selected" : ""}>売却・受取（＋）</option>
                <option value="buy" ${moneyDraft.mode === "buy" ? "selected" : ""}>購入・支払（－）</option>
                <option value="adjust" ${moneyDraft.mode === "adjust" ? "selected" : ""}>直接調整（±）</option>
              </select>
              <input type="number" class="input tabular-nums" id="money-amount" value="${Number(moneyDraft.amount || 0)}" placeholder="金額（G）" />
            </div>

            <div class="row" style="gap:6px;flex-wrap:wrap;">
              <select class="select" id="money-master-item" style="flex:1;min-width:160px;">
                <option value="">マスター単価から計算…</option>
                ${masterItems.map((m) => `<option value="${Number(m.unitPrice || 0)}">${escapeHtml(m.name)}（${Number(m.unitPrice || 0).toLocaleString("ja-JP")}G）</option>`).join("")}
              </select>
              <input type="number" class="input input--sm tabular-nums" id="money-qty" value="${Math.max(1, Number(moneyDraft.qty || 1))}" min="1" style="width:76px;" />
              <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-apply-unit-price">単価×数</button>
            </div>

            <input type="text" class="input" id="money-memo" value="${escapeAttr(moneyDraft.memo || "")}" placeholder="メモ（例：戦利品売却、宿代、端数調整）" />

            <div class="kv-row" style="background:var(--surface-soft,#f8fafc);padding:8px 10px;border-radius:8px;">
              <span class="kv-label">計算プレビュー</span>
              <span class="kv-value tabular-nums" style="${previewCalc.after < 0 ? "color:#dc2626;" : ""}">
                ${previewCalc.before.toLocaleString("ja-JP")}G
                ${previewCalc.delta >= 0 ? `＋${previewCalc.delta.toLocaleString("ja-JP")}` : `－${Math.abs(previewCalc.delta).toLocaleString("ja-JP")}`}G
                → <strong>${previewCalc.after.toLocaleString("ja-JP")}G</strong>
              </span>
            </div>

            <div class="row" style="gap:8px;flex-wrap:wrap;">
              <button type="button" class="pill-btn pill-btn--sm" id="btn-apply-money">所持金へ反映</button>
            </div>
          </section>

          <section class="card stack">
            <div class="section-head">
              <h2 class="card__title">装備品・所持品</h2>
              ${isEdit ? `<button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-equip">＋ 追加</button>` : ""}
            </div>

            ${isEdit ? `
              <div class="stack" id="equip-edit-list">
                ${equipItems.map((eq, i) => `
                  <div class="card" data-equip-index="${i}" style="padding:10px;background:var(--surface-soft,#f8fafc);">
                    <div class="row" style="gap:6px;flex-wrap:wrap;">
                      <input type="text" class="input" data-field="name" value="${escapeAttr(eq.name)}" placeholder="装備名（例：器用さの腕輪）" style="flex:1;min-width:140px;" />
                      <input type="number" class="input input--sm tabular-nums" data-field="unitPrice" value="${eq.unitPrice}" min="0" placeholder="単価G" style="width:92px;" />
                      <input type="number" class="input input--sm tabular-nums" data-field="quantity" value="${eq.quantity}" min="0" placeholder="数" style="width:68px;" />
                      <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-equip="${i}">削除</button>
                    </div>
                    <div class="row" style="gap:12px;margin-top:8px;flex-wrap:wrap;font-size:0.84rem;">
                      <label class="row" style="gap:4px;"><input type="checkbox" data-field="equipped" ${eq.equipped ? "checked" : ""} /> 装備中</label>
                      <label class="row" style="gap:4px;"><input type="checkbox" data-field="isConsumableCost" ${eq.isConsumableCost ? "checked" : ""} /> 消耗品として計上可（破壊対象）</label>
                    </div>
                  </div>
                `).join("") || `<span class="muted">装備品はまだありません</span>`}
                <button type="button" class="pill-btn pill-btn--sm" id="btn-save-equip">装備品を保存</button>
              </div>
            ` : `
              <div class="kv-list">
                ${equipItems.map((eq) => `
                  <div class="kv-row" style="gap:8px;flex-wrap:wrap;">
                    <span class="kv-label">
                      ${escapeHtml(eq.name || "名称未設定")}
                      ${eq.equipped ? `<span class="target-badge target-badge--subtle" style="margin-left:4px;">装備中</span>` : ""}
                      ${eq.isConsumableCost ? `<span class="target-badge" style="margin-left:4px;">破壊計上可</span>` : ""}
                    </span>
                    <span class="kv-value tabular-nums">×${eq.quantity} <span class="muted">（${eq.unitPrice.toLocaleString("ja-JP")}G）</span></span>
                  </div>
                `).join("") || `<span class="muted">装備品は未登録です（編集中から追加できます）</span>`}
              </div>
            `}
          </section>

          <section class="card stack">
            <div class="section-head">
              <h2 class="card__title">成長歴（リザルト）</h2>
              <a class="pill-btn pill-btn--soft pill-btn--sm" href="#result">リザルト登録へ</a>
            </div>
            <div class="stack">
              ${growthHistory.map((h) => `
                <div class="result-item stack">
                  <div class="result-item__top">
                    <strong>${escapeHtml(h.date || "")} ${escapeHtml(h.title || "セッション")}</strong>
                    ${h.growth ? `<span class="target-badge target-badge--subtle">${escapeHtml(h.growth)}</span>` : ""}
                  </div>
                  <div class="muted tabular-nums">
                    EXP +${Number(h.exp || 0).toLocaleString("ja-JP")} /
                    G +${Number(h.money || 0).toLocaleString("ja-JP")} /
                    名誉 +${Number(h.honor || 0).toLocaleString("ja-JP")}
                  </div>
                </div>
              `).join("") || `<span class="muted">成長歴はまだありません</span>`}
            </div>
          </section>
        </div>
      </div>

      <!-- 下部全幅：折りたたみ式 SS・シナリオリザルト（完結版）アーカイブ -->
      <section class="card">
        <details class="accordion-details" ${isEdit ? "open" : ""}>
          <summary style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0;">
            <span>SS・シナリオリザルト（完結版）</span>
            <span class="target-badge target-badge--subtle tabular-nums">${archives.length} 件</span>
          </summary>

          <div class="stack" style="margin-top:12px;">
            ${isEdit ? `
              <div class="row" style="justify-content:flex-end;gap:6px;">
                <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-archive-result">＋ シナリオリザルト追加</button>
                <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-archive-ss">＋ SS追加</button>
              </div>
              <div class="stack" id="archive-edit-list">
                ${archives.map((arc, i) => `
                  <div class="card stack" data-archive-index="${i}" style="padding:10px;background:var(--surface-soft,#f8fafc);gap:8px;">
                    <div class="row" style="gap:6px;flex-wrap:wrap;">
                      <select class="select" data-field="type" style="width:150px;">
                        <option value="result" ${arc.type === "result" ? "selected" : ""}>シナリオリザルト</option>
                        <option value="ss" ${arc.type === "ss" ? "selected" : ""}>SS</option>
                      </select>
                      <input type="text" class="input" data-field="date" value="${escapeAttr(arc.date)}" placeholder="日付（例：2026-12-29）" style="width:140px;" />
                      <input type="text" class="input" data-field="title" value="${escapeAttr(arc.title)}" placeholder="タイトル" style="flex:1;min-width:160px;" />
                      <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-archive="${i}">削除</button>
                    </div>
                    <textarea class="textarea" data-field="body" placeholder="完結版の内容・本文" rows="4">${escapeHtml(arc.body)}</textarea>
                  </div>
                `).join("") || `<span class="muted">アーカイブはまだありません</span>`}
                <button type="button" class="pill-btn pill-btn--sm" id="btn-save-archives">アーカイブを保存</button>
              </div>
            ` : `
              ${archives.length ? `
                <div class="stack" style="gap:8px;">
                  ${archives.map((arc) => `
                    <details class="accordion-details">
                      <summary style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 0;">
                        <span>
                          <span class="target-badge ${arc.type === "ss" ? "target-badge--subtle" : ""}" style="margin-right:6px;">
                            ${arc.type === "ss" ? "SS" : "リザルト"}
                          </span>
                          <strong>${escapeHtml(arc.title || "無題")}</strong>
                        </span>
                        <span class="muted tabular-nums" style="font-size:0.8em;">${escapeHtml(arc.date || "")}</span>
                      </summary>
                      <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-subtle,#e5e7eb);white-space:pre-wrap;font-size:var(--fs-sm);line-height:1.65;">${escapeHtml(arc.body || "")}</div>
                    </details>
                  `).join("")}
                </div>
              ` : `<span class="muted">登録されているSS・シナリオリザルト（完結版）はまだありません（編集中から追加できます）。</span>`}
            `}
          </div>
        </details>
      </section>
    </div>
  `;

  // カラーコピー・保存
  root.querySelectorAll("[data-copy-color]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.dataset.copyColor || "";
      try { await navigator.clipboard?.writeText(code); showToast(`${code} をコピーしました`); }
      catch { showToast(code); }
    });
  });

  const primaryPicker = root.querySelector("#color-primary-picker");
  const primaryHex = root.querySelector("#color-primary-hex");
  primaryPicker?.addEventListener("input", () => { if (primaryHex) primaryHex.value = primaryPicker.value; });
  primaryHex?.addEventListener("input", () => {
    const v = normalizeHexInput(primaryHex.value);
    if (primaryPicker && /^#[0-9a-fA-F]{6}$/.test(v)) primaryPicker.value = v;
  });

  const secondaryPicker = root.querySelector("#color-secondary-picker");
  const secondaryHex = root.querySelector("#color-secondary-hex");
  secondaryPicker?.addEventListener("input", () => { if (secondaryHex) secondaryHex.value = secondaryPicker.value; });
  secondaryHex?.addEventListener("input", () => {
    const v = normalizeHexInput(secondaryHex.value);
    if (secondaryPicker && /^#[0-9a-fA-F]{6}$/.test(v)) secondaryPicker.value = v;
  });

  root.querySelector("#btn-save-colors")?.addEventListener("click", () => {
    const primary = normalizeHexInput(primaryHex?.value || "");
    const secondary = normalizeHexInput(secondaryHex?.value || "");
    state.updateCharacter(char.id, { accent: primary, colors: { primary, secondary } });
    showToast("テキセカラー（2色）を保存しました");
  });

  root.querySelector("#btn-clear-colors")?.addEventListener("click", () => {
    state.updateCharacter(char.id, { accent: "", colors: { primary: "", secondary: "" } });
    showToast("テキセカラーをリセットしました");
  });

  // 立ち絵
  root.querySelector("#btn-save-portrait-url")?.addEventListener("click", () => {
    const url = String(root.querySelector("#sheet-portrait-url")?.value || "").trim();
    state.updateCharacter(char.id, { portrait: url, image: url });
    showToast("立ち絵URLを保存しました");
  });

  root.querySelector("#sheet-portrait-file")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      state.updateCharacter(char.id, { portrait: dataUrl, image: dataUrl });
      showToast("立ち絵画像を反映しました");
    };
    reader.readAsDataURL(file);
  });

  root.querySelector("#btn-clear-portrait")?.addEventListener("click", () => {
    state.updateCharacter(char.id, { portrait: "", image: "", imageUrl: "" });
    showToast("立ち絵を解除しました");
  });

  // 技能
  root.querySelectorAll('[data-skill-index] select[data-field="skillId"]').forEach((sel) => {
    sel.addEventListener("change", () => {
      const row = sel.closest("[data-skill-index]");
      const ref = masterSkills.find((m) => m.id === sel.value);
      if (ref && row) {
        row.querySelector('[data-field="name"]').value = ref.name;
        row.querySelector('[data-field="table"]').value = ref.table === "A" ? "A" : "B";
      }
    });
  });

  root.querySelector("#btn-add-skill")?.addEventListener("click", () => {
    state.updateCharacter(char.id, { skills: [...skills, { skillId: "", name: "", level: 1, table: "B" }] });
  });

  root.querySelectorAll("[data-remove-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeSkill);
      state.updateCharacter(char.id, { skills: skills.filter((_, i) => i !== idx) });
    });
  });

  root.querySelector("#btn-save-skills")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-skill-index]"));
    const next = rows.map((row) => {
      const skillId = String(row.querySelector('[data-field="skillId"]')?.value || "");
      const ref = masterSkills.find((m) => m.id === skillId);
      const name = String(row.querySelector('[data-field="name"]')?.value || ref?.name || "").trim();
      const table = row.querySelector('[data-field="table"]')?.value === "A" ? "A" : "B";
      const level = Number(row.querySelector('[data-field="level"]')?.value || 1);
      return { skillId, name, table, level };
    }).filter((s) => s.name !== "" || s.skillId !== "");
    state.updateCharacter(char.id, { skills: next });
    showToast("技能（A/B累計）を保存しました");
  });

  // 一般技能
  root.querySelectorAll('[data-general-index] select[data-field="skillId"]').forEach((sel) => {
    sel.addEventListener("change", () => {
      const row = sel.closest("[data-general-index]");
      const ref = masterGeneralSkills.find((m) => m.id === sel.value);
      if (ref && row) row.querySelector('[data-field="name"]').value = ref.name;
    });
  });

  root.querySelector("#btn-add-general-skill")?.addEventListener("click", () => {
    state.updateCharacter(char.id, { generalSkills: [...generalSkills, { skillId: "", name: "", level: 1 }] });
  });

  root.querySelectorAll("[data-remove-general]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeGeneral);
      state.updateCharacter(char.id, { generalSkills: generalSkills.filter((_, i) => i !== idx) });
    });
  });

  root.querySelector("#btn-save-general-skills")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-general-index]"));
    const next = rows.map((row) => {
      const skillId = String(row.querySelector('[data-field="skillId"]')?.value || "");
      const ref = masterGeneralSkills.find((m) => m.id === skillId);
      const name = String(row.querySelector('[data-field="name"]')?.value || ref?.name || "").trim();
      const level = Number(row.querySelector('[data-field="level"]')?.value || 1);
      return { skillId, name, level };
    }).filter((g) => g.name !== "" || g.skillId !== "");
    state.updateCharacter(char.id, { generalSkills: next });
    showToast("一般技能を保存しました");
  });

  // マテリアルカード
  root.querySelector("#btn-save-material-cards")?.addEventListener("click", () => {
    const nextCards = normalizeMaterialCards(materialCards);
    root.querySelectorAll("[data-mc-color][data-mc-rank]").forEach((input) => {
      nextCards[input.dataset.mcColor][input.dataset.mcRank] = Math.max(0, Number(input.value || 0));
    });
    state.updateCharacter(char.id, { materialCards: nextCards });
    showToast("マテリアルカードを保存しました");
  });

  // ジオマンサー命脈（個別最大値）
  root.querySelector("#btn-save-geomancer")?.addEventListener("click", () => {
    const nextMax = {
      heaven: Math.max(0, Number(root.querySelector("#geo-max-heaven")?.value || 0)),
      earth: Math.max(0, Number(root.querySelector("#geo-max-earth")?.value || 0)),
      human: Math.max(0, Number(root.querySelector("#geo-max-human")?.value || 0))
    };
    const nextGeo = {
      enabled: Boolean(root.querySelector("#geo-enabled")?.checked),
      maxPulse: Math.max(nextMax.heaven, nextMax.earth, nextMax.human),
      maxPulseByDomain: nextMax,
      pulse: {
        heaven: Math.max(0, Number(root.querySelector("#geo-heaven")?.value || 0)),
        earth: Math.max(0, Number(root.querySelector("#geo-earth")?.value || 0)),
        human: Math.max(0, Number(root.querySelector("#geo-human")?.value || 0))
      },
      domains: String(root.querySelector("#geo-domains")?.value || "").trim()
    };
    state.updateCharacter(char.id, { geomancer: nextGeo });
    showToast("命脈・個別最大値を保存しました");
  });

  // 所持金計算枠
  const syncMoneyDraft = () => {
    state.temp = state.temp || {};
    state.temp.moneyCalc = {
      mode: root.querySelector("#money-mode")?.value || "sell",
      amount: Number(root.querySelector("#money-amount")?.value || 0),
      qty: Math.max(1, Number(root.querySelector("#money-qty")?.value || 1)),
      memo: String(root.querySelector("#money-memo")?.value || "")
    };
  };

  root.querySelector("#btn-apply-unit-price")?.addEventListener("click", () => {
    const price = Math.max(0, Number(root.querySelector("#money-master-item")?.value || 0));
    const qty = Math.max(1, Number(root.querySelector("#money-qty")?.value || 1));
    const amountInput = root.querySelector("#money-amount");
    if (amountInput) amountInput.value = String(price * qty);
    syncMoneyDraft();
    renderSheet(root, state);
  });

  ["#money-mode", "#money-amount", "#money-memo"].forEach((sel) => {
    root.querySelector(sel)?.addEventListener("change", () => {
      syncMoneyDraft();
      renderSheet(root, state);
    });
  });

  root.querySelector("#btn-apply-money")?.addEventListener("click", () => {
    syncMoneyDraft();
    const calc = calcMoneyAdjustment(money, moneyDraft.amount, moneyDraft.mode);
    state.updateCharacter(char.id, { money: calc.after });
    state.temp.moneyCalc = { mode: moneyDraft.mode, amount: 0, qty: 1, memo: "" };
    showToast(`所持金を ${calc.after.toLocaleString("ja-JP")}G に更新しました`);
  });

  // 装備品
  root.querySelector("#btn-add-equip")?.addEventListener("click", () => {
    const next = [
      ...equipItems,
      { id: `eq-${Date.now().toString(36)}`, name: "", category: "equipment", unitPrice: 0, quantity: 1, equipped: false, isConsumableCost: false }
    ];
    state.updateCharacter(char.id, { items: next });
  });

  root.querySelectorAll("[data-remove-equip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeEquip);
      state.updateCharacter(char.id, { items: equipItems.filter((_, i) => i !== idx) });
    });
  });

  root.querySelector("#btn-save-equip")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-equip-index]"));
    const next = rows.map((row, i) => {
      const prev = equipItems[i] || {};
      const name = String(row.querySelector('[data-field="name"]')?.value || "").trim();
      return {
        id: prev.id || `eq-${i}`,
        name,
        category: "equipment",
        unitPrice: Math.max(0, Number(row.querySelector('[data-field="unitPrice"]')?.value || 0)),
        quantity: Math.max(0, Number(row.querySelector('[data-field="quantity"]')?.value || 0)),
        equipped: Boolean(row.querySelector('[data-field="equipped"]')?.checked),
        isConsumableCost: Boolean(row.querySelector('[data-field="isConsumableCost"]')?.checked)
      };
    }).filter((eq) => eq.name !== "");
    state.updateCharacter(char.id, { items: next });
    showToast("装備品を保存しました");
  });

  // SS・シナリオリザルト（完結版）アーカイブ
  const addArchive = (type) => {
    const next = [
      ...archives,
      {
        id: `arc-${Date.now().toString(36)}`,
        type,
        date: "",
        title: "",
        body: ""
      }
    ];
    state.updateCharacter(char.id, { archives: next });
  };

  root.querySelector("#btn-add-archive-result")?.addEventListener("click", () => addArchive("result"));
  root.querySelector("#btn-add-archive-ss")?.addEventListener("click", () => addArchive("ss"));

  root.querySelectorAll("[data-remove-archive]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeArchive);
      state.updateCharacter(char.id, { archives: archives.filter((_, i) => i !== idx) });
    });
  });

  root.querySelector("#btn-save-archives")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-archive-index]"));
    const next = rows.map((row, i) => {
      const prev = archives[i] || {};
      return {
        id: prev.id || `arc-${i}`,
        type: row.querySelector('[data-field="type"]')?.value === "ss" ? "ss" : "result",
        date: String(row.querySelector('[data-field="date"]')?.value || "").trim(),
        title: String(row.querySelector('[data-field="title"]')?.value || "").trim(),
        body: String(row.querySelector('[data-field="body"]')?.value || "")
      };
    }).filter((a) => a.title !== "" || a.body.trim() !== "");
    state.updateCharacter(char.id, { archives: next });
    showToast("SS・シナリオリザルトを保存しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
