import { loadSampleCharacter } from "../core/loader.js";
import { parseImportPayload } from "../core/parser.js";
import { openConfirmModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";

export function renderSettings(root, state) {
  const s = state.persistent.settings;
  const chars = state.persistent.characters;

  root.innerHTML = `
    <div class="grid-2">
      <section class="card stack settings-section">
        <h2 class="card__title">表示設定</h2>
        <label class="muted">テーマ</label>
        <select class="select" id="set-theme">
          <option value="light" ${s.theme === "light" ? "selected" : ""}>ライトモード</option>
          <option value="dark" ${s.theme === "dark" ? "selected" : ""}>ダークモード</option>
        </select>
        <label class="row muted">
          <input type="checkbox" id="set-compact" ${s.compact ? "checked" : ""} />
          コンパクト表示
        </label>
        <label class="row muted">
          アクセントカラー
          <input type="color" id="set-accent" value="${s.accent || "#5b7c99"}" />
        </label>
      </section>

      <section class="card stack settings-section">
        <h2 class="card__title">キャラクター登録・JSON入出力</h2>
        <button type="button" class="pill-btn pill-btn--soft" id="btn-load-lucia">テストデータ（ルチア）を読み込む</button>
        <textarea class="textarea" id="import-json" placeholder="JSONを貼り付けて読み込み"></textarea>
        <div class="row">
          <button type="button" class="pill-btn" id="btn-import-json">JSONを読み込む</button>
          <button type="button" class="pill-btn pill-btn--ghost" id="btn-export-json">全データ書き出し</button>
        </div>
        <hr class="divider" />
        <div class="stack">
          ${chars.map((c) => `
            <div class="row" style="justify-content:space-between;">
              <span>${escapeHtml(c.name)}</span>
              <button type="button" class="pill-btn pill-btn--danger" data-del-char="${c.id}">削除</button>
            </div>
          `).join("") || `<span class="muted">登録済みキャラクターなし</span>`}
        </div>
      </section>
    </div>
  `;

  root.querySelector("#set-theme")?.addEventListener("change", (e) => state.updateSettings({ theme: e.target.value }));
  root.querySelector("#set-compact")?.addEventListener("change", (e) => state.updateSettings({ compact: e.target.checked }));
  root.querySelector("#set-accent")?.addEventListener("change", (e) => state.updateSettings({ accent: e.target.value }));

  root.querySelector("#btn-load-lucia")?.addEventListener("click", async () => {
    try {
      const charObj = await loadSampleCharacter("char-lucia-001");
      state.upsertCharacter(charObj);
      showToast("ルチアを読み込みました");
    } catch (err) {
      showToast(err.message);
    }
  });

  root.querySelector("#btn-import-json")?.addEventListener("click", () => {
    try {
      const text = root.querySelector("#import-json").value;
      const payload = parseImportPayload(text);
      payload.characters.forEach((c) => state.upsertCharacter(c));
      showToast(`${payload.characters.length}件のキャラクターを読み込みました`);
    } catch (err) {
      showToast(err.message);
    }
  });

  root.querySelector("#btn-export-json")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state.persistent, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "trpg-manager-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  root.querySelectorAll("[data-del-char]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.delChar;
      openConfirmModal({
        title: "キャラクター削除",
        message: "このキャラクターデータを削除しますか？",
        confirmLabel: "削除",
        onConfirm: () => {
          state.deleteCharacter(id);
          showToast("削除しました");
        }
      });
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
