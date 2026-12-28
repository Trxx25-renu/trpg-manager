import { todayISO } from "../core/datetime.js";
import { showToast } from "../components/toast.js";

export function renderResult(root, state) {
  const chars = state.persistent?.characters || [];
  const activeChar = state.getActiveCharacter?.() || chars[0] || null;
  const draft = state.temp?.resultDraft || null;

  const selectedId =
    (draft?.characterId && chars.some((c) => c.id === draft.characterId) ? draft.characterId : "") ||
    activeChar?.id ||
    "";
  const selectedChar = chars.find((c) => c.id === selectedId) || null;
  const results = state.persistent?.results || [];

  const defaultMoney = Number(draft?.moneyDelta ?? 0);
  const defaultItems = String(draft?.items || "");
  const defaultMemo = String(draft?.memo || "");

  root.innerHTML = `
    <div class="grid-2">
      <form class="card stack" id="result-form">
        <div class="section-head">
          <h2 class="card__title">リザルト登録</h2>
          <span class="target-badge">対象：${escapeHtml(selectedChar?.name || "未選択")}</span>
        </div>

        ${draft ? `
          <div class="muted">戦闘タブからの下書きを自動入力しています（所持金・アイテム・メモ）。</div>
        ` : ""}

        <label class="field">
          <span class="field__label">登録対象キャラクター</span>
          <select class="select" name="characterId" id="result-char-select">
            ${chars.length
              ? chars.map((c) => `
                  <option value="${escapeAttr(c.id)}" ${c.id === selectedId ? "selected" : ""}>
                    ${escapeHtml(c.name)}
                  </option>
                `).join("")
              : `<option value="">キャラクター未登録</option>`
            }
          </select>
        </label>

        <label class="field">
          <span class="field__label">セッション名</span>
          <input type="text" class="input" name="title" placeholder="例：第1話 遺跡探索" required />
        </label>

        <label class="field">
          <span class="field__label">実施日</span>
          <input type="date" class="input" name="date" value="${todayISO()}" />
        </label>

        <div class="grid-3">
          <label class="field">
            <span class="field__label">経験点</span>
            <input type="number" class="input" name="exp" value="0" />
          </label>
          <label class="field">
            <span class="field__label">所持金（G）</span>
            <input type="number" class="input" name="money" value="${defaultMoney}" />
          </label>
          <label class="field">
            <span class="field__label">名誉点</span>
            <input type="number" class="input" name="honor" value="0" />
          </label>
        </div>

        <label class="field">
          <span class="field__label">入手・消費アイテム</span>
          <input type="text" class="input" name="items" value="${escapeAttr(defaultItems)}" placeholder="例：魔香草×2、保存食" />
        </label>

        <label class="field">
          <span class="field__label">成長内容</span>
          <input type="text" class="input" name="growth" placeholder="例：器用度+1、魔物知識+1" />
        </label>

        <label class="field">
          <span class="field__label">自由メモ</span>
          <textarea class="textarea" name="memo" placeholder="感想やGMメモなど">${escapeHtml(defaultMemo)}</textarea>
        </label>

        <label class="row muted">
          <input type="checkbox" name="apply" checked />
          対象キャラクターの累計値と成長歴へ反映する
        </label>

        <button type="submit" class="pill-btn pill-btn--block">リザルトを保存</button>
      </form>

      <section class="card stack">
        <h2 class="card__title">保存済みリザルト</h2>
        ${results.map((r) => {
          const owner = chars.find((c) => c.id === r.characterId);
          return `
            <div class="result-item stack">
              <div class="result-item__top">
                <strong>${escapeHtml(r.date || "")} ${escapeHtml(r.title || "")}</strong>
                <span class="target-badge target-badge--subtle">${escapeHtml(owner?.name || "対象不明")}</span>
              </div>
              <div class="kv-list kv-list--compact">
                <div class="kv-row">
                  <span class="kv-label">経験点 / 所持金 / 名誉点</span>
                  <span class="kv-value tabular-nums">
                    ${Number(r.exp || 0).toLocaleString("ja-JP")} /
                    ${Number(r.money || 0).toLocaleString("ja-JP")}G /
                    ${Number(r.honor || 0).toLocaleString("ja-JP")}
                  </span>
                </div>
                ${r.growth ? `
                  <div class="kv-row kv-row--block">
                    <span class="kv-label">成長内容</span>
                    <span class="kv-value">${escapeHtml(r.growth)}</span>
                  </div>
                ` : ""}
                ${r.items ? `
                  <div class="kv-row kv-row--block">
                    <span class="kv-label">入手・消費アイテム</span>
                    <span class="kv-value">${escapeHtml(r.items)}</span>
                  </div>
                ` : ""}
                ${r.memo ? `
                  <div class="kv-row kv-row--block">
                    <span class="kv-label">メモ</span>
                    <span class="kv-value">${escapeHtml(r.memo)}</span>
                  </div>
                ` : ""}
              </div>
            </div>
          `;
        }).join("") || `<span class="muted">リザルトはまだありません</span>`}
      </section>
    </div>
  `;

  root.querySelector("#result-char-select")?.addEventListener("change", (e) => {
    if (e.target.value) state.setActiveCharacter(e.target.value);
  });

  root.querySelector("#result-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const charId = String(fd.get("characterId") || selectedId || "");
    state.addResult(
      {
        id: `res-${Date.now()}`,
        characterId: charId || null,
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

    if (state.temp) {
      state.temp.resultDraft = null;
    }

    e.currentTarget.reset();
    showToast("リザルトと成長歴を保存しました");
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
