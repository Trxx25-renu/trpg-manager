import { todayISO } from "../core/datetime.js";
import { showToast } from "../components/toast.js";

export function renderResult(root, state) {
  const charObj = state.getActiveCharacter();
  const results = state.persistent.results;

  root.innerHTML = `
    <div class="grid-2">
      <form class="card stack" id="result-form">
        <h2 class="card__title">リザルト登録</h2>
        <input type="text" class="input" name="title" placeholder="セッション名" required />
        <input type="date" class="input" name="date" value="${todayISO()}" />
        <div class="row">
          <input type="number" class="input" name="exp" placeholder="獲得経験点" value="0" />
          <input type="number" class="input" name="honor" placeholder="獲得名誉点" value="0" />
          <input type="number" class="input" name="money" placeholder="獲得報酬(G)" value="0" />
        </div>
        <input type="text" class="input" name="items" placeholder="入手アイテム" />
        <input type="text" class="input" name="growth" placeholder="成長内容" />
        <textarea class="textarea" name="memo" placeholder="自由メモ"></textarea>
        <label class="row muted">
          <input type="checkbox" name="apply" checked />
          キャラクター累計値へ反映する
        </label>
        <button type="submit" class="pill-btn pill-btn--block">リザルトを保存</button>
      </form>

      <section class="card stack">
        <h2 class="card__title">保存済みリザルト</h2>
        ${results.map((r) => `
          <div class="result-item stack">
            <strong>${escapeHtml(r.date)}　${escapeHtml(r.title)}</strong>
            <div class="muted">経験点：${r.exp} / 名誉点：${r.honor} / 報酬：${r.money}G</div>
            ${r.growth ? `<div class="muted">成長：${escapeHtml(r.growth)}</div>` : ""}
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
        honor: Number(fd.get("honor") || 0),
        money: Number(fd.get("money") || 0),
        items: String(fd.get("items") || ""),
        growth: String(fd.get("growth") || ""),
        memo: String(fd.get("memo") || "")
      },
      Boolean(fd.get("apply"))
    );
    e.currentTarget.reset();
    showToast("リザルトを保存しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
