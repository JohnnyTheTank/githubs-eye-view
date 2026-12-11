/** Subject groups of the layer panel, in display order. Every source names exactly one (ADR 0016). */
export const THEMES = {
  flights: { label: "Flights & airspace", icon: "✈️" },
  ships: { label: "Ships & seaways", icon: "🚢" },
  transit: { label: "Rail, road & city transit", icon: "🚆" },
  space: { label: "Space & sky", icon: "🛰️" },
  hazards: { label: "Quakes, fires & floods", icon: "🔥" },
  weather: { label: "Weather, water & snow", icon: "🌊" },
  wildlife: { label: "Wildlife", icon: "🐻" },
  environment: { label: "Air, land & farming", icon: "🌿" },
  energy: { label: "Power & charging", icon: "⚡" },
  internet: { label: "Internet & tech", icon: "🌐" },
  economy: { label: "Prices, money & jobs", icon: "💶" },
  health: { label: "Health", icon: "🩺" },
  security: { label: "Conflict & safety", icon: "🛡️" },
  culture: { label: "City life & oddities", icon: "🛸" },
} as const;

export type Theme = keyof typeof THEMES;
