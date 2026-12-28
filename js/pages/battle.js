import { showToast } from "../components/toast.js";

const DEFAULT_CONSUMABLES = [
  { id: "mako-herb", name: "魔香草", unitPrice: 100, qty: 0, used: 0 },
  { id: "ration", name: "保存食", unitPrice: 50, qty: 0, used: 0 },
  { id: "heal-potion", name: "救命草", unitPrice: 30, qty: 0, used: 0 }
];

function normalizeItems(charObj, battleState) {
  const baseList = Array.isArray(charObj?.items) && charObj.items.length
    ? charObj.items.map((it, idx) => ({
        id: it.id || `item-${idx}`,
        name: String(it.name || "名称未設定"),
        unitPrice: Number(it.unitPrice ?? it.price ?? 0),
        qty: Number(it.qty ?? it.count ?? 0),
        used: 0
      }))
    : DEFAULT_CONSUMABLES.map((d) => ({ ...d }));

  const savedUsedMap = battleState?.usedMap || {};
  const savedExtraList = Array.isArray(battleState?.extraItems) ? battleState.extraItems : [];

  const merged = baseList.map((item) => ({
    ...item,
    used: Number(savedUsedMap[item.id] ?? savedUsedMap[item.name] ?? 0)
  }));

  return { merged, extraList: savedExtraList };
}

export function renderBattle(root, state) {
  const charObj = state.getActiveCharacter?.();
  const battle = state.temp?.battle || {};

  const hp = Number(battle.hp ?? charObj?.hp ?? 30);
  const maxHp = Number(battle.maxHp ?? charObj?.maxHp ?? 30);
  const mp = Number(battle.mp ?? 0);
  const round = Number(battle.round ?? 1);
  const memo = String(battle.memo || "");

  const { merged: items, extraList } = normalizeItems(charObj, battle);

  const consumableCost = items.reduce((sum, it) => sum + Number(it.unitPrice || 0) * Number(it.used || 0), 0);
  const extraCost = extraList.reduce((sum, it) => sum + Number(it.unitPrice || 0) * Number(it.used || 0), 0);
  const totalConsumableCost = consumableCost + extraCost;

  const lootItemsText = [
    ...items.filter((i) => i.used > 0).map((i) => `${i.name}消費×${i.used}`),
    ...extraList.filter((i) => i.used > 0).map((i) => `${i.name}×${i.used}`)
  ].join("、");

  root.innerHTML = `
    <div class="grid-2">
      <section class="card stack">
        <div class="section-head">
          <h2 class="card__title">戦闘一時メモ＆消耗品</h2>
          <span class="target-badge">対象：${escapeHtml(charObj?.name || "未選択")}</span>
        </div>
        <div class="muted">HP・ラウンド・消耗品は一時保存（sessionStorage）され、リザルト画面へ自動引き継ぎできます。</div>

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

        <div class="stack">
          <div class="section-head">
            <h3 class="card__subtitle">消耗品・アイテム消費カウント</h3>
            <span class="target-badge target-badge--subtle tabular-nums">消耗品費：${totalConsumableCost.toLocaleString("ja-JP")}G</span>
          </div>

          <div class="kv-list" id="battle-items-list">
            ${items.map((it) => {
              const remain = Math.max(0, it.qty - it.used);
              return `
                <div class="kv-row" data-item-id="${escapeAttr(it.id)}">
                  <div class="kv-label">
                    <strong>${escapeHtml(it.name)}</strong>
                    <span class="muted tabular-nums">単価 ${it.unitPrice.toLocaleString("ja-JP")}G / 残 ${remain}</span>
                  </div>
                  <div class="row">
                    <button type="button" class="pill-btn pill-btn--ghost pill-btn--sm" data-use-delta="-1" data-id="${escapeAttr(it.id)}">-1</button>
                    <span class="tabular-nums" style="min-width:3.5em;text-align:center;">消費 ${it.used}</span>
                    <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-use-delta="1" data-id="${escapeAttr(it.id)}">+1</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>

          <form class="row" id="battle-add-extra-form">
            <input type="text" class="input" name="name" placeholder="臨時アイテム名（例：アウェイクン）" required />
            <input type="number" class="input input--sm" name="unitPrice" value="100" min="0" placeholder="単価G" />
            <button type="submit" class="pill-btn pill-btn--soft pill-btn--sm">消費追加</button>
          </form>
        </div>

        <label class="field">
          <span class="field__label">行動・バフ・宣言メモ</span>
          <textarea class="textarea" id="battle-memo" rows="5" placeholder="敵の座標、防護点、補助魔法の残りターンなど">${escapeHtml(memo)}</textarea>
        </label>

        <div class="row">
          <button type="button" class="pill-btn" id="btn-battle-save">一時保存を更新</button>
          <button type="button" class="pill-btn pill-btn--soft" id="btn-apply-char-items">キャラ所持へ消費反映</button>
          <a class="pill-btn pill-btn--ghost" href="#result" id="btn-go-result">リザルトへ自動入力</a>
          <button type="button" class="pill-btn pill-btn--danger" id="btn-battle-reset">リセット</button>
        </div>
      </section>

      <section class="card stack">
        <h2 class="card__title">参照ステータス＆自動連携プレビュー</h2>
        <div class="kv-list">
          <div class="kv-row">
            <span class="kv-label">名前</span>
            <span class="kv-value">${escapeHtml(charObj?.name || "-")}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">最大HP</span>
            <span class="kv-value tabular-nums">${maxHp.toLocaleString("ja-JP")}</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">所持金（現在）</span>
            <span class="kv-value tabular-nums">${Number(charObj?.money ?? 1200).toLocaleString("ja-JP")}G</span>
          </div>
          <div class="kv-row">
            <span class="kv-label">今回の消耗品費</span>
            <span class="kv-value tabular-nums">-${totalConsumableCost.toLocaleString("ja-JP")}G</span>
          </div>
          <div class="kv-row kv-row--block">
            <span class="kv-label">リザルト自動入力（アイテム欄）</span>
            <span class="kv-value">${escapeHtml(lootItemsText || "（消費・獲得なし）")}</span>
          </div>
        </div>

        <form class="stack" id="manual-sheet-item-form">
          <h3 class="card__subtitle">シート手動入力（所持アイテム・単価）</h3>
          <div class="row">
            <input type="text" class="input" name="name" placeholder="アイテム名" required />
            <input type="number" class="input input--sm" name="qty" value="1" min="0" placeholder="個数" />
            <input type="number" class="input input--sm" name="unitPrice" value="100" min="0" placeholder="単価G" />
            <button type="submit" class="pill-btn pill-btn--soft pill-btn--sm">追加</button>
          </div>
        </form>
      </section>
    </div>
  `;

  const saveBattleDraft = (patch = {}) => {
    const roundVal = Number(root.querySelector("#battle-round")?.value ?? round);
    const hpVal = Number(root.querySelector("#battle-hp")?.value ?? hp);
    const mpVal = Number(root.querySelector("#battle-mp")?.value ?? mp);
    const memoVal = String(root.querySelector("#battle-memo")?.value ?? memo);

    const nextBattle = {
      ...battle,
      round: roundVal,
      hp: hpVal,
      maxHp,
      mp: mpVal,
      memo: memoVal,
      usedMap: { ...(battle.usedMap || {}) },
      extraItems: [...extraList],
      consumableCost: totalConsumableCost,
      lootItemsText,
      ...patch
    };

    // リザルト画面が参照する下書き領域も同期
    state.temp = {
      ...(state.temp || {}),
      battle: nextBattle,
      resultDraft: {
        characterId: charObj?.id || null,
        moneyDelta: -totalConsumableCost,
        items: lootItemsText,
        memo: memoVal ? `[戦闘メモ] ${memoVal}` : ""
      }
    };

    if (typeof state.updateTempBattle === "function") {
      state.updateTempBattle(nextBattle);
    } else if (typeof state.notify === "function") {
      state.notify();
    }
  };

  root.querySelector("#btn-hp-minus")?.addEventListener("click", () => {
    saveBattleDraft({ hp: Number(root.querySelector("#battle-hp")?.value ?? hp) - 5 });
  });

  root.querySelector("#btn-hp-plus")?.addEventListener("click", () => {
    saveBattleDraft({ hp: Number(root.querySelector("#battle-hp")?.value ?? hp) + 5 });
  });

  root.querySelector("#btn-round-next")?.addEventListener("click", () => {
    saveBattleDraft({ round: Number(root.querySelector("#battle-round")?.value ?? round) + 1 });
  });

  root.querySelectorAll("[data-use-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const delta = Number(btn.dataset.useDelta || 0);
      const currentUsed = Number(battle.usedMap?.[id] ?? 0);
      const nextUsed = Math.max(0, currentUsed + delta);
      saveBattleDraft({
        usedMap: { ...(battle.usedMap || {}), [id]: nextUsed }
      });
    });
  });

  root.querySelector("#battle-add-extra-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "").trim();
    const unitPrice = Math.max(0, Number(fd.get("unitPrice") || 0));
    if (!name) return;
    const nextExtra = [...extraList, { id: `extra-${Date.now()}`, name, unitPrice, used: 1 }];
    saveBattleDraft({ extraItems: nextExtra });
    showToast(`${name} を消耗品に追加しました`);
  });

  root.querySelector("#manual-sheet-item-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!charObj) return;
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "").trim();
    const qty = Math.max(0, Number(fd.get("qty") || 0));
    const unitPrice = Math.max(0, Number(fd.get("unitPrice") || 0));
    if (!name) return;

    const currentItems = Array.isArray(charObj.items) ? [...charObj.items] : [];
    currentItems.push({ id: `item-${Date.now()}`, name, qty, unitPrice });
    state.updateCharacter?.(charObj.id, { items: currentItems });
    showToast(`${name} をキャラの所持アイテムに追加しました`);
  });

  root.querySelector("#btn-apply-char-items")?.addEventListener("click", () => {
    if (!charObj) return;
    const currentItems = Array.isArray(charObj.items) ? charObj.items : DEFAULT_CONSUMABLES;
    const nextItems = currentItems.map((it) => {
      const used = Number(battle.usedMap?.[it.id] ?? battle.usedMap?.[it.name] ?? 0);
      const qty = Math.max(0, Number(it.qty ?? it.count ?? 0) - used);
      return { ...it, qty, count: qty };
    });
    const nextMoney = Number(charObj.money ?? 1200) - totalConsumableCost;
    state.updateCharacter?.(charObj.id, { items: nextItems, money: nextMoney });
    saveBattleDraft({ usedMap: {}, extraItems: [] });
    showToast(`消費分を反映しました（-${totalConsumableCost.toLocaleString("ja-JP")}G）`);
  });

  root.querySelector("#btn-battle-save")?.addEventListener("click", () => {
    saveBattleDraft();
    showToast("戦闘メモと消耗品費を一時保存しました");
  });

  root.querySelector("#btn-go-result")?.addEventListener("click", () => {
    saveBattleDraft();
  });

  root.querySelector("#btn-battle-reset")?.addEventListener("click", () => {
    state.temp = {
      ...(state.temp || {}),
      battle: { round: 1, hp: maxHp, maxHp, mp: 0, memo: "", usedMap: {}, extraItems: [] },
      resultDraft: null
    };
    state.updateTempBattle?.(state.temp.battle);
    showToast("戦闘一時データをリセットしました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
