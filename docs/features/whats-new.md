# What's new

**What:** "✨ What's new" shows only what appeared since yesterday: every layer that has something
[New](../GLOSSARY.md#new-feature), filtered down to it ([ADR 0028](../adr/0028-first-seen.md)).

A thing counts as already there when its [Feature key](../GLOSSARY.md#feature-key), or its title and position, were in
the previous run ([ADR 0032](../adr/0032-feature-keys.md)). A source without keys shows a renamed or moved thing as new.

- Layers with new features show "+N" in the [Layer panel](layer-panel.md).
- "Show all", the button again, "Highlights", "Everything", "Clear" or a theme's "Show" bring everything back. Switching
  single layers on and off keeps the filter. It ends the [Area filter](../GLOSSARY.md#area-filter): what is new is shown
  everywhere.
- The link says `new=1` ([Share links](sharing.md)); `#new=1` alone always opens today's news.
- The view is not remembered as the visitor's selection.
- The button only appears when something is new.
- The same news is available as [Atom feeds](feeds.md).

**What is not marked:** datasets where more than 60% of the features are new (ships, flights, today's earthquake feed),
everything in a dataset on the day it is added, and datasets cut
down to the [Feature cap](../GLOSSARY.md#feature-cap).

**Code:** `collector/lib/first-seen.ts` (dates), `sampleByKey` in `collector/lib/geo.ts`, `web/lib/fresh.ts` (what counts as new), `web/layers.ts` (filter),
`web/panel.ts`, `web/lib/selection.ts`.
