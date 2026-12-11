import { compact, defineSource, point } from "../lib/define.ts";

/**
 * Neighbourhood centroids [lon, lat] from the City of Sacramento "Neighborhoods" layer
 * (services5.arcgis.com/54falWtcpty3V47Z/arcgis/rest/services/Neighborhoods, returnCentroid=true), fetched 2026-12.
 */
const NEIGHBOURHOODS: Record<string, [number, number]> = {
  Airport: [-121.4946, 38.5104],
  "Alhambra Triangle": [-121.4682, 38.5615],
  "Alkali Flat": [-121.4916, 38.5857],
  "American River Parkway": [-121.4804, 38.5999],
  "Arden Fair": [-121.4257, 38.6003],
  Avondale: [-121.4163, 38.5206],
  Belvedere: [-121.4, 38.536],
  "Ben Ali": [-121.4261, 38.6157],
  "Boulevard Park": [-121.4787, 38.5794],
  Brentwood: [-121.4801, 38.5166],
  CSUS: [-121.4241, 38.5596],
  "Cal Expo": [-121.4324, 38.5886],
  "Campus Commons": [-121.416, 38.5677],
  "Cannon Industrial Park": [-121.4297, 38.619],
  "Carleton Tract": [-121.488, 38.5362],
  "Central Oak Park": [-121.463, 38.5437],
  "College Town": [-121.4139, 38.556],
  "College/Glen": [-121.3929, 38.5548],
  "Colonial Heights": [-121.4432, 38.5356],
  "Colonial Manor": [-121.4179, 38.5356],
  "Colonial Village": [-121.4165, 38.5284],
  Creekside: [-121.5305, 38.6639],
  "Curtis Park": [-121.4812, 38.551],
  "Del Paso Heights": [-121.4382, 38.6379],
  "Del Paso Park": [-121.3959, 38.6361],
  "Depot Park": [-121.3978, 38.5183],
  "Dos Rios Triangle": [-121.4825, 38.594],
  Downtown: [-121.4966, 38.5771],
  "East Del Paso Heights": [-121.4183, 38.6386],
  "East Sacramento": [-121.4481, 38.5686],
  "Elder Creek": [-121.4067, 38.5163],
  Elmhurst: [-121.4497, 38.5558],
  "Erikson Industrial Park": [-121.4405, 38.6045],
  Fairgrounds: [-121.447, 38.5488],
  "Florin Fruitridge Industrial Park": [-121.3797, 38.518],
  "Freeport Manor": [-121.5034, 38.5147],
  "Fruitridge Manor": [-121.4338, 38.522],
  Gardenland: [-121.4725, 38.6178],
  "Gateway Center": [-121.5132, 38.6098],
  "Gateway West": [-121.5298, 38.6327],
  "Glen Elder": [-121.4125, 38.5077],
  "Glenwood Meadows": [-121.4624, 38.6486],
  "Golf Course Terrace": [-121.4901, 38.5018],
  "Granite Regional Park": [-121.401, 38.5434],
  Greenbriar: [-121.5488, 38.678],
  Greenhaven: [-121.5297, 38.5077],
  Hagginwood: [-121.4311, 38.6286],
  "Hansen Park Golf Course Site": [-121.4712, 38.664],
  "Heritage Park": [-121.5167, 38.682],
  "Hollywood Park": [-121.4897, 38.5291],
  "Johnson Business Park": [-121.4585, 38.598],
  "Johnson Heights": [-121.4635, 38.6325],
  "Land Park": [-121.4986, 38.5506],
  "Lawrence Park": [-121.449, 38.5286],
  "Little Pocket": [-121.5236, 38.529],
  "Mangan Park": [-121.4902, 38.5232],
  "Mansion Flats": [-121.4861, 38.5832],
  "Marshall School": [-121.4697, 38.577],
  Meadowview: [-121.4847, 38.4766],
  "Med Center": [-121.4583, 38.555],
  "Metro Center": [-121.5185, 38.6187],
  "Midtown / Winn Park / Capital Avenue": [-121.4781, 38.5713],
  "Morrison Creek": [-121.3906, 38.5068],
  "Natomas Corporate Center": [-121.5044, 38.6105],
  "Natomas Creek": [-121.5356, 38.6778],
  "Natomas Crossing": [-121.5137, 38.6363],
  "Natomas Park": [-121.509, 38.6684],
  "New Brighton": [-121.3817, 38.5334],
  "New Era Park": [-121.4729, 38.5829],
  "Newton Booth": [-121.4797, 38.5635],
  Noralto: [-121.4594, 38.614],
  "North City Farms": [-121.4767, 38.5325],
  "North Oak Park": [-121.4656, 38.552],
  Northgate: [-121.4796, 38.6206],
  Northpointe: [-121.461, 38.6579],
  "Norwood I-80": [-121.4531, 38.64],
  "Norwood Tech": [-121.4608, 38.6396],
  "Oak Knoll": [-121.4654, 38.6376],
  "Old North Sacramento": [-121.4518, 38.6094],
  "Old Sacramento": [-121.509, 38.5764],
  "Parker Homes": [-121.4264, 38.6436],
  Parkway: [-121.4525, 38.4836],
  "Pell/Main Industrial Park": [-121.47, 38.6501],
  Pocket: [-121.5354, 38.4904],
  "Point West": [-121.4379, 38.5971],
  "Power Ridge": [-121.3999, 38.5288],
  "RP - Sports Complex": [-121.5186, 38.6547],
  "Raley Industrial Park": [-121.4278, 38.6584],
  "Ramona Village": [-121.4155, 38.5456],
  "Regency Park": [-121.5014, 38.6795],
  "Richardson Village": [-121.4521, 38.6218],
  "Richmond Grove": [-121.4915, 38.5666],
  "River Gardens": [-121.4834, 38.6099],
  "River Park": [-121.4313, 38.5768],
  Robla: [-121.4491, 38.6563],
  SCC: [-121.4885, 38.541],
  "Sierra Oaks": [-121.4052, 38.5682],
  "South City Farms": [-121.4747, 38.5213],
  "South Hagginwood": [-121.4408, 38.6199],
  "South Land Park": [-121.5105, 38.5199],
  "South Natomas": [-121.4946, 38.6252],
  "South Oak Park": [-121.4669, 38.534],
  "Southeast Village": [-121.4215, 38.5101],
  "Southern Pacific / Richards": [-121.4938, 38.5947],
  "Southside Park": [-121.5026, 38.5696],
  "Strawberry Manor": [-121.4634, 38.6261],
  "Sundance Lake": [-121.5427, 38.6493],
  "Swanston Estates": [-121.4248, 38.607],
  "Tahoe Park": [-121.4355, 38.5451],
  "Tahoe Park East": [-121.4243, 38.5443],
  "Tahoe Park South": [-121.433, 38.5358],
  "Tallac Village": [-121.4332, 38.5285],
  "Upper Land Park": [-121.5104, 38.5585],
  "Valley Hi / North Laguna": [-121.4317, 38.4571],
  "Valleyview Acres": [-121.4812, 38.6677],
  "Village 12": [-121.4978, 38.6733],
  "Village 14": [-121.4809, 38.6596],
  "Village 5": [-121.5025, 38.6527],
  "Village 7": [-121.5287, 38.6776],
  "Village Green": [-121.4218, 38.6441],
  "West Del Paso Heights": [-121.4521, 38.6321],
  "West Tahoe Park": [-121.448, 38.5434],
  Westlake: [-121.5436, 38.6621],
  Willowcreek: [-121.5316, 38.6101],
  "Wills Acres": [-121.4617, 38.6199],
  Woodbine: [-121.4778, 38.5026],
  Woodlake: [-121.4572, 38.603],
  "Youngs Heights": [-121.4316, 38.6452],
  "Z'berg Park": [-121.5094, 38.4877],
};

/** Spellings used in the notifications that differ from the city layer. */
const ALIASES: Record<string, string> = {
  "alkali flats": "Alkali Flat",
  greenbrier: "Greenbriar",
  "midtown winn capital park": "Midtown / Winn Park / Capital Avenue",
  "college glen": "College/Glen",
  "rp sports complex": "RP - Sports Complex",
};

const DAYS = 30;

const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export default defineSource({
  id: "sacramento-police-helicopter",
  name: "Sacramento police helicopter flights",
  repo: "jeremiak/sacramento-helicopter-notifications",
  category: "society",
  theme: "security",
  description: "How often the Sacramento Police helicopter was called out over a neighbourhood in the past 30 days.",
  unit: "deployments in 30 days",
  color: "#7aa2ff",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "main", "notifications.json"));
    if (!Array.isArray(list)) throw new Error("notifications.json: not an array");
    const byKey = new Map(Object.entries(NEIGHBOURHOODS).map(([n, c]) => [key(n), { name: n, c }]));
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
    const agg = new Map<string, { n: number; last: string; lastComment: string }>();
    for (const x of list) {
      if (typeof x.date !== "string" || x.date < since || !x.neighborhood) continue;
      const k = key(x.neighborhood);
      const nb = byKey.get(k) ?? (ALIASES[k] ? byKey.get(key(ALIASES[k])) : undefined);
      if (!nb) continue;
      const a = agg.get(nb.name) ?? { n: 0, last: "", lastComment: "" };
      a.n++;
      if (x.date >= a.last) {
        a.last = x.date;
        a.lastComment = String(x.comments ?? "");
      }
      agg.set(nb.name, a);
    }
    return compact(
      [...agg].map(([name, a]) => {
        const c = NEIGHBOURHOODS[name];
        const day = `${a.last.slice(0, 4)}-${a.last.slice(4, 6)}-${a.last.slice(6, 8)}`;
        return point(c[0], c[1], {
          title: name,
          value: a.n,
          label: `${a.n} flight${a.n === 1 ? "" : "s"}`,
          time: new Date(day).toISOString(),
          extra: { last_flight: day, last_reason: a.lastComment.slice(0, 200) || null },
        });
      }),
    );
  },
});
