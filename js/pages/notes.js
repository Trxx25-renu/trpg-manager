import { todayISO } from "../core/datetime.js";
import { showToast } from "../components/toast.js";

export function renderNotes(root, state) {
  const draft = state.temp.ssDraft;
  const notes = state.persistent.notes;

  root.innerHTML = `
    <div class="grid-2">
      <section class="stack">
        <form class="card stack" id="note-form">
          <h2 class="card__title">記録・メモ保存</h2>
          <input type="text" class="input" name="title" placeholder="タイトル" required />
          <input type="text" class="input" name="tag" placeholder="タグ（例：セッション記録, 設定メモ）" />
          <textarea class="textarea" name="body" placeholder="本文" required></textarea>
          <button type="submit" class="pill-btn pill-btn--block">正式記録として保存</button>
        </form>

        <section class="card stack">
          <h2 class="card__title">SS下書き（一時保存）</h2>
          <input type="text" class="input" id="draft-title" placeholder="下書きタイトル" value="${escapeHtml(draft.title || "")}" />
          <textarea class="textarea" id="draft-body" placeholder="SS下書き（ブラウザの一時領域に自動保存）">${escapeHtml(draft.body || "")}</textarea>
        </section>
      </section>

      <section class="card stack">
        <h2 class="card__title">保存済み記録</h2>
        ${notes.map((n) => `
          <div class="note-item stack">
            <div class="row" style="justify-content:space-between;">
              <strong>${escapeHtml(n.title)}</strong>
              <button type="button" class="pill-btn pill-btn--danger" data-del-note="${n.id}">削除</button>
            </div>
            <div class="muted">${escapeHtml(n.date)} ${n.tag ? `/ #${escapeHtml(n.tag)}` : ""}</div>
            <div>${escapeHtml(n.body)}</div>
          </div>
        `).join("") || `<span class="muted">記録はまだありません</span>`}
      </section>
    </div>
  `;

  root.querySelector("#note-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    state.addNote({
      id: `note-${Date.now()}`,
      title: String(fd.get("title") || ""),
      tag: String(fd.get("tag") || ""),
      body: String(fd.get("body") || ""),
      date: todayISO()
    });
    e.currentTarget.reset();
    showToast("記録を保存しました");
  });

  const saveDraft = () => {
    state.updateSsDraft({
      title: root.querySelector("#draft-title")?.value || "",
      body: root.querySelector("#draft-body")?.value || "",
      updatedAt: Date.now()
    });
  };
  root.querySelector("#draft-title")?.addEventListener("input", saveDraft);
  root.querySelector("#draft-body")?.addEventListener("input", saveDraft);

  root.querySelectorAll("[data-del-note]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.deleteNote(btn.dataset.delNote);
      showToast("記録を削除しました");
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
