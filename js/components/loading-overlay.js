export function createLoadingBadge(text = "読み込み中...") {
  const span = document.createElement("span");
  span.className = "tag-chip";
  span.textContent = text;
  return span;
}
