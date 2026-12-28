import { todayISO } from "../core/datetime.js";
import { showToast } from "../components/toast.js";

export function renderResult(root, state) {
  const charObj = state.getActiveCharacter();
  const results = state.persistent.results;

  root.innerHTML = `
    <div class="grid-2">
      <form class="card stack" id="result-form">
        <h2 class="card__title">リザルト登録</h2>
        <div class="muted">反映対象：<strong>${escapeHtml(charObj?.name || "未選択")}</strong></div>
        <label class="field">
          <span class="field__label">セッション名</span>
          <input type="text" class="input" name="title" placeholder="セッション名" required />
        </label>
        <label class="field">
          <span class="field__label">日付</span>
          <input type="date" class="input" name="date" value="${todayISO()}" />
        </label>
        <div class="grid-3">
          <label class="field">
            <span class="field__label">経験点</span>
            <input type="number" class="input" name="exp" value="0" />
          </label>
          <label class="field">
            <span class="field__label">所持金（G）</span>
            <input type="number" class="input" name="money" value="0" />
          </label>
          <label class="field">
            <span class="field__label">名誉点</span>
            <input type="number" class="input" name="honor" value="0" />
          </label>
        </div>
        <label class="field">
          <span class="field__label">入手アイテム</span>
          <input type="text" class="input" name="items" placeholder="入手アイテム" />
        </label>
        <label class="field">
          <span class="field__label">成長内容</span>
          <input type="text" class="input" name="growth" placeholder="例：器用度+1、魔物知識+1" />
        </label>
        <label class="field">
          <span class="field__label">自由メモ</span>
          <textarea class="textarea" name="memo" placeholder="自由メモ"></textarea>
        </label>
        <label class="row muted">
          <input type="checkbox" name="apply" checked />
          キャラクター累計値と成長歴へ反映する
        </label>
        <button type="submit" class="pill-btn pill-btn--block">リザルトを保存</button>
      </form>

      <section class="card stack">
        <h2 class="card__title">保存済みリザルト</h2>
        ${results.map((r) => `
          <div class="result-item stack">
            <strong>${escapeHtml(r.date)} ${escapeHtml(r.title)}</strong>
            <div class="muted">経験点：${Number(r.exp || 0).toLocaleString("ja-JP")} / 所持金：${Number(r.money || 0).toLocaleString("ja-JP")}G / 名誉点：${Number(r.honor || 0).toLocaleString("ja-JP")}</div>
            ${r.growth ? `<div class="muted">成長：${escapeHtml(r.growth)}</div>` : ""}
            ${r.items ? `<div class="muted">入手：${escapeHtml(r.items)}</div>` : ""}
          </div>
        `).join("") || `<span class="muted">リザルトはまだありません</span>`}
      </section>
    </div>
  `;

  root.querySelector("#result-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    state.addResult(
      {
        id: `res-${Date.now()}`,
        characterId: charObj?.id || null,
        title: String(fd.get("title") || ""),
        date: String(fd.get("date") || todayISO()),
        exp: Number(fd.get("exp") || 0),
        money: Number(fd.get("money") || 0),
        honor: Number(fd.get("honor") || 0),
        items: String(fd.get("items") || ""),
        growth: String(fd.get("growth") || ""),
        memo: String(fd.get("memo") || "")
      },
      Boolean(fd.get("apply"))
    );
    e.currentTarget.reset();
    showToast("リザルトと成長歴を保存しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
