import { compact, defineSource, type GeoFeature, num, point } from "../lib/define.ts";
import { RESERVOIR_REPO, table } from "./_global-reservoirs.ts";

/**
 * Single reservoirs of countries that have too few for a layer of their own. Positions come from OpenStreetMap
 * ("w" way, "r" relation) or Wikidata ("Q" item), shown after each place; Haute-Sûre comes from the repository's
 * own metadata file. The dam wall is used where one is mapped, otherwise the centre of the reservoir.
 */
const AT = {
  // Bolivia, CNDC hydrological table: only reservoirs with a stated capacity.
  CORANI: [-65.8995, -17.2701], // r4050476, Laguna Corani
  MISICUNI: [-66.3249, -17.1247], // w1569484473, Embalse Misicuni
  "SAN JACINTO": [-64.7438, -21.5949], // w29050325, Embalse San Jacinto
  MIGUILLA: [-67.331, -16.9343], // w297984787, Laguna Miguillas
  ZONGO: [-68.1243, -16.2835], // r5508363, Laguna Zongo
  // Costa Rica, ICE/CENCE.
  Arenal: [-84.8586, 10.4921], // r75917, Lago Arenal
  Cachí: [-83.82, 9.8279], // w26348173, Embalse de Cachí
  Pirrís: [-84.0879, 9.6466], // w314636726, Embalse Pirrís
  Reventazón: [-83.5914, 10.0458], // r12102545, Embalse Reventazón
  // Jamaica, NWC.
  "Mona Reservoir": [-76.7551, 18.0057], // w22887799
  "Hermitage Dam": [-76.7689, 18.084], // w30098461, Hermitage Reservoir
  // Lesotho, LHDA.
  Katse: [28.5067, -29.338], // r7666121, Katse Dam
  Mohale: [28.097, -29.4585], // r7666623, Mohale Dam
  // Kariba (Zambia and Zimbabwe), ZRA.
  Kariba: [28.7624, -16.5215], // r18274317, Kariba Dam
  // Cahora Bassa (Mozambique), HCB.
  "Cahora Bassa": [32.7051, -15.5855], // w842089986, Cahora Bassa Dam
  // Haute-Sûre (Luxembourg), AGE: from the repository's metadata file luxembourg_age_reservoirs.csv.
  "Haute-Sûre": [5.9227900927, 49.9117673453],
  // Konya (Türkiye), KOSKİ.
  altinapa: [32.3054, 37.8818], // w177430973, Altınapa Barajı
  bagbasi: [32.4189, 37.1108], // r9301495, Bağbaşı Baraj Gölü
  bozkir: [32.315, 37.0766], // r15668617, Bozkır Baraj Gölü
} as const satisfies Record<string, readonly [number, number]>;

const BOLIVIA_NAMES: Record<string, string> = {
  CORANI: "Corani",
  MISICUNI: "Misicuni",
  "SAN JACINTO": "San Jacinto",
  MIGUILLA: "Miguillas",
  ZONGO: "Zongo",
};
const KONYA_NAMES: Record<string, string> = {
  altinapa: "Altınapa",
  bagbasi: "Bağbaşı",
  bozkir: "Bozkır",
};
const DAY = 86_400_000;

function fresh(date: string | undefined, days: number): date is string {
  return !!date && Date.now() - Date.parse(date) <= days * DAY;
}

/** The row with the newest `date` among those of one key, from rows that are already in file order. */
function newest<T extends Record<string, string | undefined>>(rows: T[], key: string, date: string): Map<string, T> {
  const out = new Map<string, T>();
  for (const r of rows) {
    const k = r[key];
    if (!k || !r[date]) continue;
    const old = out.get(k);
    if (!old || old[date]! <= r[date]!) out.set(k, r);
  }
  return out;
}

function dot(
  at: readonly [number, number],
  title: string,
  pct: number | undefined,
  level: number | undefined,
  date: string,
  extra: Record<string, string | number | null>,
): GeoFeature | undefined {
  if (pct !== undefined && (pct < 0 || pct > 200)) return undefined;
  return point(at[0], at[1], {
    title,
    value: pct,
    label: pct !== undefined ? `${Math.round(pct)}% full` : level !== undefined ? `${level} m` : undefined,
    time: date,
    extra,
  });
}

export default defineSource({
  id: "more-reservoirs",
  name: "Reservoirs in eight more countries",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description:
    "A reservoir in Bolivia, Costa Rica, Jamaica, Lesotho, Luxembourg, Mozambique, Zambia/Zimbabwe or Konya (Türkiye) with its latest fill level or water level.",
  unit: "% of capacity",
  color: "#a78bfa",
  license:
    "unspecified: publisher terms differ. NWC Jamaica allows non-commercial reproduction naming NWC as source; AGE Luxembourg is CC0 1.0; CNDC Bolivia, ICE/CENCE Costa Rica, LHDA Lesotho, Zambezi River Authority, HCB Mozambique and KOSKİ Konya carry a copyright notice only and no reuse terms",
  async collect(ctx) {
    const out: (GeoFeature | undefined)[] = [];
    const get = (path: string) => table(ctx, path);
    const [bolivia, costaRica, jamaica, lesotho, kariba, hcb, luxembourg, konya] = await Promise.all([
      get("data/bolivia/cndc_datos_hidrologicos/timeseries/bolivia_cndc_datos_hidrologicos.csv"),
      get("data/costarica/cence_embalses/timeseries/costarica_cence_embalses_daily.csv"),
      get("data/jamaica/nwc_reservoirs/timeseries/jamaica_nwc_reservoirs.csv"),
      get("data/lesotho/lhda/timeseries/lesotho_lhda_timeseries.csv"),
      get("data/zambia/zra_kariba/timeseries/zambia_zra_kariba_daily.csv"),
      get("data/mozambique/hcb/timeseries/mozambique_hcb_daily.csv"),
      get("data/luxembourg/age/timeseries/daily/LUX_AGE_40.csv"),
      get("data/turkey/koski/timeseries/turkey_koski.csv"),
    ]);

    // Bolivia: percent of the stated capacity, from the newest version of the newest day with a closing volume.
    const bo = bolivia.filter(
      (r) => r.reservoir! in BOLIVIA_NAMES && num(r.capacidad_hm3) && num(r.vol_final_hm3) !== undefined,
    );
    bo.sort((a, b) => a.record_date!.localeCompare(b.record_date!) || Number(a.version) - Number(b.version));
    for (const r of newest(bo, "reservoir", "record_date").values()) {
      if (!fresh(r.record_date, 14)) continue;
      const capacity = num(r.capacidad_hm3)!;
      const volume = num(r.vol_final_hm3)!;
      out.push(
        dot(
          AT[r.reservoir as keyof typeof AT],
          `${BOLIVIA_NAMES[r.reservoir!]} reservoir (Bolivia)`,
          (volume / capacity) * 100,
          undefined,
          r.record_date,
          {
            country: "Bolivia",
            system: r.system || null,
            capacity_million_m3: Math.round(capacity * 100) / 100,
            stored_million_m3: Math.round(volume * 100) / 100,
            inflow_m3_per_s: num(r.caudal_m3s) ?? null,
          },
        ),
      );
    }

    // Costa Rica: levels only.
    const cr = costaRica.filter((r) => num(r.level_real_masl) !== undefined);
    for (const r of newest(cr, "reservoir", "observation_date").values()) {
      const at = AT[r.reservoir as keyof typeof AT];
      if (!at || !fresh(r.observation_date, 14)) continue;
      const level = num(r.level_real_masl)!;
      out.push(
        dot(at, `${r.reservoir} reservoir (Costa Rica)`, undefined, level, r.observation_date!, {
          country: "Costa Rica",
          level_m_above_sea: level,
          planned_level_m: num(r.level_programado_masl) ?? null,
        }),
      );
    }

    // Jamaica.
    for (const r of newest(jamaica, "reservoir", "observation_date").values()) {
      const at = AT[r.reservoir as keyof typeof AT];
      if (!at || !fresh(r.observation_date, 21)) continue;
      out.push(
        dot(at, `${r.reservoir} (Jamaica)`, num(r.storage_pct), undefined, r.observation_date!, {
          country: "Jamaica",
          stored_million_imperial_gallons: num(r.storage_mg) ?? null,
          capacity_million_imperial_gallons: num(r.capacity_mg) ?? null,
          status: r.status_label || null,
          trend: r.trend || null,
        }),
      );
    }

    // Lesotho: the highlands water project's two dams (a reading can exceed 100% when the dam spills).
    for (const r of newest(lesotho, "reservoir_name", "measurement_date").values()) {
      const at = AT[r.reservoir_name as keyof typeof AT];
      if (!at || !fresh(r.measurement_date, 21)) continue;
      out.push(
        dot(at, `${r.reservoir_name} reservoir (Lesotho)`, num(r.storage_pct), undefined, r.measurement_date!, {
          country: "Lesotho",
        }),
      );
    }

    // Lake Kariba.
    const ka = newest(kariba, "reservoir_id", "measurement_date").get("ZM_ZRA_KARIBA");
    if (ka && fresh(ka.measurement_date, 14)) {
      out.push(
        dot(
          AT.Kariba,
          "Lake Kariba (Zambia and Zimbabwe)",
          num(ka.usable_storage_pct),
          num(ka.water_level_masl),
          ka.measurement_date!,
          {
            country: "Zambia and Zimbabwe",
            level_m_above_sea: num(ka.water_level_masl) ?? null,
            note: "percent of usable storage",
          },
        ),
      );
    }

    // Cahora Bassa: level and flows, no fill percentage.
    const hc = hcb
      .filter((r) => num(r.water_level_m) !== undefined)
      .sort((a, b) => a.reference_date!.localeCompare(b.reference_date!));
    const last = hc.at(-1);
    if (last && fresh(last.reference_date, 21)) {
      const level = num(last.water_level_m)!;
      out.push(
        dot(AT["Cahora Bassa"], "Cahora Bassa reservoir (Mozambique)", undefined, level, last.reference_date!, {
          country: "Mozambique",
          level_m_above_sea: level,
          inflow_m3_per_s: num(last.inflow_m3s) ?? null,
          outflow_m3_per_s: num(last.outflow_m3s) ?? null,
        }),
      );
    }

    // Haute-Sûre lake, Luxembourg: level only.
    const lux = luxembourg
      .filter((r) => num(r["water_level_masl (m NN)"]) !== undefined)
      .sort((a, b) => a.date!.localeCompare(b.date!))
      .at(-1);
    if (lux && fresh(lux.date, 14)) {
      const level = Math.round(num(lux["water_level_masl (m NN)"])! * 100) / 100;
      out.push(
        dot(AT["Haute-Sûre"], "Lac de la Haute-Sûre (Luxembourg)", undefined, level, lux.date!, {
          country: "Luxembourg",
          level_m_above_sea: level,
        }),
      );
    }

    // Konya, Türkiye: fill ratio from the dam pages of the water administration.
    for (const r of newest(konya, "dam", "measurement_date").values()) {
      const at = AT[r.dam as keyof typeof AT];
      if (!at || !KONYA_NAMES[r.dam!] || !fresh(r.measurement_date, 21)) continue;
      const volume = num(r.hacim);
      out.push(
        dot(at, `${KONYA_NAMES[r.dam!]} dam (Konya, Türkiye)`, num(r.doluluk_orani), num(r.kot), r.measurement_date!, {
          country: "Türkiye",
          stored_million_m3: volume === undefined ? null : Math.round(volume / 10_000) / 100,
          level_m_above_sea: num(r.kot) ?? null,
        }),
      );
    }

    const features = compact(out);
    if (!features.length) throw new Error("no reservoir had a fresh reading");
    return features;
  },
});
