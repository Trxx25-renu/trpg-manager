export function renderContextBar(root, state, onNavigate) {
  const chars = state.persistent?.characters || [];
  const active = state.getActiveCharacter?.() || chars[0] || null;
  const pending = state.hasPendingExport ? state.hasPendingExport() : false;

  root.innerHTML = `
    <div class="context-left">
      <span class="context-label">対象キャラ</span>
      <select class="select select--compact" id="header-char-select" aria-label="対象キャラクター切替">
        ${chars.length
          ? chars.map((c) => `
              <option value="${escapeAttr(c.id)}" ${active?.id === c.id ? "selected" : ""}>
                ${escapeHtml(c.name || "名称未設定")}
              </option>
            `).join("")
          : `<option value="">未登録</option>`
        }
      </select>
      ${active ? `<span class="context-meta">Lv.${Number(active.level || 1)}</span>` : ""}
    </div>

    <div class="context-right">
      ${pending ? `
        <button type="button" class="pill-btn pill-btn--soft pill-btn--sm" data-route="settings">
          未書き出しあり
        </button>
      ` : `<span class="muted context-meta">保存済み</span>`}
    </div>
  `;

  root.querySelector("#header-char-select")?.addEventListener("change", (e) => {
    if (e.target.value) state.setActiveCharacter(e.target.value);
  });

  root.querySelectorAll("[data-route]").forEach((btn) => {
    btn.addEventListener("click", () => onNavigate(btn.dataset.route));
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
