export function renderAppHeader(headerRoot, state, onNavigate) {
  const chars = state.persistent.characters || [];
  const active = state.getActiveCharacter();
  const pending = state.hasPendingExport ? state.hasPendingExport() : false;

  const tabs = [
    { id: "home", label: "ホーム" },
    { id: "sheet", label: "キャラシ" },
    { id: "battle", label: "戦闘" },
    { id: "result", label: "リザルト" },
    { id: "notes", label: "記録" },
    { id: "settings", label: "設定" }
  ];

  headerRoot.innerHTML = `
    <div class="header-bar header-bar--nav">
      <nav class="nav-tabs" aria-label="メインメニュー">
        ${tabs.map((t) => `
          <button
            type="button"
            class="nav-tab ${state.route === t.id ? "is-active" : ""}"
            data-route="${t.id}"
          >${t.label}</button>
        `).join("")}
      </nav>
    </div>

    <div class="header-bar header-bar--context">
      <div class="context-left">
        <span class="context-label">対象キャラ</span>
        <select class="select select--compact" id="header-char-select" aria-label="対象キャラクター切替">
          ${chars.length
            ? chars.map((c) => `
                <option value="${escapeAttr(c.id)}" ${active?.id === c.id ? "selected" : ""}>
                  ${escapeHtml(c.name)}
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
    </div>
  `;

  headerRoot.querySelectorAll("[data-route]").forEach((btn) => {
    btn.addEventListener("click", () => onNavigate(btn.dataset.route));
  });

  headerRoot.querySelector("#header-char-select")?.addEventListener("change", (e) => {
    if (e.target.value) state.setActiveCharacter(e.target.value);
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
