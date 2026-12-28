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
    const owned = Math.max(0, Number(eq.quantity ?? 1));
    const used = Math.max(0, Number(usedEquips[id] || 0));
    const price = Math.max(0, Number(eq.unitPrice || 0));
    const cost = used * price;
    usedCost += cost;
    equipUsedCost += cost;
    if (used > owned) {
      const lack = used - owned;
      restockCost += lack * price;
      shortages.push({ label: eq.name || "装備品", lack, cost: lack * price });
    }
  }

  return {
    usedCost,
    restockCost,
    materialUsedCost,
    itemUsedCost,
    equipUsedCost,
    shortages
  };
}

export function renderBattle(root, state) {
  const chars = state.persistent?.characters || [];
  const activeChar = state.getActiveCharacter?.() || chars[0] || null;
  if (!activeChar) {
    root.innerHTML = `<section class="card"><p class="muted">キャラクターが未登録です。設定から追加・読み込みしてください。</p></section>`;
    return;
  }

  const battleTemp = state.temp?.battle || {};
  const isSameChar = battleTemp.characterId === activeChar.id;

  const ownedCards = normalizeMaterialCards(activeChar.materialCards);
  const usedMaterials = isSameChar
    ? normalizeUsedMaterials(battleTemp.usedMaterials)
    : createEmptyMaterialCards();
  const showMaterialSection =
    hasAnyMaterialCards(ownedCards) || hasAnyMaterialCards(usedMaterials);

  const usedItems = isSameChar ? normalizeCountMap(battleTemp.usedItems) : {};
  const usedEquips = isSameChar ? normalizeCountMap(battleTemp.usedEquips) : {};
  const activeGeograph = isSameChar
    ? normalizeActiveGeograph(battleTemp.geograph)
    : normalizeActiveGeograph(null);

  const ownedGeographs = getOwnedGeographs(activeChar);
  const availableGeographs = Array.from(new Set([...GEOGRAPH_PRESETS, ...ownedGeographs]));
  const showGeomancer = isGeomancerChar(activeChar);
  const showGeographSection =
    availableGeographs.length > 0 || Boolean(activeGeograph.name);

  const charPulse = normalizePulse(activeChar.geomancer?.pulse);
  const pulse = isSameChar && battleTemp.pulse !== undefined
    ? normalizePulse(battleTemp.pulse)
    : charPulse;

  const charMaxPulse = normalizeMaxPulse(activeChar.geomancer);
  const maxPulseByDomain = isSameChar && battleTemp.maxPulseByDomain !== undefined
    ? normalizePulse(battleTemp.maxPulseByDomain)
    : charMaxPulse;

  const pulseInputs = isSameChar && battleTemp.pulseInputs
    ? {
        roundStart: normalizePulse(battleTemp.pulseInputs.roundStart),
        deployGain: normalizePulse(battleTemp.pulseInputs.deployGain),
        spend: normalizePulse(battleTemp.pulseInputs.spend)
      }
    : {
        roundStart: { heaven: 0, earth: 0, human: 0 },
        deployGain: { heaven: 0, earth: 0, human: 0 },
        spend: { heaven: 0, earth: 0, human: 0 }
      };

  const pulseSum = pulse.heaven + pulse.earth + pulse.human;
  const maxPulseSum =
    maxPulseByDomain.heaven + maxPulseByDomain.earth + maxPulseByDomain.human;

  const battleMemo = isSameChar ? String(battleTemp.memo || "") : "";
  const hp = Number(isSameChar && battleTemp.hp !== undefined ? battleTemp.hp : activeChar.hp ?? 30);
  const maxHp = Number(activeChar.maxHp ?? 30);

  const masterItems = (state.persistent?.master?.items || []).filter(
    (it) => (it.category || "consumable") === "consumable"
  );
  const breakableEquips = getBreakableEquippedItems(activeChar.items);

  const costs = calcBattleCosts({
    ownedCards,
    usedMaterials,
    masterItems,
    usedItems,
    breakableEquips,
    usedEquips
  });

  const syncBattleTemp = (patch = {}) => {
    state.updateTempBattle?.({
      characterId: activeChar.id,
      hp,
      usedMaterials,
      usedItems,
      usedEquips,
      geograph: activeGeograph,
      pulse,
      maxPulseByDomain,
      pulseInputs,
      memo: battleMemo,
      ...patch
    });
  };

  root.innerHTML = `
    <div class="stack">
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">戦闘管理</h2>
          <span class="target-badge">対象：${escapeHtml(activeChar.name || "未設定")}</span>
        </div>

        <div class="grid-3">
          <div class="card" style="padding:12px;background:var(--surface-soft,#f8fafc);">
            <div class="muted" style="font-size:0.82rem;">HP</div>
            <div class="row" style="gap:6px;margin-top:6px;">
              <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-hp-delta="-5">-5</button>
              <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-hp-delta="-1">-1</button>
              <strong class="tabular-nums">${hp.toLocaleString("ja-JP")} / ${maxHp.toLocaleString("ja-JP")}</strong>
              <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-hp-delta="1">+1</button>
              <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-hp-delta="5">+5</button>
            </div>
          </div>

          <div class="card" style="padding:12px;background:var(--surface-soft,#f8fafc);">
            <div class="muted" style="font-size:0.82rem;">使用費用（今回）</div>
            <strong class="tabular-nums" style="font-size:1.15rem;">${costs.usedCost.toLocaleString("ja-JP")}G</strong>
            <div class="muted" style="font-size:0.75rem;">
              カード ${costs.materialUsedCost.toLocaleString("ja-JP")} / 消耗 ${costs.itemUsedCost.toLocaleString("ja-JP")} / 装備 ${costs.equipUsedCost.toLocaleString("ja-JP")}
            </div>
          </div>

          <div class="card" style="padding:12px;background:var(--surface-soft,#f8fafc);${costs.restockCost > 0 ? "border-color:#dc2626;" : ""}">
            <div class="muted" style="font-size:0.82rem;">補填費用（在庫不足分）</div>
            <strong class="tabular-nums" style="font-size:1.15rem;${costs.restockCost > 0 ? "color:#dc2626;" : ""}">
              ${costs.restockCost.toLocaleString("ja-JP")}G
            </strong>
            <div class="muted" style="font-size:0.75rem;">
              ${costs.shortages.length ? `不足 ${costs.shortages.length} 件` : "在庫OK"}
            </div>
          </div>
        </div>

        ${costs.shortages.length ? `
          <div style="font-size:0.82rem;color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;">
            <strong>在庫不足（要補填）：</strong>
            ${costs.shortages.map((s) => `${escapeHtml(s.label)} ×${s.lack}（${s.cost.toLocaleString("ja-JP")}G）`).join("、")}
          </div>
        ` : ""}
      </section>

      ${showGeographSection ? `
        <section class="card stack">
          <div class="section-head">
            <h2 class="card__title">展開中のジオグラフ</h2>
            <div class="row" style="gap:6px;">
              <span class="target-badge target-badge--subtle">
                ${activeGeograph.name ? escapeHtml(activeGeograph.name) : "未展開"}
              </span>
              ${activeGeograph.name ? `
                <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-clear-geograph">展開解除</button>
              ` : ""}
            </div>
          </div>

          <div class="grid-2" style="gap:8px;">
            <select class="select" id="battle-geograph-select">
              <option value="">ジオグラフを選択…</option>
              ${availableGeographs.map((g) => `
                <option value="${escapeAttr(g)}" ${activeGeograph.name === g ? "selected" : ""}>${escapeHtml(g)}</option>
              `).join("")}
            </select>
            <input
              type="text"
              class="input"
              id="battle-geograph-domain"
              value="${escapeAttr(activeGeograph.domain)}"
              placeholder="相域・効果メモ（例：天相：降雷 / 地相：泥濘）"
            />
          </div>

          <div class="row" style="gap:6px;flex-wrap:wrap;">
            <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-save-geograph">展開を反映</button>
          </div>

          ${showGeomancer ? `
            <div class="card stack" style="padding:10px;background:var(--surface-soft,#f8fafc);gap:8px;">
              <div class="section-head" style="margin-bottom:0;">
                <strong style="font-size:0.9rem;">命脈点計算（天・地・人／個別最大値）</strong>
                <span class="target-badge target-badge--subtle tabular-nums">
                  計 ${pulseSum} / 上限計 ${maxPulseSum}
                </span>
              </div>

              <div class="grid-3">
                ${[
                  { key: "heaven", label: "天" },
                  { key: "earth", label: "地" },
                  { key: "human", label: "人" }
                ].map((p) => {
                  const val = Number(pulse[p.key] || 0);
                  const maxVal = Number(maxPulseByDomain[p.key] || 0);
                  const isOver = maxVal > 0 && val > maxVal;
                  return `
                    <div class="card" style="padding:8px 10px;background:var(--bg-elevated,#fff);${isOver ? "border-color:#dc2626;" : ""}">
                      <div class="row" style="justify-content:space-between;font-size:0.78rem;">
                        <span class="muted">${p.label}の命脈</span>
                        <span class="tabular-nums" style="${isOver ? "color:#dc2626;font-weight:700;" : "color:var(--text-muted,#6b7280);"}">
                          上限 ${maxVal}
                        </span>
                      </div>
                      <div class="row" style="justify-content:space-between;margin-top:4px;gap:4px;">
                        <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-pulse-key="${p.key}" data-pulse-delta="-1" ${val <= 0 ? "disabled" : ""}>-</button>
                        <strong class="tabular-nums" style="min-width:22px;text-align:center;">${val}</strong>
                        <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-pulse-key="${p.key}" data-pulse-delta="1">+</button>
                      </div>
                      <div class="row" style="justify-content:space-between;margin-top:6px;gap:4px;font-size:0.75rem;">
                        <span class="muted">最大値</span>
                        <div class="row" style="gap:3px;">
                          <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-pulse-max-key="${p.key}" data-pulse-max-delta="-1" ${maxVal <= 0 ? "disabled" : ""}>-</button>
                          <span class="tabular-nums" style="min-width:18px;text-align:center;">${maxVal}</span>
                          <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-pulse-max-key="${p.key}" data-pulse-max-delta="1">+</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>

              <div class="grid-3" style="gap:8px;">
                ${[
                  { key: "roundStart", title: "ラウンド最初の獲得", btn: "開始獲得を適用", sign: 1 },
                  { key: "deployGain", title: "展開時の獲得", btn: "展開獲得を適用", sign: 1 },
                  { key: "spend", title: "消費", btn: "消費を適用", sign: -1 }
                ].map((box) => {
                  const inp = pulseInputs[box.key];
                  return `
                    <div class="card stack" style="padding:10px;background:var(--bg-elevated,#fff);gap:6px;">
                      <strong style="font-size:0.84rem;">${box.title}</strong>
                      <div class="row" style="gap:4px;">
                        <input type="number" class="input input--sm tabular-nums" min="0" data-pulse-input="${box.key}:heaven" value="${inp.heaven}" placeholder="天" />
                        <input type="number" class="input input--sm tabular-nums" min="0" data-pulse-input="${box.key}:earth" value="${inp.earth}" placeholder="地" />
                        <input type="number" class="input input--sm tabular-nums" min="0" data-pulse-input="${box.key}:human" value="${inp.human}" placeholder="人" />
                      </div>
                      <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-apply-pulse-input="${box.key}" data-pulse-sign="${box.sign}">
                        ${box.btn}
                      </button>
                    </div>
                  `;
                }).join("")}
              </div>

              <div class="row" style="gap:6px;flex-wrap:wrap;">
                <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-apply-pulse-to-char">命脈・最大値をキャラへ確定反映</button>
                <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-reset-pulse-temp">シート値に戻す</button>
              </div>
            </div>
          ` : ""}
        </section>
      ` : ""}

      <!-- 装備中の破壊・消費候補（指輪など） -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">装備中の破壊・消費候補（指輪など）</h2>
          <span class="target-badge target-badge--subtle tabular-nums">${costs.equipUsedCost.toLocaleString("ja-JP")}G</span>
        </div>

        ${breakableEquips.length ? `
          <div class="kv-list">
            ${breakableEquips.map((eq) => {
              const id = eq.id || eq.name;
              const owned = Math.max(0, Number(eq.quantity ?? 1));
              const used = Number(usedEquips[id] || 0);
              const remain = owned - used;
              const price = Math.max(0, Number(eq.unitPrice || 0));
              return `
                <div class="kv-row" style="gap:10px;flex-wrap:wrap;">
                  <span class="kv-label">
                    ${escapeHtml(eq.name || "装備品")}
                    <span class="muted tabular-nums" style="margin-left:6px;">${price.toLocaleString("ja-JP")}G</span>
                    <span class="tabular-nums" style="margin-left:6px;font-size:0.76rem;${remain < 0 ? "color:#dc2626;font-weight:700;" : "color:var(--text-muted,#6b7280);"}">
                      残 ${remain} / 所持 ${owned}${remain < 0 ? "（不足）" : ""}
                    </span>
                  </span>
                  <div class="row" style="gap:6px;">
                    <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-eq-step="-1" data-eq-id="${escapeAttr(id)}" ${used <= 0 ? "disabled" : ""}>-</button>
                    <span class="tabular-nums" style="min-width:24px;text-align:center;">${used}</span>
                    <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-eq-step="1" data-eq-id="${escapeAttr(id)}">+</button>
                    <span class="muted tabular-nums" style="min-width:72px;text-align:right;">${(used * price).toLocaleString("ja-JP")}G</span>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `<span class="muted">対象となる装備品はありません（装備品で「装備中」かつ「消耗品計上可」をONにすると表示されます）。</span>`}
      </section>

      ${showMaterialSection ? `
        <section class="card stack">
          <div class="section-head">
            <h2 class="card__title">マテリアルカード消費（赤・緑・黒・白・金 × B/A/S/SS）</h2>
            <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-reset-used-materials">消費リセット</button>
          </div>

          <div style="overflow-x:auto;">
            <table class="data-table" style="width:100%;border-collapse:collapse;text-align:center;">
              <thead>
                <tr>
                  <th style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--border,#e5e7eb);">色</th>
                  ${MATERIAL_RANKS.map((r) => `
                    <th style="padding:6px 8px;border-bottom:1px solid var(--border,#e5e7eb);">
                      ${r.label}<br><span class="muted" style="font-size:0.72rem;font-weight:400;">${r.price.toLocaleString("ja-JP")}G</span>
                    </th>
                  `).join("")}
                </tr>
              </thead>
              <tbody>
                ${MATERIAL_COLORS.map((c) => `
                  <tr>
                    <th style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--border,#e5e7eb);">${c.label}</th>
                    ${MATERIAL_RANKS.map((r) => {
                      const owned = Number(ownedCards[c.id]?.[r.id] || 0);
                      const used = Number(usedMaterials[c.id]?.[r.id] || 0);
                      const remain = owned - used;
                      return `
                        <td style="padding:6px 4px;border-bottom:1px solid var(--border,#e5e7eb);">
                          <div class="row" style="justify-content:center;gap:4px;">
                            <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-mc-step="-1" data-color="${c.id}" data-rank="${r.id}" ${used <= 0 ? "disabled" : ""}>-</button>
                            <span class="tabular-nums" style="min-width:20px;">${used}</span>
                            <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-mc-step="1" data-color="${c.id}" data-rank="${r.id}">+</button>
                          </div>
                          <div class="tabular-nums" style="font-size:0.72rem;margin-top:2px;${remain < 0 ? "color:#dc2626;font-weight:700;" : "color:var(--text-muted,#6b7280);"}">
                            残 ${remain} / 所持 ${owned}
                          </div>
                        </td>
                      `;
                    }).join("")}
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </section>
      ` : ""}

      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">消耗品マスター消費</h2>
          <span class="target-badge target-badge--subtle tabular-nums">${costs.itemUsedCost.toLocaleString("ja-JP")}G</span>
        </div>

        ${masterItems.length ? `
          <div class="kv-list">
            ${masterItems.map((it) => {
              const owned = Math.max(0, Number(it.quantity ?? it.stock ?? 0));
              const count = Number(usedItems[it.id] || 0);
              const remain = owned - count;
              const price = Math.max(0, Number(it.unitPrice || 0));
              return `
                <div class="kv-row" style="gap:10px;flex-wrap:wrap;">
                  <span class="kv-label">
                    ${escapeHtml(it.name)}
                    <span class="muted tabular-nums" style="margin-left:6px;">${price.toLocaleString("ja-JP")}G</span>
                    <span class="tabular-nums" style="margin-left:6px;font-size:0.76rem;${remain < 0 ? "color:#dc2626;font-weight:700;" : "color:var(--text-muted,#6b7280);"}">
                      残 ${remain} / 所持 ${owned}
                    </span>
                  </span>
                  <div class="row" style="gap:6px;">
                    <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-item-step="-1" data-item-id="${escapeAttr(it.id)}" ${count <= 0 ? "disabled" : ""}>-</button>
                    <span class="tabular-nums" style="min-width:24px;text-align:center;">${count}</span>
                    <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-item-step="1" data-item-id="${escapeAttr(it.id)}">+</button>
                    <span class="muted tabular-nums" style="min-width:72px;text-align:right;">${(count * price).toLocaleString("ja-JP")}G</span>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `<span class="muted">消耗品マスターが未登録です。設定タブから追加できます。</span>`}
      </section>

      <section class="card stack">
        <h2 class="card__title">戦闘メモ・反映</h2>
        <textarea class="textarea" id="battle-memo" placeholder="ラウンド経過や戦利品メモ">${escapeHtml(battleMemo)}</textarea>

        <div class="row" style="gap:8px;flex-wrap:wrap;">
          ${showMaterialSection ? `
            <button type="button" class="pill-btn pill-btn--soft" id="btn-apply-materials-to-char">
              マテリアルカード消費をキャラ所持数へ確定反映
            </button>
          ` : ""}
        </div>
      </section>
    </div>
  `;

  root.querySelectorAll("[data-hp-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextHp = Math.max(0, hp + Number(btn.dataset.hpDelta || 0));
      syncBattleTemp({ hp: nextHp });
    });
  });

  const saveGeograph = (nextGeo) => {
    syncBattleTemp({ geograph: normalizeActiveGeograph(nextGeo) });
    showToast(nextGeo.name ? `「${nextGeo.name}」を展開しました` : "ジオグラフを解除しました");
  };

  root.querySelector("#battle-geograph-select")?.addEventListener("change", (e) => {
    const selectedName = String(e.target.value || "");
    const currentDomain = root.querySelector("#battle-geograph-domain")?.value || "";
    saveGeograph({ name: selectedName, domain: currentDomain });
  });

  root.querySelector("#btn-save-geograph")?.addEventListener("click", () => {
    saveGeograph({
      name: root.querySelector("#battle-geograph-select")?.value || activeGeograph.name || "",
      domain: root.querySelector("#battle-geograph-domain")?.value || ""
    });
  });

  root.querySelector("#btn-clear-geograph")?.addEventListener("click", () => {
    saveGeograph({ name: "", domain: "" });
  });

  root.querySelectorAll("[data-pulse-key][data-pulse-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.pulseKey;
      const delta = Number(btn.dataset.pulseDelta || 0);
      if (!key || !["heaven", "earth", "human"].includes(key)) return;
      const nextPulse = applyPulseDelta(
        pulse,
        maxPulseByDomain,
        { [key]: delta },
        { clampMax: true }
      );
      syncBattleTemp({ pulse: nextPulse });
    });
  });

  root.querySelectorAll("[data-pulse-max-key][data-pulse-max-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.pulseMaxKey;
      const delta = Number(btn.dataset.pulseMaxDelta || 0);
      if (!key || !["heaven", "earth", "human"].includes(key)) return;
      const nextMax = {
        ...maxPulseByDomain,
        [key]: Math.max(0, Number(maxPulseByDomain[key] || 0) + delta)
      };
      syncBattleTemp({ maxPulseByDomain: nextMax });
    });
  });

  root.querySelectorAll("[data-apply-pulse-input]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.applyPulseInput;
      const sign = Number(btn.dataset.pulseSign || 1);
      const readVal = (dom) =>
        Math.max(0, Number(root.querySelector(`[data-pulse-input="${key}:${dom}"]`)?.value || 0));
      const delta = {
        heaven: readVal("heaven") * sign,
        earth: readVal("earth") * sign,
        human: readVal("human") * sign
      };
      const nextPulse = applyPulseDelta(pulse, maxPulseByDomain, delta, { clampMax: true });
      const nextInputs = {
        ...pulseInputs,
        [key]: { heaven: 0, earth: 0, human: 0 }
      };
      syncBattleTemp({ pulse: nextPulse, pulseInputs: nextInputs });
      showToast(`${btn.textContent.trim()}しました`);
    });
  });

  root.querySelector("#btn-apply-pulse-to-char")?.addEventListener("click", () => {
    const nextMax = normalizePulse(maxPulseByDomain);
    const nextGeo = {
      enabled: true,
      maxPulse: Math.max(nextMax.heaven, nextMax.earth, nextMax.human),
      maxPulseByDomain: nextMax,
      pulse: normalizePulse(pulse),
      domains: String(activeChar.geomancer?.domains || ""),
      ownedGeographs
    };
    state.updateCharacter(activeChar.id, { geomancer: nextGeo });
    showToast("命脈点と最大値をキャラクターへ確定反映しました");
  });

  root.querySelector("#btn-reset-pulse-temp")?.addEventListener("click", () => {
    syncBattleTemp({
      pulse: charPulse,
      maxPulseByDomain: charMaxPulse,
      pulseInputs: {
        roundStart: { heaven: 0, earth: 0, human: 0 },
        deployGain: { heaven: 0, earth: 0, human: 0 },
        spend: { heaven: 0, earth: 0, human: 0 }
      }
    });
    showToast("命脈点と最大値をシートの保存値に戻しました");
  });

  root.querySelectorAll("[data-eq-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.eqId;
      const delta = Number(btn.dataset.eqStep || 0);
      const nextCount = Math.max(0, Number(usedEquips[id] || 0) + delta);
      if (nextCount === 0) {
        delete usedEquips[id];
      } else {
        usedEquips[id] = nextCount;
      }
      syncBattleTemp({ usedEquips });
    });
  });

  root.querySelectorAll("[data-mc-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const color = btn.dataset.color;
      const rank = btn.dataset.rank;
      const delta = Number(btn.dataset.mcStep || 0);
      const current = Number(usedMaterials[color]?.[rank] || 0);
      usedMaterials[color][rank] = Math.max(0, current + delta);
      syncBattleTemp({ usedMaterials });
    });
  });

  root.querySelector("#btn-reset-used-materials")?.addEventListener("click", () => {
    syncBattleTemp({ usedMaterials: createEmptyMaterialCards() });
    showToast("マテリアルカード消費をリセットしました");
  });

  root.querySelectorAll("[data-item-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.itemId;
      const delta = Number(btn.dataset.itemStep || 0);
      const nextCount = Math.max(0, Number(usedItems[id] || 0) + delta);
      if (nextCount === 0) {
        delete usedItems[id];
      } else {
        usedItems[id] = nextCount;
      }
      syncBattleTemp({ usedItems });
    });
  });

  root.querySelector("#battle-memo")?.addEventListener("change", (e) => {
    syncBattleTemp({ memo: String(e.target.value || "") });
  });

  root.querySelector("#btn-apply-materials-to-char")?.addEventListener("click", () => {
    const nextOwned = normalizeMaterialCards(ownedCards);
    for (const color of MATERIAL_COLORS) {
      for (const rank of MATERIAL_RANKS) {
        const used = Number(usedMaterials[color.id]?.[rank.id] || 0);
        nextOwned[color.id][rank.id] = Math.max(0, nextOwned[color.id][rank.id] - used);
      }
    }
    state.updateCharacter(activeChar.id, { materialCards: nextOwned });
    syncBattleTemp({ usedMaterials: createEmptyMaterialCards() });
    showToast("マテリアルカードの所持数を更新しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
