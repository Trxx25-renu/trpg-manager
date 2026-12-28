import { renderPortraitViewer } from "../components/image-viewer.js";
import { renderTagChips } from "../components/tag-input.js";
import { renderClassificationLegend } from "../components/help-popover.js";
import { showToast } from "../components/toast.js";

let currentExpr = "00.通常";

export function renderSheet(root, state) {
  const charObj = state.getActiveCharacter();
  if (!charObj) {
    root.innerHTML = `<div class="empty-box">表示するキャラクターがありません。設定から登録またはJSONを読み込んでください。</div>`;
    return;
  }

  root.innerHTML = `
    <div class="grid-2">
      <section class="stack">
        <div class="card">
          ${renderPortraitViewer(charObj.portraits, currentExpr)}
        </div>
        <div class="card stack">
          <h2 class="card__title">基本情報</h2>
          <div class="kv-grid">
            <div class="kv-item">名前：${escapeHtml(charObj.name)}</div>
            <div class="kv-item">種族：${escapeHtml(charObj.race || "-")}</div>
            <div class="kv-item">レベル：${Number(charObj.level || 1)}</div>
            <div class="kv-item">HP：${Number(charObj.hp ?? 0)} / ${Number(charObj.maxHp ?? 0)}</div>
            <div class="kv-item">経験点：${Number(charObj.exp || 0)}</div>
            <div class="kv-item">名誉点：${Number(charObj.honor || 0)}</div>
            <div class="kv-item" style="grid-column:1/-1;">所持金：${Number(charObj.money || 0)}G</div>
          </div>
          ${renderTagChips(charObj.tags)}
        </div>
      </section>

      <section class="stack">
        <div class="card stack">
          <h2 class="card__title">能力・特徴</h2>
          <div class="muted">種族特徴：${escapeHtml(charObj.raceFeature || "-")}</div>
          <div class="muted">一般技能：${escapeHtml(charObj.generalSkills || "-")}</div>
          <div class="muted">称号：${escapeHtml(charObj.title || "-")}</div>
          <div class="muted">特殊能力：${escapeHtml(charObj.specialAbilities || "-")}</div>
          <div class="muted">メモ：${escapeHtml(charObj.memo || "-")}</div>
        </div>

        <div class="card stack">
          <h2 class="card__title">所持品</h2>
          ${(charObj.items || []).map((group) => `
            <details class="accordion-details" open>
              <summary>${escapeHtml(group.category)}</summary>
              <ul class="accordion-list">
                ${(group.entries || []).map((e) => `<li>${escapeHtml(e)}</li>`).join("")}
              </ul>
            </details>
          `).join("") || `<span class="muted">所持品データなし</span>`}
        </div>

        <div class="card stack">
          <h2 class="card__title">特技・騎芸・賦術</h2>
          ${(charObj.skills || []).map((group) => `
            <details class="accordion-details" open>
              <summary>${escapeHtml(group.category)}</summary>
              <ul class="accordion-list">
                ${(group.entries || []).map((e) => `<li>${escapeHtml(e)}</li>`).join("")}
              </ul>
            </details>
          `).join("") || `<span class="muted">特技・賦術データなし</span>`}
        </div>

        <div class="card stack">
          <h2 class="card__title">分類アイコン一覧</h2>
          ${renderClassificationLegend()}
        </div>
      </section>
    </div>
  `;

  root.querySelectorAll("[data-expr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentExpr = btn.dataset.expr;
      renderSheet(root, state);
    });
  });

  root.querySelector("#portrait-upload")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      charObj.portraits = { ...(charObj.portraits || {}), [currentExpr]: String(reader.result) };
      state.upsertCharacter(charObj);
      showToast(`${currentExpr} の立ち絵を保存しました`);
    };
    reader.readAsDataURL(file);
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
