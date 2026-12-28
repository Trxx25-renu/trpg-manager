export function openConfirmModal({ title, message, confirmLabel = "実行", onConfirm }) {
  const backdrop = document.getElementById("modal-backdrop");
  const card = document.getElementById("modal-card");
  if (!backdrop || !card) return;

  card.innerHTML = `
    <h2 class="card__title">${escapeHtml(title)}</h2>
    <p class="muted">${escapeHtml(message)}</p>
    <div class="row" style="justify-content:flex-end;margin-top:12px;">
      <button type="button" class="pill-btn pill-btn--ghost" id="modal-cancel">キャンセル</button>
      <button type="button" class="pill-btn pill-btn--danger" id="modal-ok">${escapeHtml(confirmLabel)}</button>
    </div>
  `;
  backdrop.hidden = false;

  const close = () => { backdrop.hidden = true; card.innerHTML = ""; };
  card.querySelector("#modal-cancel").onclick = close;
  card.querySelector("#modal-ok").onclick = () => { close(); onConfirm?.(); };
  backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
