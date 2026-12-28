import { state } from "./core/state.js";
import { getRouteFromHash, updateHeaderNavigation } from "./core/router.js";
import { renderHome } from "./pages/home.js";
import { renderSheet } from "./pages/sheet.js";
import { renderBattle } from "./pages/battle.js";
import { renderResult } from "./pages/result.js";
import { renderNotes } from "./pages/notes.js";
import { renderSettings } from "./pages/settings.js";
import { renderContextBar } from "./components/header.js";

const ROUTES = {
  home: renderHome,
  sheet: renderSheet,
  battle: renderBattle,
  result: renderResult,
  notes: renderNotes,
  settings: renderSettings
};

function navigateTo(route) {
  window.location.hash = `#${route}`;
}

function renderApp() {
  const route = getRouteFromHash();
  state.route = route;
  const root = document.getElementById("app-root");
  if (!root) return;

  const activeChar = state.getActiveCharacter();
  updateHeaderNavigation(route, activeChar?.name || "");

  const headerContext = document.getElementById("header-context");
  if (headerContext) {
    renderContextBar(headerContext, state, navigateTo);
  }

  const renderer = ROUTES[route] || renderHome;
  renderer(root, state);
}

document.getElementById("btn-theme-toggle")?.addEventListener("click", () => {
  const next = state.persistent.settings.theme === "dark" ? "light" : "dark";
  state.updateSettings({ theme: next });
});

document.getElementById("btn-compact-toggle")?.addEventListener("click", () => {
  state.updateSettings({ compact: !state.persistent.settings.compact });
});

document.getElementById("btn-edit-toggle")?.addEventListener("click", () => {
  const next = !state.persistent.settings.editMode;
  state.updateSettings({ editMode: next });
  const btn = document.getElementById("btn-edit-toggle");
  if (btn) btn.textContent = next ? "編集中" : "閲覧";
});

window.addEventListener("hashchange", renderApp);
state.subscribe(renderApp);
state.applyAppearance();
renderApp();
