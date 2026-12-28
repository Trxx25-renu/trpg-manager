// ============================================================================
// settings.js [build: 2026-12-29 master-ui+json-export]
// - 共通マスター（技能A/B・一般技能・アイテム）の追加・編集・削除
// - 全データ / マスターのみのJSON書き出し
// ============================================================================

import { showToast } from "../components/toast.js";
import { normalizeMasterData } from "../core/masterData.js";

function makeId(prefix, name = "") {
  const slug = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${prefix}-${slug || "item"}-${Date.now().toString(36)}`;
}

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function renderSettings(root, state) {
  const master = normalizeMasterData(state.persistent?.master);
  const skills = master.skills || [];
  const generalSkills = master.generalSkills || [];
  const items = master.items || [];

  root.innerHTML = `
    <div class="stack">
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">共通マスター：技能（テーブルA/B）</h2>
          <span class="target-badge target-badge--subtle">${skills.length}件</span>
        </div>
        <div class="muted">全キャラクター共通の技能定義です。キャラシ編集時のプルダウンとテーブルバッジに反映されます。</div>

        <form class="row" id="master-skill-add-form" style="gap:8px;flex-wrap:wrap;">
          <input type="text" class="input" name="name" placeholder="技能名（例：ウォーリーダー）" required />
          <select class="select" name="table" aria-label="成長テーブル" style="width:110px;">
            <option value="A">テーブルA</option>
            <option value="B" selected>テーブルB</option>
          </select>
          <button type="submit" class="pill-btn pill-btn--soft pill-btn--sm">追加</button>
        </form>

        <div class="kv-list" id="master-skill-list">
          ${skills.map((s, i) => `
            <div class="kv-row" data-master-skill-idx="${i}" style="gap:8px;flex-wrap:wrap;">
              <input type="text" class="input" data-field="name" value="${escapeAttr(s.name || "")}" style="flex:1;min-width:140px;" />
              <select class="select" data-field="table" style="width:92px;">
                <option value="A" ${s.table === "A" ? "selected" : ""}>A</option>
                <option value="B" ${s.table === "B" ? "selected" : ""}>B</option>
              </select>
              <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-skill="${i}">削除</button>
            </div>
          `).join("") || `<span class="muted">技能マスターはまだありません</span>`}
        </div>

        <div class="row">
          <button type="button" class="pill-btn pill-btn--sm" id="btn-save-master-skills">技能マスターを保存</button>
        </div>
      </section>

      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">共通マスター：一般技能</h2>
          <span class="target-badge target-badge--subtle">${generalSkills.length}件</span>
        </div>

        <form class="row" id="master-general-add-form" style="gap:8px;flex-wrap:wrap;">
          <input type="text" class="input" name="name" placeholder="一般技能名（例：バード）" required />
          <button type="submit" class="pill-btn pill-btn--soft pill-btn--sm">追加</button>
        </form>

        <div class="kv-list" id="master-general-list">
          ${generalSkills.map((g, i) => `
            <div class="kv-row" data-master-general-idx="${i}" style="gap:8px;flex-wrap:wrap;">
              <input type="text" class="input" data-field="name" value="${escapeAttr(g.name || "")}" style="flex:1;min-width:160px;" />
              <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-general="${i}">削除</button>
            </div>
          `).join("") || `<span class="muted">一般技能マスターはまだありません</span>`}
        </div>

        <div class="row">
          <button type="button" class="pill-btn pill-btn--sm" id="btn-save-master-general">一般技能マスターを保存</button>
        </div>
      </section>

      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">共通マスター：アイテム・装備品</h2>
          <span class="target-badge target-badge--subtle">${items.length}件</span>
        </div>
        <div class="muted">単価（G）と種別を登録しておくと、戦闘タブの消耗品費計算やリザルト連携で使い回せます。</div>

        <form class="row" id="master-item-add-form" style="gap:8px;flex-wrap:wrap;">
          <input type="text" class="input" name="name" placeholder="アイテム名（例：魔晶石3点）" required />
          <input type="number" class="input input--sm" name="unitPrice" value="300" min="0" placeholder="単価G" style="width:110px;" />
          <select class="select" name="category" style="width:130px;">
            <option value="consumable" selected>消耗品</option>
            <option value="equipment">装備品</option>
            <option value="other">その他</option>
          </select>
          <button type="submit" class="pill-btn pill-btn--soft pill-btn--sm">追加</button>
        </form>

        <div class="kv-list" id="master-item-list">
          ${items.map((it, i) => `
            <div class="kv-row" data-master-item-idx="${i}" style="gap:8px;flex-wrap:wrap;">
              <input type="text" class="input" data-field="name" value="${escapeAttr(it.name || "")}" style="flex:1;min-width:140px;" />
              <input type="number" class="input input--sm tabular-nums" data-field="unitPrice" value="${Number(it.unitPrice ?? 0)}" min="0" style="width:100px;" />
              <select class="select" data-field="category" style="width:120px;">
                <option value="consumable" ${it.category === "consumable" ? "selected" : ""}>消耗品</option>
                <option value="equipment" ${it.category === "equipment" ? "selected" : ""}>装備品</option>
                <option value="other" ${it.category === "other" ? "selected" : ""}>その他</option>
              </select>
              <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-item="${i}">削除</button>
            </div>
          `).join("") || `<span class="muted">アイテムマスターはまだありません</span>`}
        </div>

        <div class="row">
          <button type="button" class="pill-btn pill-btn--sm" id="btn-save-master-items">アイテムマスターを保存</button>
        </div>
      </section>

      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">データバックアップ（JSON）</h2>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap;">
          <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-export-all">全データJSONを書き出し</button>
          <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-export-master">マスターのみ書き出し</button>
        </div>
      </section>
    </div>
  `;

  root.querySelector("#master-skill-add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "").trim();
    const table = fd.get("table") === "A" ? "A" : "B";
    if (!name) return;
    const next = [...skills, { id: makeId("skill", name), name, table }];
    state.updateMaster({ skills: next });
    showToast(`技能「${name}」を追加しました`);
  });

  root.querySelectorAll("[data-remove-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeSkill);
      const next = skills.filter((_, i) => i !== idx);
      state.updateMaster({ skills: next });
      showToast("技能マスターから削除しました");
    });
  });

  root.querySelector("#btn-save-master-skills")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-master-skill-idx]"));
    const next = rows.map((row, i) => {
      const prev = skills[i] || {};
      const name = String(row.querySelector('[data-field="name"]')?.value || "").trim();
      const table = row.querySelector('[data-field="table"]')?.value === "A" ? "A" : "B";
      return { id: prev.id || makeId("skill", name), name, table };
    }).filter((s) => s.name !== "");
    state.updateMaster({ skills: next });
    showToast("技能マスターを保存しました");
  });

  root.querySelector("#master-general-add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "").trim();
    if (!name) return;
    const next = [...generalSkills, { id: makeId("genskill", name), name }];
    state.updateMaster({ generalSkills: next });
    showToast(`一般技能「${name}」を追加しました`);
  });

  root.querySelectorAll("[data-remove-general]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeGeneral);
      const next = generalSkills.filter((_, i) => i !== idx);
      state.updateMaster({ generalSkills: next });
      showToast("一般技能マスターから削除しました");
    });
  });

  root.querySelector("#btn-save-master-general")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-master-general-idx]"));
    const next = rows.map((row, i) => {
      const prev = generalSkills[i] || {};
      const name = String(row.querySelector('[data-field="name"]')?.value || "").trim();
      return { id: prev.id || makeId("genskill", name), name };
    }).filter((g) => g.name !== "");
    state.updateMaster({ generalSkills: next });
    showToast("一般技能マスターを保存しました");
  });

  root.querySelector("#master-item-add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "").trim();
    const unitPrice = Math.max(0, Number(fd.get("unitPrice") || 0));
    const category = String(fd.get("category") || "consumable");
    if (!name) return;
    const next = [...items, { id: makeId("item", name), name, unitPrice, category }];
    state.updateMaster({ items: next });
    showToast(`アイテム「${name}」を追加しました`);
  });

  root.querySelectorAll("[data-remove-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeItem);
      const next = items.filter((_, i) => i !== idx);
      state.updateMaster({ items: next });
      showToast("アイテムマスターから削除しました");
    });
  });

  root.querySelector("#btn-save-master-items")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-master-item-idx]"));
    const next = rows.map((row, i) => {
      const prev = items[i] || {};
      const name = String(row.querySelector('[data-field="name"]')?.value || "").trim();
      const unitPrice = Math.max(0, Number(row.querySelector('[data-field="unitPrice"]')?.value || 0));
      const category = String(row.querySelector('[data-field="category"]')?.value || "consumable");
      return { id: prev.id || makeId("item", name), name, unitPrice, category };
    }).filter((it) => it.name !== "");
    state.updateMaster({ items: next });
    showToast("アイテムマスターを保存しました");
  });

  root.querySelector("#btn-export-all")?.addEventListener("click", () => {
    downloadJson("trpg-manager-backup.json", state.persistent);
    showToast("全データを書き出しました");
  });

  root.querySelector("#btn-export-master")?.addEventListener("click", () => {
    downloadJson("trpg-master-data.json", { master: state.persistent.master });
    showToast("マスターデータを書き出しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
