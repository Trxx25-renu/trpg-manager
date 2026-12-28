import { renderTagChips } from "./tag-input.js";

export function renderCharacterCard(charObj) {
  return `
    <article class="card stack">
      <div class="row" style="justify-content:space-between;">
        <strong>${escapeHtml(charObj.name)}</strong>
        ${charObj.isTestData ? `<span class="tag-chip">テストデータ</span>` : ""}
      </div>
      <div class="muted">種族：${escapeHtml(charObj.race || "未設定")} / レベル：${Number(charObj.level || 1)}</div>
      ${renderTagChips(charObj.tags)}
      <div class="row">
        <a href="#sheet" class="pill-btn" data-select-char="${charObj.id}">キャラクターシート</a>
        <a href="#battle" class="pill-btn pill-btn--soft" data-select-char="${charObj.id}">戦闘を開始</a>
      </div>
    </article>
  `;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
