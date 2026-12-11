# UI system

How buttons, fields and icons look and behave ([ADR 0038](../adr/0038-toolbar-and-no-spin.md)). The rules live at the top
of `web/style.css`; icons in `web/icons.ts`.

## Tokens

| Token                                      | Use                                                |
| ------------------------------------------ | -------------------------------------------------- |
| `--bg`, `--map-glow`                       | page and the glow behind the globe                 |
| `--panel`, `--tip-bg`, `--attrib-bg`       | panel, toolbar, cards and popups; tooltips; credit |
| `--text`, `--muted`                        | text, secondary text                               |
| `--line`, `--line-strong`                  | resting and hovered borders                        |
| `--tint`, `--tint-strong`                  | resting buttons and hovered rows; hovered ghosts   |
| `--accent`, `--accent-bg`, `--accent-line` | pressed state, focus, links                        |
| `--accent-hover`, `--on-accent`            | the primary button, hovered, and its text          |
| `--accent-glow`                            | the pulsing eye in the brand row                   |
| `--good`                                   | "new since yesterday" and "Link copied"            |
| `--ring`                                   | focus ring around buttons and fields               |
| `--star`, `--star-bg`                      | the GitHub star only                               |
| `--shadow`, `--shadow-strong`              | floating controls; panel, cards and popups         |
| `--scrollbar`, `--ctrl-icon`               | scrollbars; filter on MapLibre's control icons     |
| `--h-lg` 36, `--h-md` 32, `--h-sm` 26 px   | map controls, panel controls, controls inside rows |

Every colour is a token, with a dark value in `:root` and a light one under `:root[data-scheme="light"]`
([Colour scheme](../features/colour-scheme.md), [ADR 0039](../adr/0039-colour-scheme.md)). A new colour needs both.

On phones `--h-md` and `--h-sm` grow to 36 and 34 px, so everything is big enough for a finger, and fields use 16 px
text so iOS does not zoom.

## Buttons

Every button is a pill with `.btn` plus at most one kind and one size:

- `.btn`: outline, for the panel's main actions (presets, What's new, Surprise me, Tour, "Show").
- `.btn-ghost`: no border, muted until hovered, for secondary actions: toolbar icons, row icons, "Clear", pagers.
- `.btn-primary`: filled accent, at most one per view (the tour's "Next").
- `.btn-icon`: square, icon only. Needs `aria-label`, and a tooltip: `data-tip` on the map, `title` in the panel (the
  panel scrolls and would clip a drawn tooltip).
- Sizes: `.btn-sm`, default, `.btn-lg`.

States are shared: hover strengthens the border; `aria-pressed="true"` and `aria-expanded="true"` tint it with the accent;
`:focus-visible` shows the ring; `:disabled` fades it.

## Fields

`.field` wraps an `input` with a leading icon placeholder; the field is a pill of `--h-md`, with an accent border and
ring when focused. Inside the [Toolbar](../GLOSSARY.md#toolbar) the field has no border of its own: the toolbar takes
the focus ring.

## Icons

Line icons on a 24-px grid with a 2-px stroke, drawn for this project, so they need no attribution. Static markup asks
for one with `<span data-icon="name"></span>` (filled at start by `fillIcons`); templates call `icon("name")`. Buttons
use no emoji; the theme list keeps its emoji, which are content.

## Texts

Every text a visitor reads goes through `t("key")` ([Languages](../features/languages.md),
[ADR 0040](../adr/0040-ui-languages.md)): add the key to `web/i18n/en.ts` and to every other catalogue. Static
markup marks its texts instead:

- `data-i18n="key"` replaces the element's text. Put it on a `<span>` next to an icon, not on the button.
- `data-i18n-attr="aria-label=key,placeholder=key"` sets attributes.
- `data-i18n-html="key"` keeps child elements marked `data-slot="name"` (links, a live count) and puts them where the
  text has `{name}`.
