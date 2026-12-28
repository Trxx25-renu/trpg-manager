import { showToast } from "../components/toast.js";
import {
  MATERIAL_COLORS,
  MATERIAL_RANKS,
  normalizeMaterialCards,
  calcMaterialCardsCost
} from "../core/masterData.js";

function toPickerValue(hex, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(String(hex || "").trim()) ? String(hex).trim() : fallback;
}

function normalizeHexInput(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  return s.startsWith("#") ? s : `#${s}`;
}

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

  const primaryColor = char.colors?.primary || state.persistent?.settings?.accent || "";
  const secondaryColor = char.colors?.secondary || "";

  const portraitSrc = char.portrait || char.image || char.imageUrl || "";
  const hp = Number(char.hp ?? 30);
  const maxHp = Number(char.maxHp ?? 30);
  const exp = Number(char.exp ?? 3000);
  const money = Number(char.money ?? 1200);
  const honor = Number(char.honor ?? 0);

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
      <!-- 1. 基本情報＋立ち絵表示＋テキセカラー（2色） -->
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

          <div class="stack" style="gap:12px;">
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

            <!-- テキセ用カラー（2色） -->
            <div class="card" style="padding:12px;background:var(--surface-soft,#f8fafc);">
              <div class="section-head" style="margin-bottom:8px;">
                <h3 class="card__subtitle">テキセカラー（2色）</h3>
                <div class="row" style="gap:6px;">
                  ${primaryColor ? `<button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-copy-color="${escapeAttr(primaryColor)}">1色目コピー</button>` : ""}
                  ${secondaryColor ? `<button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-copy-color="${escapeAttr(secondaryColor)}">2色目コピー</button>` : ""}
                </div>
              </div>

              ${isEdit ? `
                <div class="grid-2" style="gap:10px;">
                  <label class="field">
                    <span class="field__label">メインカラー（1色目）</span>
                    <div class="row" style="gap:6px;">
                      <input type="color" id="color-primary-picker" value="${toPickerValue(primaryColor, "#4f46e5")}" />
                      <input type="text" class="input" id="color-primary-hex" value="${escapeAttr(primaryColor)}" placeholder="#4f46e5" />
                    </div>
                  </label>
                  <label class="field">
                    <span class="field__label">サブカラー（2色目）</span>
                    <div class="row" style="gap:6px;">
                      <input type="color" id="color-secondary-picker" value="${toPickerValue(secondaryColor, "#0ea5e9")}" />
                      <input type="text" class="input" id="color-secondary-hex" value="${escapeAttr(secondaryColor)}" placeholder="#0ea5e9" />
                    </div>
                  </label>
                </div>
                <div class="row" style="margin-top:8px;gap:6px;">
                  <button type="button" class="pill-btn pill-btn--sm" id="btn-save-colors">2色を保存</button>
                  <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" id="btn-clear-colors">リセット</button>
                </div>
              ` : `
                <div class="row" style="gap:12px;flex-wrap:wrap;">
                  <span class="row" style="gap:6px;">
                    <span style="width:16px;height:16px;border-radius:4px;border:1px solid var(--border,#cbd5e1);background:${escapeAttr(primaryColor || "transparent")};display:inline-block;"></span>
                    <span class="muted">1色目：</span>
                    <strong class="tabular-nums">${escapeHtml(primaryColor || "未設定")}</strong>
                  </span>
                  <span class="row" style="gap:6px;">
                    <span style="width:16px;height:16px;border-radius:4px;border:1px solid var(--border,#cbd5e1);background:${escapeAttr(secondaryColor || "transparent")};display:inline-block;"></span>
                    <span class="muted">2色目：</span>
                    <strong class="tabular-nums">${escapeHtml(secondaryColor || "未設定")}</strong>
                  </span>
                </div>
              `}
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
                        </option>
                      `).join("")}
                    </select>
                    <input type="text" class="input" data-field="name" value="${escapeAttr(s.name)}" placeholder="技能名" />
                    <select class="select" data-field="table" aria-label="成長テーブル">
                      <option value="A" ${s.table === "A" ? "selected" : ""}>A</option>
                      <option value="B" ${s.table === "B" ? "selected" : ""}>B</option>
                    </select>
                    <input type="number" class="input input--sm" data-field="level" value="${s.level}" min="1" max="15" />
                    <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-skill="${i}">削除</button>
                  </div>
                `;
              }).join("") || `<span class="muted">技能はまだありません</span>`}
              <button type="button" class="pill-btn" id="btn-save-skills">技能を保存</button>
            </div>
          ` : `
            <div class="kv-list">
              ${skills.map((raw) => {
                const s = resolveSkill(raw);
                return `
                  <div class="kv-row">
                    <span class="kv-label">
                      ${escapeHtml(s.name)}
                      <span class="table-badge table-badge--${s.table === "A" ? "a" : "b"}">${s.table}</span>
                    </span>
                    <span class="kv-value tabular-nums">Lv.${s.level}</span>
                  </div>
                `;
              }).join("") || `<span class="muted">技能はまだ登録されていません（ヘッダーの「閲覧→編集中」から追加できます）</span>`}
            </div>
          `}
        </section>

        <section class="card stack">
          <div class="section-head">
            <h2 class="card__title">一般技能</h2>
            ${isEdit ? `<button type="button" class="pill-btn pill-btn--soft pill-btn--sm" id="btn-add-general-skill">＋ 追加</button>` : ""}
          </div>

          ${isEdit ? `
            <div class="stack" id="general-skill-edit-list">
              ${generalSkills.map((raw, i) => {
                const g = resolveGeneralSkill(raw);
                return `
                  <div class="skill-edit-row skill-edit-row--general" data-general-index="${i}">
                    <select class="select" data-field="skillId" aria-label="一般技能選択">
                      <option value="">（自由入力／未選択）</option>
                      ${masterGeneralSkills.map((m) => `
                        <option value="${escapeAttr(m.id)}" ${g.skillId === m.id ? "selected" : ""}>
                          ${escapeHtml(m.name)}
                        </option>
                      `).join("")}
                    </select>
                    <input type="text" class="input" data-field="name" value="${escapeAttr(g.name)}" placeholder="一般技能名" />
                    <input type="number" class="input input--sm" data-field="level" value="${g.level}" min="1" max="15" />
                    <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-general="${i}">削除</button>
                  </div>
                `;
              }).join("") || `<span class="muted">一般技能はまだありません</span>`}
              <button type="button" class="pill-btn" id="btn-save-general-skills">一般技能を保存</button>
            </div>
          ` : `
            <div class="kv-list">
              ${generalSkills.map((raw) => {
                const g = resolveGeneralSkill(raw);
                return `
                  <div class="kv-row">
                    <span class="kv-label">${escapeHtml(g.name)}</span>
                    <span class="kv-value tabular-nums">Lv.${g.level}</span>
                  </div>
                `;
              }).join("") || `<span class="muted">一般技能はまだ登録されていません</span>`}
            </div>
          `}
        </section>
      </div>

      <!-- 3. マテリアルカード -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">マテリアルカード</h2>
          <span class="target-badge target-badge--subtle tabular-nums">総額換算：${materialTotalValue.toLocaleString("ja-JP")}G</span>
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
                    const count = Number(materialCards[c.id][r.id] || 0);
                    return `
                      <td style="padding:6px 4px;border-bottom:1px solid var(--border,#e5e7eb);">
                        ${isEdit
                          ? `<input type="number" class="input input--sm tabular-nums" style="width:64px;text-align:right;" min="0" data-mc-color="${c.id}" data-mc-rank="${r.id}" value="${count}" />`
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

        ${isEdit ? `
          <div class="row">
            <button type="button" class="pill-btn pill-btn--sm" id="btn-save-material-cards">マテリアルカードを保存</button>
          </div>
        ` : ""}
      </section>

      <!-- 4. 成長歴（リザルト） -->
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
                経験点 +${Number(h.exp || 0).toLocaleString("ja-JP")} /
                所持金 +${Number(h.money || 0).toLocaleString("ja-JP")}G /
                名誉点 +${Number(h.honor || 0).toLocaleString("ja-JP")}
              </div>
            </div>
          `).join("") || `<span class="muted">成長歴はまだありません</span>`}
        </div>
      </section>
    </div>
  `;

  // --- カラーコピー ---
  root.querySelectorAll("[data-copy-color]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.dataset.copyColor || "";
      try {
        await navigator.clipboard?.writeText(code);
        showToast(`${code} をコピーしました`);
      } catch {
        showToast(code);
      }
    });
  });

  // --- ピッカーとHEX入力の同期 ---
  const primaryPicker = root.querySelector("#color-primary-picker");
  const primaryHex = root.querySelector("#color-primary-hex");
  primaryPicker?.addEventListener("input", () => {
    if (primaryHex) primaryHex.value = primaryPicker.value;
  });
  primaryHex?.addEventListener("input", () => {
    const v = normalizeHexInput(primaryHex.value);
    if (primaryPicker && /^#[0-9a-fA-F]{6}$/.test(v)) primaryPicker.value = v;
  });

  const secondaryPicker = root.querySelector("#color-secondary-picker");
  const secondaryHex = root.querySelector("#color-secondary-hex");
  secondaryPicker?.addEventListener("input", () => {
    if (secondaryHex) secondaryHex.value = secondaryPicker.value;
  });
  secondaryHex?.addEventListener("input", () => {
    const v = normalizeHexInput(secondaryHex.value);
    if (secondaryPicker && /^#[0-9a-fA-F]{6}$/.test(v)) secondaryPicker.value = v;
  });

  root.querySelector("#btn-save-colors")?.addEventListener("click", () => {
    const primary = normalizeHexInput(primaryHex?.value || "");
    const secondary = normalizeHexInput(secondaryHex?.value || "");
    state.updateCharacter(char.id, {
      accent: primary,
      colors: { primary, secondary }
    });
    showToast("テキセカラー（2色）を保存しました");
  });

  root.querySelector("#btn-clear-colors")?.addEventListener("click", () => {
    state.updateCharacter(char.id, {
      accent: "",
      colors: { primary: "", secondary: "" }
    });
    showToast("テキセカラーをリセットしました");
  });

  // --- 立ち絵の更新 ---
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

  // --- 技能 ---
  root.querySelectorAll('[data-skill-index] select[data-field="skillId"]').forEach((sel) => {
    sel.addEventListener("change", () => {
      const row = sel.closest("[data-skill-index]");
      const ref = masterSkills.find((m) => m.id === sel.value);
      if (ref && row) {
        const nameInput = row.querySelector('[data-field="name"]');
        const tableSelect = row.querySelector('[data-field="table"]');
        if (nameInput) nameInput.value = ref.name;
        if (tableSelect) tableSelect.value = ref.table === "A" ? "A" : "B";
      }
    });
  });

  root.querySelector("#btn-add-skill")?.addEventListener("click", () => {
    const next = [...skills, { skillId: "", name: "", level: 1, table: "B" }];
    state.updateCharacter(char.id, { skills: next });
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
    showToast("技能（テーブルA/B）を保存しました");
  });

  // --- 一般技能 ---
  root.querySelectorAll('[data-general-index] select[data-field="skillId"]').forEach((sel) => {
    sel.addEventListener("change", () => {
      const row = sel.closest("[data-general-index]");
      const ref = masterGeneralSkills.find((m) => m.id === sel.value);
      if (ref && row) {
        const nameInput = row.querySelector('[data-field="name"]');
        if (nameInput) nameInput.value = ref.name;
      }
    });
  });

  root.querySelector("#btn-add-general-skill")?.addEventListener("click", () => {
    const next = [...generalSkills, { skillId: "", name: "", level: 1 }];
    state.updateCharacter(char.id, { generalSkills: next });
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

  // --- マテリアルカード保存 ---
  root.querySelector("#btn-save-material-cards")?.addEventListener("click", () => {
    const nextCards = normalizeMaterialCards(materialCards);
    root.querySelectorAll("[data-mc-color][data-mc-rank]").forEach((input) => {
      const color = input.dataset.mcColor;
      const rank = input.dataset.mcRank;
      nextCards[color][rank] = Math.max(0, Number(input.value || 0));
    });
    state.updateCharacter(char.id, { materialCards: nextCards });
    showToast("マテリアルカードを保存しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
