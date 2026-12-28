import { showToast } from "../components/toast.js";

export function renderHome(root, state) {
  const chars = state.persistent?.characters || [];
  const active = state.getActiveCharacter?.() || chars[0] || null;
  const meta = state.persistent?.meta || {};
  const pending = state.hasPendingExport ? state.hasPendingExport() : false;

  const expVal = Number(active?.exp ?? 3000);
  const moneyVal = Number(active?.money ?? 1200);
  const honorVal = Number(active?.honor ?? 0);

  root.innerHTML = `
    <div class="grid-2">
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">ホーム</h2>
          <span class="target-badge">対象：${escapeHtml(active?.name || "未選択")}</span>
        </div>

        ${pending ? `
          <div class="sync-banner">
            <strong>未書き出しの更新があります</strong>（rev ${Number(meta.syncedRevision || 0)} → ${Number(meta.revision || 0)}）。設定からJSONを書き出してドライブを更新してください。
          </div>
        ` : `<div class="muted">最新状態と同期済み（rev ${Number(meta.revision || 0)}）</div>`}

        ${active ? `
          <div class="stats-rows">
            <div class="stats-row">
              <span class="stats-label">経験点</span>
              <span class="stats-value">${expVal.toLocaleString("ja-JP")}</span>
            </div>
            <div class="stats-row">
              <span class="stats-label">所持金</span>
              <span class="stats-value">${moneyVal.toLocaleString("ja-JP")}G</span>
            </div>
            <div class="stats-row">
              <span class="stats-label">名誉点</span>
              <span class="stats-value">${honorVal.toLocaleString("ja-JP")}</span>
            </div>
          </div>
        ` : `<div class="muted">キャラクターがまだありません。設定から読み込むか作成してください。</div>`}

        <div class="row">
          <a class="pill-btn" href="#sheet">キャラシを開く</a>
          <a class="pill-btn pill-btn--soft" href="#result">リザルト登録</a>
          <a class="pill-btn pill-btn--ghost" href="#settings">設定・バックアップ</a>
        </div>
      </section>

      <section class="card stack">
        <h2 class="card__title">登録キャラクター一覧</h2>
        ${chars.length ? `
          <div class="stack">
            ${chars.map((c) => `
              <div class="row" style="justify-content:space-between;">
                <span>${escapeHtml(c.name || "名称未設定")} <span class="muted">Lv.${Number(c.level || 1)}</span></span>
                <button type="button" class="pill-btn pill-btn--ghost" data-select-char="${escapeAttr(c.id)}">切替</button>
              </div>
            `).join("")}
          </div>
        ` : `<span class="muted">登録済みキャラクターなし</span>`}
      </section>
    </div>
  `;

  root.querySelectorAll("[data-select-char]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.setActiveCharacter(btn.dataset.selectChar);
      showToast("対象キャラクターを切り替えました");
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
