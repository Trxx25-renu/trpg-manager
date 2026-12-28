import { CLASSIFICATION_ICONS } from "../../data/icons.js";

export function renderClassificationLegend() {
  return `
    <div class="icon-legend">
      ${CLASSIFICATION_ICONS.map((item) => `
        <span class="icon-legend__item">
          <span>${item.label}</span>
          <strong>${item.symbol}</strong>
        </span>
      `).join("")}
    </div>
  `;
}
