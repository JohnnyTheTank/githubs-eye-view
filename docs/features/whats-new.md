# What's new

**What:** "✨ What's new" shows only what appeared since yesterday: every layer that has something
[New](../GLOSSARY.md#new-feature), filtered down to it ([ADR 0028](../adr/0028-first-seen.md)).

- Layers with new features show "+N" in the [Layer panel](layer-panel.md).
- "Show all", the button again, "Highlights", "Everything", "Clear" or a theme's "Show" bring everything back. Switching
  single layers on and off keeps the filter.
- The link says `new=1` ([Share links](sharing.md)); `#new=1` alone always opens today's news.
- The view is not remembered as the visitor's selection.
- The button only appears when something is new.

**What is not marked:** datasets where more than 60% of the features are new (ships, flights, today's earthquake feed),
everything in a dataset on the day it is added, and datasets cut
down to the [Feature cap](../GLOSSARY.md#feature-cap).

**Code:** `collector/lib/first-seen.ts` (dates), `web/lib/fresh.ts` (what counts as new), `web/layers.ts` (filter),
`web/panel.ts`, `web/lib/selection.ts`.
