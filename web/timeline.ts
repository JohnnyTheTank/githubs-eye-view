/** The time slider under the globe: pick a past day or play through them (docs/features/time-slider.md). */
import type { LayerStore } from "./layers.ts";
import { dayLabel } from "./util.ts";

/** How long a day stays on screen while playing, after it has loaded. */
const STEP_MS = 1200;

export function setupTimeline(
  el: HTMLElement,
  store: LayerStore,
  days: string[],
  /** The visitor took the slider in hand. */
  onUse: () => void,
) {
  const play = el.querySelector<HTMLButtonElement>(".timeline-play")!;
  const range = el.querySelector<HTMLInputElement>("input")!;
  const label = el.querySelector<HTMLElement>(".timeline-date")!;
  // Positions 0 … days.length; the last one is the latest data.
  range.max = String(days.length);
  el.hidden = days.length === 0;
  /** Counts the runs of the play button, so that a stopped one cannot carry on. */
  let run = 0;
  let playing = false;

  function show() {
    const at = store.day ? days.indexOf(store.day) : days.length;
    range.value = String(at);
    label.textContent = store.day ? dayLabel(store.day) : "Latest";
    range.setAttribute("aria-valuetext", label.textContent);
  }

  function setPlaying(on: boolean) {
    playing = on;
    run++;
    play.textContent = on ? "⏸" : "▶";
    play.setAttribute("aria-label", on ? "Pause" : "Play the past days");
  }

  async function start() {
    setPlaying(true);
    const mine = run;
    // From the picked day onwards; from the oldest when the latest is on screen.
    let at = store.day ? days.indexOf(store.day) + 1 : 0;
    for (; at <= days.length && mine === run; at++) {
      const day = days[at];
      await store.setDay(day);
      show();
      await new Promise((resolve) => setTimeout(resolve, STEP_MS));
      // Something else changed the day, such as "What's new".
      if (store.day !== day) break;
    }
    if (mine === run) setPlaying(false);
  }

  play.addEventListener("click", () => {
    onUse();
    if (playing) setPlaying(false);
    else void start();
  });
  range.addEventListener("input", () => {
    onUse();
    setPlaying(false);
    void store.setDay(days[Number(range.value)]);
    show();
  });
  store.onChange(show);
  setPlaying(false);
  show();

  return { stop: () => setPlaying(false) };
}
