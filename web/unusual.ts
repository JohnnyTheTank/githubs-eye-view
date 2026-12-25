/**
 * "Unusual today" in the panel (docs/features/unusual-today.md, ADR 0044, ADR 0056): a row that works like a theme's.
 * It is closed at the start, unfolds to what is unusual, and "Show" puts exactly its layers on the map.
 */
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
  const open = el.querySelector<HTMLButtonElement>("[data-unusual-open]")!;
  const show = el.querySelector<HTMLButtonElement>("[data-unusual-show]")!;
  const count = el.querySelector(".theme-count")!;
  const ids = found.items.map((i) => i.layer);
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

  /** The count and the button follow what is on the map, as a theme's do. */
  function update() {
    const on = ids.filter((id) => store.enabled.has(id)).length;
    count.textContent = on ? `${fmtNumber(on)}/${fmtNumber(ids.length)}` : fmtNumber(ids.length);
    el.classList.toggle("on", on > 0);
    const all = on === ids.length;
    const label = t(all ? "panel.hideOnly" : "panel.showOnly", { name: t("unusual.title") });
    show.textContent = t(all ? "panel.hideTheme" : "panel.show");
    show.title = label;
    show.setAttribute("aria-label", label);
  }

  /** The colours follow the colour scheme, so every render reads them again. */
  function render() {
    open.title = t("unusual.tip", { days: found!.days });
    list.innerHTML = found!.items.map(row).join("");
    update();
    el.hidden = false;
  }

  open.addEventListener("click", () => {
    list.hidden = !list.hidden;
    open.setAttribute("aria-expanded", String(!list.hidden));
  });
  show.addEventListener("click", () => {
    if (ids.every((id) => store.enabled.has(id))) return store.set(ids, false);
    // What is unusual is about today's data, whatever day the slider shows.
    void store.setDay(undefined);
    store.only(ids);
  });
  list.addEventListener("click", (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-unusual]")?.dataset.unusual;
    if (!id) return;
    // Today's data here as well, and the layer as a whole.
    void store.setDay(undefined);
    if (store.onlyNew) store.setOnlyNew(false);
    actions.zoomTo(id);
  });
  store.onChange(update);
  render();
  return { retranslate: render };
}
