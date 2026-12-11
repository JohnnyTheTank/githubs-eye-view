import { compact, defineSource, point } from "../lib/define.ts";

const PETROL = new Set(["AI92", "AI95"]);
/** Statuses that say something about supply; "closed" and "unknown" do not. */
const KNOWN = new Set(["available", "unavailable", "probably_unavailable"]);

interface Station {
  address?: { fullname?: string; location?: { latitude?: number; longitude?: number } };
  fuels?: { category: string; status: string }[] | null;
}

interface Cell {
  lon: number;
  lat: number;
  withData: number;
  petrol: number;
  diesel: number;
  closed: number;
  regions: Map<string, number>;
}

/** "…, Клин, Московская обл., Россия, 141602" → "Московская обл." */
const region = (address: string) =>
  address
    .split(",")
    .map((p) => p.trim())
    .find((p) => /(^|\s)(обл\.|область|край|Республика|Респ\.|АО)(\s|$)/.test(p));

export default defineSource({
  id: "russia-fuel-availability",
  name: "Petrol availability at Russian filling stations",
  repo: "piterkey/azs",
  category: "infrastructure",
  theme: "economy",
  description:
    "A one-degree square of Russia: the share of its filling stations where Alfa-Bank's map reports AI-92 or AI-95 petrol.",
  unit: "% of stations with petrol",
  color: "#c6ff4d",
  license: "MIT (repository); data from Alfa-Bank's public station map, no reuse terms found",
  async collect(ctx) {
    const d = await ctx.json<{ updated_at: string; data: Station[] }>(ctx.raw(this.repo, "main", "stations.json"));
    if (!Array.isArray(d?.data)) throw new Error("stations.json: no data array");
    const updated = Date.parse(d.updated_at);
    if (!(Date.now() - updated < 7 * 86_400_000)) throw new Error("stations.json is out of date");

    const cells = new Map<string, Cell>();
    for (const s of d.data) {
      const lat = s.address?.location?.latitude;
      const lon = s.address?.location?.longitude;
      if (typeof lat !== "number" || typeof lon !== "number") continue;
      const key = `${Math.floor(lon)}|${Math.floor(lat)}`;
      const cell = cells.get(key) ?? {
        lon: Math.floor(lon) + 0.5,
        lat: Math.floor(lat) + 0.5,
        withData: 0,
        petrol: 0,
        diesel: 0,
        closed: 0,
        regions: new Map<string, number>(),
      };
      cells.set(key, cell);
      const fuels = s.fuels ?? [];
      if (fuels.length && fuels.every((f) => f.status === "closed")) cell.closed++;
      const petrol = fuels.filter((f) => PETROL.has(f.category) && KNOWN.has(f.status));
      if (!petrol.length) continue;
      cell.withData++;
      if (petrol.some((f) => f.status === "available")) cell.petrol++;
      if (fuels.some((f) => f.category === "DIESEL" && f.status === "available")) cell.diesel++;
      const name = region(s.address?.fullname ?? "");
      if (name) cell.regions.set(name, (cell.regions.get(name) ?? 0) + 1);
    }

    return compact(
      [...cells.values()].map((c) => {
        // A share of one or two stations says little.
        if (c.withData < 3) return undefined;
        const share = Math.round((100 * c.petrol) / c.withData);
        const name = [...c.regions].sort((a, b) => b[1] - a[1])[0]?.[0];
        return point(c.lon, c.lat, {
          title: name ?? `${c.lat}° N, ${c.lon}° E`,
          value: share,
          label: `${share}% of ${c.withData} stations have petrol`,
          time: new Date(updated).toISOString(),
          url: `https://github.com/${this.repo}`,
          extra: {
            stations_with_data: c.withData,
            with_petrol: c.petrol,
            with_diesel: c.diesel,
            closed: c.closed,
          },
        });
      }),
    );
  },
});
