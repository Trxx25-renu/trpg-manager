import { formatTimeNow } from "../core/datetime.js";
import { showToast } from "../components/toast.js";

export function renderBattle(root, state) {
  const charObj = state.getActiveCharacter();
  const battle = state.temp.battle;
  const maxHp = battle.maxHp || charObj?.maxHp || 30;
  const hp = battle.active ? battle.hp : (charObj?.hp ?? maxHp);
  const ratio = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));

  root.innerHTML = `
    <div class="grid-2">
      <section class="card stack">
        <h2 class="card__title">戦闘管理（一時保存）</h2>
        <div class="row" style="justify-content:space-between;">
          <span>対象：<strong>${escapeHtml(charObj?.name || "未選択")}</strong></span>
          <span class="tag-chip">${battle.active ? `戦闘中 / R${battle.round}` : "待機中"}</span>
        </div>
        <div>
          <div class="row" style="justify-content:space-between;margin-bottom:4px;">
            <span>HP：${hp} / ${maxHp}</span>
            <div class="row">
              <button type="button" class="pill-btn pill-btn--ghost" id="btn-round-prev">R-</button>
              <button type="button" class="pill-btn pill-btn--ghost" id="btn-round-next">R+</button>
            </div>
          </div>
          <div class="battle-hp-bar"><div class="battle-hp-bar__fill" style="width:${ratio}%"></div></div>
        </div>
        <div class="row">
          <input type="number" class="input" id="battle-delta" placeholder="数値（ダメージ/回復）" style="max-width:180px;" />
          <button type="button" class="pill-btn pill-btn--danger" id="btn-damage">ダメージ</button>
          <button type="button" class="pill-btn pill-btn--soft" id="btn-heal">回復</button>
        </div>
        <div class="row">
          <button type="button" class="pill-btn pill-btn--ghost" id="btn-attack">攻撃</button>
          <button type="button" class="pill-btn pill-btn--ghost" id="btn-evade">回避</button>
          <button type="button" class="pill-btn" id="btn-start">${battle.active ? "戦闘終了" : "戦闘開始"}</button>
        </div>
        <input type="text" class="input" id="battle-status" placeholder="状態異常・バフ" value="${escapeHtml(battle.status || "")}" />
        <textarea class="textarea" id="battle-note" placeholder="戦闘メモ">${escapeHtml(battle.note || "")}</textarea>
      </section>

      <section class="card stack">
        <h2 class="card__title">行動ログ</h2>
        <div class="battle-log">
          ${(battle.logs || []).map((l) => `<div class="note-item">${escapeHtml(l)}</div>`).join("") || `<span class="muted">ログはありません</span>`}
        </div>
      </section>
    </div>
  `;

  const pushLog = (text) => {
    const logs = [`[${formatTimeNow()}] R${state.temp.battle.round} ${text}`, ...(state.temp.battle.logs || [])];
    state.updateTempBattle({ logs: logs.slice(0, 50) });
  };

  root.querySelector("#btn-start")?.addEventListener("click", () => {
    if (!battle.active) {
      state.updateTempBattle({ active: true, round: 1, hp: charObj?.hp ?? maxHp, maxHp });
      pushLog("戦闘開始");
      showToast("戦闘を開始しました");
    } else {
      state.updateTempBattle({ active: false });
      pushLog("戦闘終了");
      showToast("戦闘を終了しました");
    }
  });

  root.querySelector("#btn-round-prev")?.addEventListener("click", () => {
    state.updateTempBattle({ round: Math.max(1, (state.temp.battle.round || 1) - 1) });
  });
  root.querySelector("#btn-round-next")?.addEventListener("click", () => {
    state.updateTempBattle({ round: (state.temp.battle.round || 1) + 1 });
  });

  const applyDelta = (sign) => {
    const val = Math.abs(Number(root.querySelector("#battle-delta").value || 0));
    if (!val) return;
    const nextHp = Math.max(0, Math.min(maxHp, hp + sign * val));
    state.updateTempBattle({ active: true, hp: nextHp, maxHp });
    pushLog(sign < 0 ? `ダメージ ${val}（HP:${nextHp}）` : `回復 ${val}（HP:${nextHp}）`);
  };

  root.querySelector("#btn-damage")?.addEventListener("click", () => applyDelta(-1));
  root.querySelector("#btn-heal")?.addEventListener("click", () => applyDelta(1));
  root.querySelector("#btn-attack")?.addEventListener("click", () => pushLog("行動：攻撃"));
  root.querySelector("#btn-evade")?.addEventListener("click", () => pushLog("行動：回避"));
  root.querySelector("#battle-status")?.addEventListener("change", (e) => state.updateTempBattle({ status: e.target.value }));
  root.querySelector("#battle-note")?.addEventListener("change", (e) => state.updateTempBattle({ note: e.target.value }));
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
