import { showToast } from "../components/toast.js";

export function renderSheet(root, state) {
  const char = state.getActiveCharacter();
  if (!char) {
    root.innerHTML = `<section class="card"><p class="muted">キャラクターが未登録です。設定から追加・読み込みしてください。</p></section>`;
    return;
  }

  const isEdit = Boolean(state.persistent?.settings?.editMode);
  const skills = Array.isArray(char.skills) ? char.skills : [];
  const generalSkills = Array.isArray(char.generalSkills) ? char.generalSkills : [];
  const growthHistory = Array.isArray(char.growthHistory) ? char.growthHistory : [];

  const hp = Number(char.hp ?? 30);
  const maxHp = Number(char.maxHp ?? 30);
  const exp = Number(char.exp ?? 3000);
  const money = Number(char.money ?? 1200);
  const honor = Number(char.honor ?? 0);

  root.innerHTML = `
    <div class="stack">
      <!-- 1. 基本情報（見出し式） -->
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">基本情報</h2>
          <span class="target-badge">${isEdit ? "編集中" : "閲覧"}</span>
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
            <span class="kv-value">${Number(char.level || 1)}</span>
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
      </section>

      <!-- 2. 技能（テーブルA/B設定あり）＆一般技能 -->
      <div class="grid-2">
        <section class="card stack">
          <div class="section-head">
            <h2 class="card__title">技能</h2>
            ${isEdit ? `<button type="button" class="pill-btn pill-btn--soft" id="btn-add-skill">＋ 追加</button>` : ""}
          </div>

          ${isEdit ? `
            <div class="stack" id="skill-edit-list">
              ${skills.map((s, i) => `
                <div class="skill-edit-row" data-skill-index="${i}">
                  <input type="text" class="input" data-field="name" value="${escapeAttr(s.name || "")}" placeholder="技能名（例：ファイター）" />
                  <select class="select" data-field="table" aria-label="成長テーブル">
                    <option value="A" ${s.table === "A" ? "selected" : ""}>テーブルA</option>
                    <option value="B" ${s.table === "B" ? "selected" : ""}>テーブルB</option>
                  </select>
                  <input type="number" class="input input--sm" data-field="level" value="${Number(s.level || 1)}" min="1" max="15" />
                  <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-skill="${i}">削除</button>
                </div>
              `).join("") || `<span class="muted">技能はまだありません</span>`}
              <button type="button" class="pill-btn" id="btn-save-skills">技能を保存</button>
            </div>
          ` : `
            <div class="kv-list">
              ${skills.map((s) => `
                <div class="kv-row">
                  <span class="kv-label">
                    ${escapeHtml(s.name || "名称未設定")}
                    <span class="table-badge table-badge--${s.table === "A" ? "a" : "b"}">${s.table === "A" ? "A" : "B"}</span>
                  </span>
                  <span class="kv-value tabular-nums">Lv.${Number(s.level || 1)}</span>
                </div>
              `).join("") || `<span class="muted">技能はまだ登録されていません（ヘッダーの「閲覧→編集中」から追加できます）</span>`}
            </div>
          `}
        </section>

        <section class="card stack">
          <div class="section-head">
            <h2 class="card__title">一般技能</h2>
            ${isEdit ? `<button type="button" class="pill-btn pill-btn--soft" id="btn-add-general-skill">＋ 追加</button>` : ""}
          </div>

          ${isEdit ? `
            <div class="stack" id="general-skill-edit-list">
              ${generalSkills.map((g, i) => `
                <div class="skill-edit-row skill-edit-row--general" data-general-index="${i}">
                  <input type="text" class="input" data-field="name" value="${escapeAttr(g.name || "")}" placeholder="一般技能名（例：セージ以外）" />
                  <input type="number" class="input input--sm" data-field="level" value="${Number(g.level || 1)}" min="1" max="15" />
                  <button type="button" class="pill-btn pill-btn--danger pill-btn--sm" data-remove-general="${i}">削除</button>
                </div>
              `).join("") || `<span class="muted">一般技能はまだありません</span>`}
              <button type="button" class="pill-btn" id="btn-save-general-skills">一般技能を保存</button>
            </div>
          ` : `
            <div class="kv-list">
              ${generalSkills.map((g) => `
                <div class="kv-row">
                  <span class="kv-label">${escapeHtml(g.name || "名称未設定")}</span>
                  <span class="kv-value tabular-nums">Lv.${Number(g.level || 1)}</span>
                </div>
              `).join("") || `<span class="muted">一般技能はまだ登録されていません</span>`}
            </div>
          `}
        </section>
      </div>

      <!-- 3. 成長歴（リザルト） -->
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

  // --- 技能の編集イベント ---
  root.querySelector("#btn-add-skill")?.addEventListener("click", () => {
    const next = [...skills, { name: "", level: 1, table: "B" }];
    state.updateCharacter(char.id, { skills: next });
  });

  root.querySelectorAll("[data-remove-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeSkill);
      const next = skills.filter((_, i) => i !== idx);
      state.updateCharacter(char.id, { skills: next });
    });
  });

  root.querySelector("#btn-save-skills")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-skill-index]"));
    const next = rows.map((row) => ({
      name: String(row.querySelector('[data-field="name"]')?.value || "").trim(),
      table: row.querySelector('[data-field="table"]')?.value === "A" ? "A" : "B",
      level: Number(row.querySelector('[data-field="level"]')?.value || 1)
    })).filter((s) => s.name !== "");
    state.updateCharacter(char.id, { skills: next });
    showToast("技能（テーブルA/B）を保存しました");
  });

  // --- 一般技能の編集イベント ---
  root.querySelector("#btn-add-general-skill")?.addEventListener("click", () => {
    const next = [...generalSkills, { name: "", level: 1 }];
    state.updateCharacter(char.id, { generalSkills: next });
  });

  root.querySelectorAll("[data-remove-general]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeGeneral);
      const next = generalSkills.filter((_, i) => i !== idx);
      state.updateCharacter(char.id, { generalSkills: next });
    });
  });

  root.querySelector("#btn-save-general-skills")?.addEventListener("click", () => {
    const rows = Array.from(root.querySelectorAll("[data-general-index]"));
    const next = rows.map((row) => ({
      name: String(row.querySelector('[data-field="name"]')?.value || "").trim(),
      level: Number(row.querySelector('[data-field="level"]')?.value || 1)
    })).filter((g) => g.name !== "");
    state.updateCharacter(char.id, { generalSkills: next });
    showToast("一般技能を保存しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
