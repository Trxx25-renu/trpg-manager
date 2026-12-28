import { navigate } from "../core/router.js";
import { renderCharacterCard } from "../components/character-card.js";

export function renderHome(root, state) {
  const chars = state.persistent.characters;
  const active = state.getActiveCharacter();

  if (!chars.length) {
    root.innerHTML = `
      <section class="empty-box stack">
        <h1 class="card__title" style="margin:0;">キャラクターデータがありません</h1>
        <p class="muted" style="margin:0;">まだキャラクターが登録されていません。設定ページからキャラクターを登録できます。</p>
        <div class="row" style="justify-content:center;">
          <button type="button" class="pill-btn" id="go-settings">キャラクター登録へ</button>
        </div>
      </section>
    `;
    root.querySelector("#go-settings")?.addEventListener("click", () => navigate("settings"));
    return;
  }

  root.innerHTML = `
    <div class="grid-2">
      <section class="stack">
        ${chars.map(renderCharacterCard).join("")}
      </section>
      <section class="card stack">
        <h2 class="card__title">現在の記録（${escapeHtml(active?.name || "")}）</h2>
        <div class="home-stats">
          <div class="stat-cell"><span class="stat-cell__label">経験点</span><span class="stat-cell__value">${Number(active?.exp || 0)}</span></div>
          <div class="stat-cell"><span class="stat-cell__label">名誉点</span><span class="stat-cell__value">${Number(active?.honor || 0)}</span></div>
          <div class="stat-cell"><span class="stat-cell__label">所持金</span><span class="stat-cell__value">${Number(active?.money || 0)}G</span></div>
        </div>
      </section>
    </div>
  `;

  root.querySelectorAll("[data-select-char]").forEach((link) => {
    link.addEventListener("click", () => {
      state.setActiveCharacter(link.dataset.selectChar);
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
