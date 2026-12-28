export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function formatTimeNow() {
  const d = new Date();
  return d.toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
}
