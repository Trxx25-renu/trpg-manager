const EXPRESSIONS = ["00.通常", "01.笑顔", "02.困惑", "03.戦闘"];

export function renderPortraitViewer(portraits = {}, activeExpr = "00.通常") {
  const src = portraits[activeExpr] || "";
  return `
    <div class="stack">
      <div class="row" id="expr-tabs">
        ${EXPRESSIONS.map((expr) => `
          <button type="button" class="pill-btn ${expr === activeExpr ? "" : "pill-btn--ghost"}" data-expr="${expr}">${expr}</button>
        `).join("")}
      </div>
      <div class="sheet-portrait-frame">
        ${src ? `<img src="${src}" alt="${activeExpr}" />` : `<span class="muted">立ち絵未設定（${activeExpr}）</span>`}
      </div>
      <label class="pill-btn pill-btn--soft edit-only" style="cursor:pointer;">
        立ち絵画像を登録（${activeExpr}）
        <input type="file" accept="image/*" id="portrait-upload" hidden />
      </label>
    </div>
  `;
}
