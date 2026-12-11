import { compact, defineSource, num, pick, point } from "../lib/define.ts";

/** Rounds to ~100 m so a dot does not pin-point a home (many requests are about a private address). */
const coarse = (v: unknown) => {
  const n = num(v);
  return n === undefined ? undefined : Math.round(n * 1000) / 1000;
};

export default defineSource({
  id: "new-orleans-311",
  name: "New Orleans 311 requests",
  repo: "patricktrainer/open-potholes",
  category: "society",
  theme: "culture",
  description: "A recent 311 service request in New Orleans: trash pick-ups, streetlights, potholes, abandoned cars.",
  color: "#a06cd5",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "main", "311calls.json"));
    if (!Array.isArray(list)) throw new Error("311calls.json: not an array");
    return compact(
      // The street address is left out on purpose: many requests are about someone's home.
      list.map((x: any) =>
        point(coarse(x.longitude), coarse(x.latitude), {
          title: x.request_type ?? "311 request",
          label: x.request_reason ?? undefined,
          // Local New Orleans time without offset; CST is close enough for a popup.
          time: x.date_created ? `${x.date_created.replace(/\.\d+$/, "")}-06:00` : undefined,
          extra: {
            ...pick(x, ["request_status", "status", "responsible_agency"]),
            council_district: x.address_councildis ?? null,
            id: x.service_request ?? null,
          },
        }),
      ),
    );
  },
});
