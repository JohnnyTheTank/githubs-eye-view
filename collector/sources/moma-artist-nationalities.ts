import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

/** Nationality adjective as MoMA writes it → ISO2 country code. Names without a present-day country are skipped. */
const DEMONYMS: Record<string, string> = Object.fromEntries(
  (
    "American:US,German:DE,French:FR,British:GB,English:GB,Scottish:GB,Welsh:GB,Italian:IT,Japanese:JP,Swiss:CH," +
    "Dutch:NL,Russian:RU,Austrian:AT,Canadian:CA,Canadian Inuit:CA,Brazilian:BR,Mexican:MX,Spanish:ES,Catalan:ES," +
    "Argentine:AR,Polish:PL,Swedish:SE,Danish:DK,Chinese:CN,Belgian:BE,Czech:CZ,Israeli:IL,Chilean:CL," +
    "South African:ZA,Venezuelan:VE,Colombian:CO,Cuban:CU,Finnish:FI,Australian:AU,Indian:IN,Hungarian:HU," +
    "Norwegian:NO,Peruvian:PE,Croatian:HR,Korean:KR,South Korean:KR,Turkish:TR,Irish:IE,Uruguayan:UY," +
    "Romanian:RO,Serbian:RS,Nigerian:NG,Haitian:HT,Slovenian:SI,Iranian:IR,Ukrainian:UA,New Zealander:NZ," +
    "Greek:GR,Puerto Rican:PR,Icelandic:IS,Portuguese:PT,Senegalese:SN,Egyptian:EG,Lebanese:LB,Slovak:SK," +
    "Guatemalan:GT,Moroccan:MA,Palestinian:PS,Zimbabwean:ZW,Thai:TH,Georgian:GE,Ghanaian:GH,Vietnamese:VN," +
    "Congolese:CD,Ecuadorian:EC,Nicaraguan:NI,Bosnian:BA,Bulgarian:BG,Taiwanese:TW,Pakistani:PK,Kenyan:KE," +
    "Ivorian:CI,Bangladeshi:BD,Bolivian:BO,Panamanian:PA,Algerian:DZ,Filipino:PH,Macedonian:MK," +
    "Luxembourger:LU,Sudanese:SD,Latvian:LV,Lithuanian:LT,Malian:ML,Albanian:AL,Malaysian:MY,Singaporean:SG," +
    "Estonian:EE,Costa Rican:CR,Paraguayan:PY,Tanzanian:TZ,Tunisian:TN,Ethiopian:ET,Azerbaijani:AZ," +
    "Bahamian:BS,Emirati:AE,Namibian:NA,Kyrgyz:KG,Cameroonian:CM,Syrian:SY,Mozambican:MZ,Dominican:DO," +
    "Sri Lankan:LK,Salvadoran:SV,Iraqi:IQ,Trinidad and Tobagonian:TT,Kuwaiti:KW,Uzbekistani:UZ,Jamaican:JM," +
    "Cypriot:CY,Cambodian:KH,Afghan:AF,Ugandan:UG,Jordanian:JO,Angolan:AO,Central African:CF"
  )
    .split(",")
    .map((pair) => pair.split(":")),
);

export default defineSource({
  id: "moma-artist-nationalities",
  name: "Where MoMA's artists come from",
  repo: "MuseumofModernArt/collection",
  category: "society",
  theme: "culture",
  description: "Artists represented in the collection of New York's Museum of Modern Art, counted by nationality.",
  unit: "artists",
  color: "#e0aaff",
  license: "CC0-1.0",
  async collect(ctx) {
    // Artists.csv is stored with Git LFS, so it comes from the media host.
    const rows = parseCsv(
      await ctx.text(`https://media.githubusercontent.com/media/${this.repo}/main/Artists.csv`),
      ",",
    );
    if (!rows[0] || !("Nationality" in rows[0])) throw new Error("Artists.csv: no Nationality column");
    const counts = new Map<string, number>();
    for (const r of rows) {
      const iso = DEMONYMS[r.Nationality?.trim()];
      if (iso) counts.set(iso, (counts.get(iso) ?? 0) + 1);
    }
    return compact(
      [...counts.entries()].map(([iso, n]) => {
        const c = ctx.gaz.country(iso);
        if (!c) return undefined;
        return point(c.lon, c.lat, {
          title: c.name,
          value: n,
          label: `${n.toLocaleString("en-US")} artist${n === 1 ? "" : "s"}`,
          url: "https://www.moma.org/collection/",
        });
      }),
    );
  },
});
