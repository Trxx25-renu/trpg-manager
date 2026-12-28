// ============================================================================
// settings.js [build: 2026-12-29 master-items+consumable-cost+geographs]
// - 技能マスター（A/B）・一般技能マスターの追加／編集／削除
// - アイテム・装備品マスターの登録／編集／削除（isConsumableCost 対応）
// - ジオグラフプリセットマスターの追加／編集／削除
// - マスター初期値リセット・保存
// ============================================================================

import { showToast } from "../components/toast.js";
import {
  DEFAULT_MASTER_DATA,
  normalizeMasterData
} from "../core/masterData.js";

function normalizeMasterItems(rawItems) {
  const list = Array.isArray(rawItems) ? rawItems : [];
  return list.map((item, idx) => {
    const category = ["consumable", "equipment", "other"].includes(item?.category)
      ? item.category
      : "consumable";
    const defaultFlag = category === "consumable";
    return {
      id: String(item?.id || `item-${idx}`),
      name: String(item?.name || ""),
      category,
      unitPrice: Math.max(0, Number(item?.unitPrice ?? 0)),
      stock: Math.max(0, Number(item?.stock ?? item?.quantity ?? 0)),
      isConsumableCost:
        item?.isConsumableCost !== undefined
          ? Boolean(item.isConsumableCost)
          : defaultFlag
    };
  });
}

function normalizeMasterGeographs(rawGeographs) {
  const list = Array.isArray(rawGeographs) ? rawGeographs : [];
  const seen = new Set();
  const out = [];

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const name = typeof item === "string"
      ? item.trim()
      : String(item?.name || "").trim();
    const id = typeof item === "object" && item?.id
      ? String(item.id)
      : `geo-${i}`;
    const domain = typeof item === "object"
      ? String(item?.domain || "").trim()
      : "";

    if (!name && !domain) continue;
    if (name && seen.has(name)) continue;
    if (name) seen.add(name);
    out.push({ id, name, domain });
  }
  return out;
}

function getCategoryLabel(category) {
  if (category === "equipment") return "装備品";
  if (category === "other") return "その他";
  return "消耗品";
}

export function renderSettings(root, state) {
  const rawMaster = state.persistent?.master || {};
  const master = normalizeMasterData(rawMaster);
  const skills = Array.isArray(master.skills) ? master.skills : [];
  const generalSkills = Array.isArray(master.generalSkills) ? master.generalSkills : [];
  const items = normalizeMasterItems(master.items);
  const geographs = normalizeMasterGeographs(rawMaster.geographs ?? master.geographs);

  const settings = state.persistent?.settings || {};
  const theme = settings.theme || "light";
  const compact = Boolean(settings.compact);
  const editMode = Boolean(settings.editMode);

  root.innerHTML = `
    <div class="stack" style="gap:var(--space-md, 16px);">
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">表示・編集設定</h2>
          <span class="target-badge target-badge--subtle">テーマ：${escapeHtml(theme)}</span>
        </div>

        <div class="row" style="gap:12px;flex-wrap:wrap;">
          <label class="row" style="gap:6px;">
            <input type="checkbox" id="settings-compact" ${compact ? "checked" : ""} />
            <span>コンパクト表示（密）</span>
          </label>
          <label class="row" style="gap:6px;">
            <input type="checkbox" id="settings-edit-mode" ${editMode ? "checked" : ""} />
            <span>シート編集モード</span>
          </label>
          <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-settings-theme">
            テーマ切替
          </button>
        </div>
      </section>

      <!-- ジオグラフプリセットマスター -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">ジオグラフプリセット</h2>
          <div class="row" style="gap:6px;">
            <span class="target-badge target-badge--subtle tabular-nums">${geographs.length} 件</span>
            <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-master-geograph">＋ 追加</button>
          </div>
        </div>

        <div class="stack" id="master-geograph-list">
          ${geographs.map((g, i) => `
            <div class="row" data-master-geograph-index="${i}" style="gap:6px;flex-wrap:wrap;">
              <input
                type="text"
                class="input"
                data-field="name"
                value="${escapeAttr(g.name)}"
                placeholder="ジオグラフ名（例：森林）"
                style="flex:1;min-width:140px;"
              />
              <input
                type="text"
                class="input"
                data-field="domain"
                value="${escapeAttr(g.domain)}"
                placeholder="既定の相域メモ（例：天相：降雷 / 地相：泥濘）"
                style="flex:1.5;min-width:190px;"
              />
              <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-master-geograph="${i}">削除</button>
            </div>
          `).join("") || `<span class="muted">プリセット未登録（0件のときは戦闘画面のジオグラフ枠も非表示になります）</span>`}
        </div>

        <button type="button" class="pill-btn pill-btn--sm" id="btn-save-master-geographs">ジオグラフプリセットを保存</button>
      </section>

      <!-- アイテム・装備品マスター登録＆編集 -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">アイテム・装備品マスター</h2>
          <span class="target-badge target-badge--subtle tabular-nums">${items.length} 件</span>
        </div>

        <div class="card stack" style="padding:12px;background:var(--surface-soft,#f8fafc);gap:8px;">
          <strong style="font-size:0.9rem;">新規登録</strong>
          <div class="row" style="gap:6px;flex-wrap:wrap;">
            <input
              type="text"
              class="input"
              id="new-item-name"
              placeholder="名称（例：魔香草、器用さの腕輪）"
              style="flex:1;min-width:180px;"
            />
            <select class="select" id="new-item-category" style="width:130px;">
              <option value="consumable">消耗品</option>
              <option value="equipment">装備品</option>
              <option value="other">その他</option>
            </select>
            <input
              type="number"
              class="input input--sm tabular-nums"
              id="new-item-price"
              min="0"
              value="0"
              placeholder="単価G"
              style="width:104px;"
            />
            <input
              type="number"
              class="input input--sm tabular-nums"
              id="new-item-stock"
              min="0"
              value="0"
              placeholder="在庫数"
              style="width:86px;"
            />
          </div>
          <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <label class="row" style="gap:6px;font-size:0.86rem;">
              <input type="checkbox" id="new-item-consumable-cost" checked />
              <span>消耗品として計上する可能性あり（破壊・消費コスト対象）</span>
            </label>
            <button type="button" class="pill-btn pill-btn--sm" id="btn-add-master-item">＋ 追加</button>
          </div>
        </div>

        <div class="stack" id="master-item-list">
          ${items.map((item, i) => `
            <div class="card stack" data-master-item-index="${i}" style="padding:10px;gap:8px;">
              <div class="row" style="gap:6px;flex-wrap:wrap;">
                <input
                  type="text"
                  class="input"
                  data-field="name"
                  value="${escapeAttr(item.name)}"
                  placeholder="名称"
                  style="flex:1;min-width:160px;"
                />
                <select class="select" data-field="category" style="width:120px;">
                  <option value="consumable" ${item.category === "consumable" ? "selected" : ""}>消耗品</option>
                  <option value="equipment" ${item.category === "equipment" ? "selected" : ""}>装備品</option>
                  <option value="other" ${item.category === "other" ? "selected" : ""}>その他</option>
                </select>
                <input
                  type="number"
                  class="input input--sm tabular-nums"
                  data-field="unitPrice"
                  min="0"
                  value="${item.unitPrice}"
                  style="width:100px;"
                />
                <input
                  type="number"
                  class="input input--sm tabular-nums"
                  data-field="stock"
                  min="0"
                  value="${item.stock}"
                  style="width:82px;"
                />
                <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-master-item="${i}">削除</button>
              </div>
              <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:0.84rem;">
                <label class="row" style="gap:6px;">
                  <input type="checkbox" data-field="isConsumableCost" ${item.isConsumableCost ? "checked" : ""} />
                  <span>消耗品として計上する可能性あり（破壊・消費コスト対象）</span>
                </label>
                <span class="muted">${escapeHtml(getCategoryLabel(item.category))} / ${item.unitPrice.toLocaleString("ja-JP")}G</span>
              </div>
            </div>
          `).join("") || `<span class="muted">登録済みのアイテム・装備品はありません。</span>`}
        </div>

        <div class="row" style="gap:8px;flex-wrap:wrap;">
          <button type="button" class="pill-btn pill-btn--sm" id="btn-save-master-items">アイテム・装備品マスターを保存</button>
          <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-reset-master-items">初期マスターに戻す</button>
        </div>
      </section>

      <!-- 技能マスター（A/B） -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">技能マスター（A/B）</h2>
          <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-master-skill">＋ 追加</button>
        </div>

        <div class="stack" id="master-skill-list">
          ${skills.map((sk, i) => `
            <div class="row" data-master-skill-index="${i}" style="gap:6px;">
              <input type="text" class="input" data-field="name" value="${escapeAttr(sk.name)}" placeholder="技能名" style="flex:1;" />
              <select class="select" data-field="table" style="width:92px;">
                <option value="A" ${sk.table === "A" ? "selected" : ""}>A表</option>
                <option value="B" ${sk.table === "B" ? "selected" : ""}>B表</option>
              </select>
              <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-master-skill="${i}">削除</button>
            </div>
          `).join("")}
        </div>
        <button type="button" class="pill-btn pill-btn--sm" id="btn-save-master-skills">技能マスターを保存</button>
      </section>

      <!-- 一般技能マスター -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">一般技能マスター</h2>
          <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-master-general">＋ 追加</button>
        </div>

        <div class="stack" id="master-general-list">
          ${generalSkills.map((gs, i) => `
            <div class="row" data-master-general-index="${i}" style="gap:6px;">
              <input type="text" class="input" data-field="name" value="${escapeAttr(gs.name)}" placeholder="一般技能名" style="flex:1;" />
              <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-master-general="${i}">削除</button>
            </div>
          `).join("")}
        </div>
        <button type="button" class="pill-btn pill-btn--sm" id="btn-save-master-general">一般技能マスターを保存</button>
      </section>
    </div>
  `;

  const saveMasterPatch = (patch, toastMsg) => {
    const nextMaster = normalizeMasterData({
      ...rawMaster,
      ...master,
      ...patch
    });
    if (patch.items !== undefined) {
      nextMaster.items = normalizeMasterItems(patch.items);
    }
    if (patch.geographs !== undefined) {
      nextMaster.geographs = normalizeMasterGeographs(patch.geographs);
    } else {
      nextMaster.geographs = geographs;
    }
    state.persistent.master = nextMaster;
    state.save?.();
    renderSettings(root, state);
    if (toastMsg) showToast(toastMsg);
  };

  // 表示・編集設定
  root.querySelector("#settings-compact")?.addEventListener("change", (e) => {
    state.updateSettings?.({ compact: Boolean(e.target.checked) });
  });
  root.querySelector("#settings-edit-mode")?.addEventListener("change", (e) => {
    state.updateSettings?.({ editMode: Boolean(e.target.checked) });
  });
  root.querySelector("#btn-settings-theme")?.addEventListener("click", () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    state.updateSettings?.({ theme: nextTheme });
    showToast(`テーマを ${nextTheme} に切り替えました`);
  });

  // ジオグラフプリセットマスター
  root.querySelector("#btn-add-master-geograph")?.addEventListener("click", () => {
    const nextGeographs = [
      ...geographs,
      { id: `geo-${Date.now().toString(36)}`, name: "", domain: "" }
    ];
    saveMasterPatch({ geographs: nextGeographs });
  });

  root.querySelectorAll("[data-remove-master-geograph]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeMasterGeograph);
      const nextGeographs = geographs.filter((_, i) => i !== idx);
      saveMasterPatch({ geographs: nextGeographs }, "ジオグラフプリセットを削除しました");
    });
  });

  root.querySelector("#btn-save-master-geographs")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-master-geograph-index]"));
    const nextGeographs = rows
      .map((row, i) => ({
        id: geographs[i]?.id || `geo-${i}`,
        name: String(row.querySelector('[data-field="name"]')?.value || "").trim(),
        domain: String(row.querySelector('[data-field="domain"]')?.value || "").trim()
      }))
      .filter((g) => g.name !== "" || g.domain !== "");
    saveMasterPatch({ geographs: nextGeographs }, "ジオグラフプリセットを保存しました");
  });

  // 新規アイテム登録時に種別へ合わせてチェック初期値を同期
  const newCategoryEl = root.querySelector("#new-item-category");
  const newConsumableCostEl = root.querySelector("#new-item-consumable-cost");
  newCategoryEl?.addEventListener("change", () => {
    if (!newConsumableCostEl) return;
    newConsumableCostEl.checked = newCategoryEl.value === "consumable";
  });

  // 新規追加
  root.querySelector("#btn-add-master-item")?.addEventListener("click", () => {
    const name = String(root.querySelector("#new-item-name")?.value || "").trim();
    if (!name) {
      showToast("名称を入力してください");
      return;
    }
    const category = newCategoryEl?.value || "consumable";
    const unitPrice = Math.max(0, Number(root.querySelector("#new-item-price")?.value || 0));
    const stock = Math.max(0, Number(root.querySelector("#new-item-stock")?.value || 0));
    const isConsumableCost = Boolean(newConsumableCostEl?.checked);

    const nextItems = [
      ...items,
      {
        id: `item-${Date.now().toString(36)}`,
        name,
        category,
        unitPrice,
        stock,
        isConsumableCost
      }
    ];
    saveMasterPatch({ items: nextItems }, `「${name}」を追加しました`);
  });

  // 行削除
  root.querySelectorAll("[data-remove-master-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeMasterItem);
      const nextItems = items.filter((_, i) => i !== idx);
      saveMasterPatch({ items: nextItems }, "アイテムを削除しました");
    });
  });

  // 一括保存
  root.querySelector("#btn-save-master-items")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-master-item-index]"));
    const nextItems = rows
      .map((row, i) => {
        const prev = items[i] || {};
        const name = String(row.querySelector('[data-field="name"]')?.value || "").trim();
        const category = row.querySelector('[data-field="category"]')?.value || "consumable";
        const unitPrice = Math.max(0, Number(row.querySelector('[data-field="unitPrice"]')?.value || 0));
        const stock = Math.max(0, Number(row.querySelector('[data-field="stock"]')?.value || 0));
        const isConsumableCost = Boolean(row.querySelector('[data-field="isConsumableCost"]')?.checked);
        return {
          id: prev.id || `item-${i}`,
          name,
          category,
          unitPrice,
          stock,
          isConsumableCost
        };
      })
      .filter((it) => it.name !== "");

    saveMasterPatch({ items: nextItems }, "アイテム・装備品マスターを保存しました");
  });

  // 初期マスターへ戻す
  root.querySelector("#btn-reset-master-items")?.addEventListener("click", () => {
    const resetItems = DEFAULT_MASTER_DATA.items.map((it) => ({
      ...it,
      stock: 0,
      isConsumableCost: Boolean(it.isConsumableCost ?? it.category === "consumable")
    }));
    saveMasterPatch({ items: resetItems }, "初期マスターに戻しました");
  });

  // 技能マスター
  root.querySelector("#btn-add-master-skill")?.addEventListener("click", () => {
    saveMasterPatch({ skills: [...skills, { id: `sk-${Date.now().toString(36)}`, name: "", table: "B" }] });
  });
  root.querySelectorAll("[data-remove-master-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeMasterSkill);
      saveMasterPatch({ skills: skills.filter((_, i) => i !== idx) });
    });
  });
  root.querySelector("#btn-save-master-skills")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-master-skill-index]"));
    const nextSkills = rows
      .map((row, i) => ({
        id: skills[i]?.id || `sk-${i}`,
        name: String(row.querySelector('[data-field="name"]')?.value || "").trim(),
        table: row.querySelector('[data-field="table"]')?.value === "A" ? "A" : "B"
      }))
      .filter((s) => s.name !== "");
    saveMasterPatch({ skills: nextSkills }, "技能マスターを保存しました");
  });

  // 一般技能マスター
  root.querySelector("#btn-add-master-general")?.addEventListener("click", () => {
    saveMasterPatch({ generalSkills: [...generalSkills, { id: `gs-${Date.now().toString(36)}`, name: "" }] });
  });
  root.querySelectorAll("[data-remove-master-general]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeMasterGeneral);
      saveMasterPatch({ generalSkills: generalSkills.filter((_, i) => i !== idx) });
    });
  });
  root.querySelector("#btn-save-master-general")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-master-general-index]"));
    const nextGeneral = rows
      .map((row, i) => ({
        id: generalSkills[i]?.id || `gs-${i}`,
        name: String(row.querySelector('[data-field="name"]')?.value || "").trim()
      }))
      .filter((g) => g.name !== "");
    saveMasterPatch({ generalSkills: nextGeneral }, "一般技能マスターを保存しました");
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
