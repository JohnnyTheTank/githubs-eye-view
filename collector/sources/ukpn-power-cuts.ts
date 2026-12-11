import { compact, defineSource, pick, point } from "../lib/define.ts";

/** UK wall-clock time ("2026-12-08T08:17:25.76") to an ISO time with the right offset. */
function london(local: string): string {
  const iso = local.replace(/\.\d+$/, "");
  const zone = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/London", timeZoneName: "longOffset" })
    .formatToParts(new Date(`${iso}Z`))
    .find((p) => p.type === "timeZoneName")?.value;
  const offset = zone?.replace("GMT", "");
  return `${iso}${offset || "Z"}`;
}

type Incident = {
  IncidentReference: string;
  PowerCutType: string;
  IncidentCategoryCustomerFriendlyDescription: string | null;
  NoCustomerAffected: number | null;
  NoPlannedCustomers: number | null;
  NoCallsReported: number | null;
  CreationDateTime: string | null;
  EstimatedRestorationDate: string | null;
  PostcodesRemaining: string[] | null;
  PostcodeGeometryData: { Center?: { lat: number; lng: number } }[] | null;
};

export default defineSource({
  id: "ukpn-power-cuts",
  name: "Power cuts (UK Power Networks)",
  repo: "robintw/ukpn_powercuts",
  category: "infrastructure",
  theme: "energy",
  description:
    "A current or planned power cut in London, the South East or the East of England, placed at the postcode sector it affects.",
  unit: "customers affected",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<Incident[]>(ctx.raw(this.repo, "main", "outages.json"));
    if (!Array.isArray(list)) throw new Error("outages.json: not an array");
    return compact(
      list.map((i) => {
        if (i.PowerCutType === "Restored") return undefined;
        const c = i.PostcodeGeometryData?.[0]?.Center;
        if (!c) return undefined;
        const planned = i.PowerCutType === "Planned";
        const customers = (planned ? i.NoPlannedCustomers : i.NoCustomerAffected) || undefined;
        const postcodes = i.PostcodesRemaining ?? [];
        return point(c.lng, c.lat, {
          title: `${planned ? "Planned power cut" : "Power cut"}${postcodes[0] ? ` near ${postcodes[0]}` : ""}`,
          value: customers,
          label: customers ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: i.CreationDateTime ? london(i.CreationDateTime) : undefined,
          key: i.IncidentReference,
          extra: {
            type: i.PowerCutType,
            ...pick({ cause: i.IncidentCategoryCustomerFriendlyDescription }, ["cause"]),
            postcode_sectors: postcodes.length,
            calls: i.NoCallsReported,
            estimated_restoration: i.EstimatedRestorationDate,
          },
        });
      }),
    );
  },
});
