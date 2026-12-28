const ROUTE_LABELS = {
  home: "ホーム",
  sheet: "キャラクターシート",
  battle: "戦闘管理",
  result: "リザルト",
  notes: "記録・メモ",
  settings: "設定"
};

export function getRouteFromHash() {
  const raw = (location.hash || "#home").replace(/^#/, "");
  return ROUTE_LABELS[raw] ? raw : "home";
}

export function navigate(route) {
  location.hash = `#${route}`;
}

export function updateHeaderNavigation(route, charName = "") {
  document.querySelectorAll(".nav-tab").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.route === route);
  });
  const bc = document.getElementById("breadcrumb");
  if (!bc) return;
  const label = ROUTE_LABELS[route] || "ホーム";
  bc.textContent = charName && route === "sheet" ? `ホーム > ${label} > ${charName}` : `ホーム > ${label}`;
}
