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

  const growthList = charObj.growthHistory || [];
  const expVal = charObj.exp !== undefined ? Number(charObj.exp) : 3000;
  const moneyVal = charObj.money !== undefined ? Number(charObj.money) : 1200;
  const honorVal = charObj.honor !== undefined ? Number(charObj.honor) : 0;

  root.innerHTML = `
    <div class="grid-2">
      <section class="stack">
        <div class="card">
          ${renderPortraitViewer(charObj.portraits, currentExpr)}
        </div>
        <div class="card stack">
          <h2 class="card__title">基本情報</h2>
          <div class="kv-list">
            <div class="kv-row">
              <span class="kv-label">名前</span>
              <span class="kv-value">${escapeHtml(charObj.name)}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">種族</span>
              <span class="kv-value">${escapeHtml(charObj.race || "-")}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">レベル</span>
              <span class="kv-value">${Number(charObj.level || 1)}</span>
            </div>
            <div class="kv-row">
              <span class="kv-label">HP</span>
              <span class="kv-value">${Number(charObj.hp ?? 0)} / ${Number(charObj.maxHp ?? 0)}</span>
            </div>
          </div>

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

          ${renderTagChips(charObj.tags)}
        </div>
      </section>

      <section class="stack">
        <div class="card stack">
          <h2 class="card__title">能力・特徴</h2>
          <div class="kv-list">
            <div class="kv-row kv-row--block">
              <span class="kv-label">種族特徴</span>
              <span class="kv-value">${escapeHtml(charObj.raceFeature || "-")}</span>
            </div>
            <div class="kv-row kv-row--block">
              <span class="kv-label">一般技能</span>
              <span class="kv-value">${escapeHtml(charObj.generalSkills || "-")}</span>
            </div>
            <div class="kv-row kv-row--block">
              <span class="kv-label">称号</span>
              <span class="kv-value">${escapeHtml(charObj.title || "-")}</span>
            </div>
            <div class="kv-row kv-row--block">
              <span class="kv-label">特殊能力</span>
              <span class="kv-value">${escapeHtml(charObj.specialAbilities || "-")}</span>
            </div>
            <div class="kv-row kv-row--block">
              <span class="kv-label">メモ</span>
              <span class="kv-value">${escapeHtml(charObj.memo || "-")}</span>
            </div>
          </div>
        </div>

        <div class="card stack">
          <h2 class="card__title">成長歴</h2>
          ${growthList.map((g) => `
            <details class="accordion-details">
              <summary>${escapeHtml(g.date || "")} ${escapeHtml(g.title || "")}</summary>
              <ul class="accordion-list">
                <li>経験点 +${Number(g.exp || 0).toLocaleString("ja-JP")} / 所持金 +${Number(g.money || 0).toLocaleString("ja-JP")}G / 名誉点 +${Number(g.honor || 0).toLocaleString("ja-JP")}</li>
                ${g.growth ? `<li>成長：${escapeHtml(g.growth)}</li>` : ""}
                ${g.items ? `<li>入手：${escapeHtml(g.items)}</li>` : ""}
              </ul>
            </details>
          `).join("") || `<span class="muted">成長歴はまだありません</span>`}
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
