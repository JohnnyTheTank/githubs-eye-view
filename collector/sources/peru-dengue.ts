import { compact, defineSource, point } from "../lib/define.ts";

/** Department → its capital, used as the dot's position. */
const CAPITALS: Record<string, string> = {
  AMAZONAS: "Chachapoyas",
  ANCASH: "Huaraz",
  APURIMAC: "Abancay",
  AREQUIPA: "Arequipa",
  AYACUCHO: "Ayacucho",
  CAJAMARCA: "Cajamarca",
  CALLAO: "Callao",
  CUSCO: "Cusco",
  HUANCAVELICA: "Huancavelica",
  HUANUCO: "Huánuco",
  ICA: "Ica",
  JUNIN: "Huancayo",
  "LA LIBERTAD": "Trujillo",
  LAMBAYEQUE: "Chiclayo",
  LIMA: "Lima",
  LORETO: "Iquitos",
  "MADRE DE DIOS": "Puerto Maldonado",
  MOQUEGUA: "Moquegua",
  PASCO: "Cerro de Pasco",
  PIURA: "Piura",
  PUNO: "Puno",
  "SAN MARTIN": "Tarapoto",
  TACNA: "Tacna",
  TUMBES: "Tumbes",
  UCAYALI: "Pucallpa",
};

export default defineSource({
  id: "peru-dengue",
  name: "Dengue in Peru",
  repo: "unimauro/dengue-peru",
  category: "society",
  theme: "health",
  description: "Dengue cases reported so far this year in each department of Peru.",
  unit: "cases this year",
  color: "#ff70a6",
  license: "unspecified",
  async collect(ctx) {
    const [departments, national] = await Promise.all(
      ["site/data/departamentos.json", "site/data/nacional.json"].map((f) => ctx.json(ctx.raw(this.repo, "main", f))),
    );
    if (!Array.isArray(departments)) throw new Error("departamentos.json: not an array");
    return compact(
      departments.map((d: any) => {
        const city = ctx.gaz.city(CAPITALS[d.d], "PE");
        if (!city) return undefined;
        return point(city.lon, city.lat, {
          title: d.d,
          value: d.casos,
          label: `${d.casos.toLocaleString("en-US")} cases`,
          time: national?.corte?.fin_se,
          extra: {
            year: national?.corte?.anio ?? null,
            per_100k: d.tasa ?? null,
            deaths: d.fall ?? null,
            severe: d.grave ?? null,
            cases_latest_week: d.se_ult ?? null,
          },
        });
      }),
    );
  },
});
