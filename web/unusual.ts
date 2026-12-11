/** The "Unusual today" section of the panel (docs/features/unusual-today.md, ADR 0044). */
import { colorOf, type LayerStore } from "./layers.ts";
import type { LayerEntry } from "./lib/catalogue.ts";
import { fmtNumber, layerText, t } from "./lib/i18n.ts";
import { effectKey, readUnusual, type Unusual } from "./lib/unusual.ts";
import { esc } from "./util.ts";

/** The file the build writes; undefined on a site without past days, or while the file is not there. */
async function load(layers: LayerEntry[]) {
  try {
    const res = await fetch("data/unusual.json", { cache: "no-cache" });
    return res.ok ? readUnusual(await res.json(), layers) : undefined;
  } catch {
    return undefined;
  }
}

export async function setupUnusual(
  el: HTMLElement,
  store: LayerStore,
  layers: LayerEntry[],
  actions: { zoomTo(id: string): void },
) {
  const found = await load(layers);
  if (!found) return { retranslate() {} };
  const list = el.querySelector("ul")!;
  const head = el.querySelector("h2")!;
  /** A factor with as many digits as it needs: "2.8×", "14×". */
  const factor = (n: number) => fmtNumber(n, { maximumFractionDigits: n < 10 ? 1 : 0 });
  const number = (n: number) => fmtNumber(n, { maximumFractionDigits: n < 100 ? 2 : 0 });

  function row(item: Unusual) {
    const layer = store.byId.get(item.layer)!;
    const name = layerText(layer).name;
    const effect = t(effectKey(item), {
      factor: factor(item.factor),
      percent: fmtNumber(item.factor, { style: "percent", maximumFractionDigits: 0 }),
    });
    const detail = t("unusual.detail", { today: number(item.today), typical: number(item.typical) });
    return `<li>
      <button type="button" data-unusual="${esc(layer.id)}" style="--c:${colorOf(layer)}" aria-label="${esc(t("unusual.show", { name }))}">
        <span class="unusual-name">${esc(name)}</span>
        <span class="unusual-effect">${esc(effect)}</span>
        <span class="unusual-detail">${esc(detail)}</span>
      </button>
    </li>`;
  }

  /** The colours follow the colour scheme, so every render reads them again. */
  function render() {
    head.title = t("unusual.tip", { days: found!.days });
    list.innerHTML = found!.items.map(row).join("");
    el.hidden = false;
  }
  el.addEventListener("click", (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-unusual]")?.dataset.unusual;
    if (!id) return;
    // What is unusual is about today's data, whatever day the slider shows, and about the layer as a whole.
    void store.setDay(undefined);
    if (store.onlyNew) store.setOnlyNew(false);
    actions.zoomTo(id);
  });
  render();
  return { retranslate: render };
}
