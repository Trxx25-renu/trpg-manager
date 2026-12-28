import { showToast } from "../components/toast.js";
import {
  MATERIAL_COLORS,
  MATERIAL_RANKS,
  createEmptyMaterialCards,
  normalizeMaterialCards
} from "../core/masterData.js";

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

function normalizeUsedItems(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const [id, count] of Object.entries(raw)) {
    const n = Math.max(0, Number(count ?? 0));
    if (n > 0) out[id] = n;
  }
  return out;
}

function calcUsedMaterialsCost(usedMaterials) {
  const prices = getRankPriceMap();
  let total = 0;
  for (const color of MATERIAL_COLORS) {
    for (const rank of MATERIAL_RANKS) {
      total += Number(usedMaterials[color.id]?.[rank.id] || 0) * prices[rank.id];
    }
  }
  return total;
}

function calcUsedItemsCost(usedItems, masterItems) {
  let total = 0;
  for (const item of masterItems) {
    const count = Math.max(0, Number(usedItems[item.id] || 0));
    total += count * Math.max(0, Number(item.unitPrice || 0));
  }
  return total;
}

function formatMaterialSummary(usedMaterials) {
  const parts = [];
  for (const color of MATERIAL_COLORS) {
    for (const rank of MATERIAL_RANKS) {
      const n = Number(usedMaterials[color.id]?.[rank.id] || 0);
      if (n > 0) parts.push(`${color.label}${rank.label}×${n}`);
    }
  }
  return parts;
}

function formatItemSummary(usedItems, masterItems) {
  const parts = [];
  for (const item of masterItems) {
    const n = Math.max(0, Number(usedItems[item.id] || 0));
    if (n > 0) parts.push(`${item.name}×${n}`);
  }
  return parts;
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
  const usedItems = isSameChar
    ? normalizeUsedItems(battleTemp.usedItems)
    : {};
  const battleMemo = isSameChar ? String(battleTemp.memo || "") : "";
  const hp = Number(isSameChar && battleTemp.hp !== undefined ? battleTemp.hp : activeChar.hp ?? 30);
  const maxHp = Number(activeChar.maxHp ?? 30);

  const masterItems = (state.persistent?.master?.items || []).filter(
    (it) => (it.category || "consumable") === "consumable"
  );

  const materialCost = calcUsedMaterialsCost(usedMaterials);
  const itemCost = calcUsedItemsCost(usedItems, masterItems);
  const totalCost = materialCost + itemCost;

  const materialParts = formatMaterialSummary(usedMaterials);
  const itemParts = formatItemSummary(usedItems, masterItems);

  const syncBattleTemp = (patch = {}) => {
    state.updateTempBattle?.({
      characterId: activeChar.id,
      hp,
      usedMaterials,
      usedItems,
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
            <div class="muted" style="font-size:0.82rem;">マテリアルカード消費額</div>
            <strong class="tabular-nums" style="font-size:1.15rem;">${materialCost.toLocaleString("ja-JP")}G</strong>
          </div>

          <div class="card" style="padding:12px;background:var(--surface-soft,#f8fafc);">
            <div class="muted" style="font-size:0.82rem;">消耗品費合計（G）</div>
            <strong class="tabular-nums" style="font-size:1.15rem;">${totalCost.toLocaleString("ja-JP")}G</strong>
            <span class="muted" style="font-size:0.78rem;">（アイテム ${itemCost.toLocaleString("ja-JP")}G）</span>
          </div>
        </div>
      </section>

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
                    const remain = Math.max(0, owned - used);
                    return `
                      <td style="padding:6px 4px;border-bottom:1px solid var(--border,#e5e7eb);">
                        <div class="row" style="justify-content:center;gap:4px;">
                          <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-mc-step="-1" data-color="${c.id}" data-rank="${r.id}" ${used <= 0 ? "disabled" : ""}>-</button>
                          <span class="tabular-nums" style="min-width:20px;">${used}</span>
                          <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-mc-step="1" data-color="${c.id}" data-rank="${r.id}">+</button>
                        </div>
                        <div class="muted tabular-nums" style="font-size:0.72rem;margin-top:2px;">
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

      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">消耗品マスター消費</h2>
          <span class="target-badge target-badge--subtle tabular-nums">${itemCost.toLocaleString("ja-JP")}G</span>
        </div>

        ${masterItems.length ? `
          <div class="kv-list">
            ${masterItems.map((it) => {
              const count = Number(usedItems[it.id] || 0);
              const price = Math.max(0, Number(it.unitPrice || 0));
              return `
                <div class="kv-row" style="gap:10px;flex-wrap:wrap;">
                  <span class="kv-label">
                    ${escapeHtml(it.name)}
                    <span class="muted tabular-nums" style="margin-left:6px;">${price.toLocaleString("ja-JP")}G</span>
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
        <h2 class="card__title">戦闘メモ・リザルト反映</h2>
        <textarea class="textarea" id="battle-memo" placeholder="ラウンド経過や戦利品メモ">${escapeHtml(battleMemo)}</textarea>

        <div class="row" style="gap:8px;flex-wrap:wrap;">
          <button type="button" class="pill-btn pill-btn--soft" id="btn-apply-materials-to-char">
            マテリアルカード消費をキャラ所持数へ確定反映
          </button>
          <button type="button" class="pill-btn" id="btn-send-to-result">
            消耗品費（-${totalCost.toLocaleString("ja-JP")}G）をリザルトへ引き継ぐ
          </button>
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

  root.querySelector("#btn-send-to-result")?.addEventListener("click", () => {
    const memoText = String(root.querySelector("#battle-memo")?.value || battleMemo || "").trim();
    const itemsSummary = [...itemParts, ...materialParts].join("、");
    const memoSummary = [
      memoText,
      totalCost > 0 ? `戦闘消耗品費：-${totalCost.toLocaleString("ja-JP")}G` : ""
    ].filter(Boolean).join(" / ");

    state.temp = state.temp || {};
    state.temp.resultDraft = {
      characterId: activeChar.id,
      moneyDelta: -totalCost,
      items: itemsSummary,
      memo: memoSummary
    };

    window.location.hash = "#result";
    showToast("消耗品費と使用明細をリザルトへ引き継ぎました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}

// battle.js 内のジオグラフ管理用ヘルパー
function normalizeActiveGeograph(raw) {
  return {
    name: String(raw?.name || "").trim(),
    domain: String(raw?.domain || "").trim()
  };
}
