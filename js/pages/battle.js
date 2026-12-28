import { showToast } from "../components/toast.js";

export function renderBattle(root, state) {
  const charObj = state.getActiveCharacter();
  const battle = state.temp?.battle || {};

  const hp = Number(battle.hp ?? charObj?.hp ?? 30);
  const maxHp = Number(battle.maxHp ?? charObj?.maxHp ?? 30);
  const mp = Number(battle.mp ?? 0);
  const round = Number(battle.round ?? 1);
  const memo = String(battle.memo || "");

  root.innerHTML = `
    <div class="grid-2">
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">戦闘一時メモ</h2>
          <span class="target-badge">対象：${escapeHtml(charObj?.name || "未選択")}</span>
        </div>
        <div class="muted">この画面のデータは一時保存（sessionStorage）で、外部JSONには含まれません。</div>

        <div class="grid-3">
          <label class="field">
            <span class="field__label">ラウンド</span>
            <input type="number" class="input" id="battle-round" value="${round}" min="1" />
          </label>
          <label class="field">
            <span class="field__label">現在HP</span>
            <input type="number" class="input" id="battle-hp" value="${hp}" />
          </label>
          <label class="field">
            <span class="field__label">MP</span>
            <input type="number" class="input" id="battle-mp" value="${mp}" />
          </label>
        </div>

        <div class="row">
          <button type="button" class="pill-btn pill-btn--soft" id="btn-hp-minus">HP -5</button>
          <button type="button" class="pill-btn pill-btn--soft" id="btn-hp-plus">HP +5</button>
          <button type="button" class="pill-btn pill-btn--ghost" id="btn-round-next">次ラウンド</button>
        </div>

        <label class="field">
          <span class="field__label">行動・バフ・宣言メモ</span>
          <textarea class="textarea" id="battle-memo" rows="8" placeholder="敵の座標、防護点、補助魔法の残りターンなど">${escapeHtml(memo)}</textarea>
        </label>

        <div class="row">
          <button type="button" class="pill-btn" id="btn-battle-save">一時保存を更新</button>
          <button type="button" class="pill-btn pill-btn--danger" id="btn-battle-reset">リセット</button>
        </div>
      </section>

      <section class="card stack">
        <h2 class="card__title">参照ステータス</h2>
        <div class="kv-list">
          <div class="kv-row">
            <span class="kv-label">名前</span>
            <span class="kv-value">${escapeHtml(charObj?.name || "-")}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">最大HP</span>
            <span class="kv-value">${maxHp.toLocaleString("ja-JP")}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">経験点</span>
            <span class="kv-value">${Number(charObj?.exp ?? 3000).toLocaleString("ja-JP")}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">所持金</span>
            <span class="kv-value">${Number(charObj?.money ?? 1200).toLocaleString("ja-JP")}G</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">名誉点</span>
            <span class="kv-value">${Number(charObj?.honor ?? 0).toLocaleString("ja-JP")}</span>
          </div>
        </div>
      </section>
    </div>
  `;

  const readForm = () => ({
    round: Number(root.querySelector("#battle-round")?.value || 1),
    hp: Number(root.querySelector("#battle-hp")?.value || 0),
    maxHp,
    mp: Number(root.querySelector("#battle-mp")?.value || 0),
    memo: String(root.querySelector("#battle-memo")?.value || "")
  });

  root.querySelector("#btn-hp-minus")?.addEventListener("click", () => {
    const next = readForm();
    state.updateTempBattle({ ...next, hp: next.hp - 5 });
  });

  root.querySelector("#btn-hp-plus")?.addEventListener("click", () => {
    const next = readForm();
    state.updateTempBattle({ ...next, hp: next.hp + 5 });
  });

  root.querySelector("#btn-round-next")?.addEventListener("click", () => {
    const next = readForm();
    state.updateTempBattle({ ...next, round: next.round + 1 });
  });

  root.querySelector("#btn-battle-save")?.addEventListener("click", () => {
    state.updateTempBattle(readForm());
    showToast("戦闘メモを一時保存しました");
  });

  root.querySelector("#btn-battle-reset")?.addEventListener("click", () => {
    state.updateTempBattle({
      round: 1,
      hp: maxHp,
      maxHp,
      mp: 0,
      memo: ""
    });
    showToast("戦闘メモをリセットしました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
