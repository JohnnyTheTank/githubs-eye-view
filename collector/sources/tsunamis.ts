import { compact, defineSource, num, point } from "../lib/define.ts";

const pad = (n: number) => String(n).padStart(2, "0");

/** "S. California" + "Usa" → "S. California, USA"; "Kangra, India" already ends with its country. */
function placeName(place?: string, country?: string): string {
  const named = place && country && place.endsWith(country) ? place : [place, country].filter(Boolean).join(", ");
  return named
    .replace(/\bUsa\b/g, "USA")
    .replace(/, (Ak|Wa|Hi|Ca|Or), USA$/, (_, state) => `, ${state.toUpperCase()}, USA`);
}

export default defineSource({
  id: "tsunamis",
  name: "Tsunamis since 1900 and current bulletins",
  repo: "turris2121/T.W.",
  category: "nature",
  theme: "hazards",
  description:
    "Where a tsunami began since 1900, sized by its highest wave, or the earthquake behind a tsunami bulletin that is current now. Not a warning service: follow the official centres.",
  unit: "m, highest wave",
  color: "#2f8cff",
  license:
    "Public domain, NOAA National Centers for Environmental Information (tsunami database) and tsunami.gov; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const [now, past] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/alerts.json")),
      ctx.json<any[]>(ctx.raw(this.repo, "main", "data/historical_tsunamis.json")),
    ]);
    if (!Array.isArray(now.tsunami_info) || !Array.isArray(past)) throw new Error("tsunamis: unexpected format");
    // The past ones keep the layer from being empty: an empty result would leave the last bulletin on the map.
    const current = [...(now.official_tsunami ?? []), ...now.tsunami_info].map((b: any) =>
      point(b.lon, b.lat, {
        title: b.region || "Tsunami bulletin",
        label: [b.bulletin || b.category, b.mag ? `M${b.mag}` : undefined].filter(Boolean).join(" · "),
        time: b.time,
        url: b.url,
        key: b.id,
        extra: { kind: "current bulletin", category: b.category ?? null, issued_by: b.center ?? null },
      }),
    );
    const history = past.map((t) => {
      const h = num(t.h);
      const mag = num(t.mag);
      return point(t.lon, t.lat, {
        title: placeName(t.place, t.country),
        value: h,
        label: [
          String(t.y),
          h === undefined ? "wave height unknown" : `wave up to ${h} m`,
          mag === undefined ? undefined : `M${mag}`,
        ]
          .filter(Boolean)
          .join(" · "),
        time: t.m ? `${t.y}-${pad(t.m)}-${pad(t.d ?? 1)}` : `${t.y}-01-01`,
        url: `https://www.ngdc.noaa.gov/hazel/view/hazards/tsunami/event-more-info/${t.id}`,
        key: `ncei-${t.id}`,
        extra: { kind: "past tsunami", deaths: num(t.deaths) ?? null },
      });
    });
    return compact([...current, ...history]);
  },
});
