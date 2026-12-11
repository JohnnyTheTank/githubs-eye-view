import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "switzerland-fast-chargers",
  name: "Fast electric car chargers (Switzerland)",
  repo: "ebp-group/225469-BFE-Ladeinfrastruktur-Data",
  category: "infrastructure",
  theme: "energy",
  description:
    "A public charging site with at least 50 kW, sized by its strongest plug, with the number free right now.",
  unit: "kW",
  color: "#34e8a0",
  license: "opendata.swiss BY ASK: free with attribution, commercial use needs permission (repository: MIT)",
  async collect(ctx) {
    const base = (file: string) => ctx.raw(this.repo, "main", `data/ocpi/${file}`);
    const [locations, statuses] = await Promise.all([ctx.json(base("locations.json")), ctx.json(base("status.json"))]);
    if (!Array.isArray(locations) || !Array.isArray(statuses)) throw new Error("unexpected OCPI files");
    const status = new Map(statuses.map((s: any) => [`${s.party_id} ${s.evse_id}`, s.status]));
    return compact(
      locations.map((l: any) => {
        if (l.country_code !== "CH" || l.publish === false) return undefined;
        const evses: any[] = l.evses ?? [];
        const power = (e: any) =>
          Math.max(0, ...(e.connectors ?? []).map((c: any) => Number(c.max_electric_power) || 0));
        const fast = evses.filter((e) => power(e) >= 50_000);
        if (!fast.length) return undefined;
        const kw = Math.round(Math.max(...fast.map(power)) / 1000);
        // Some operators report power in the wrong unit.
        if (kw > 1000) return undefined;
        const free = fast.filter((e) => status.get(`${l.party_id} ${e.evse_id}`) === "AVAILABLE").length;
        return point(l.coordinates?.longitude, l.coordinates?.latitude, {
          title: l.name || "Charging site",
          value: kw,
          label: `${kw} kW, ${free} of ${fast.length} fast points free`,
          url: "https://map.geo.admin.ch/?layers=ch.bfe.ladestellen-elektromobilitaet",
        });
      }),
    );
  },
});
