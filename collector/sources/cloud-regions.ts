import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature } from "../lib/define.ts";

type LonLat = [number, number];

/**
 * Region code → [lon, lat] of the metro area the providers name for it (their public region lists),
 * using well-known city coordinates. Regions whose location is not published are left out.
 */
const AWS: Record<string, LonLat> = {
  "af-south-1": [18.42, -33.92], // Cape Town
  "ap-east-1": [114.17, 22.32], // Hong Kong
  "ap-east-2": [121.56, 25.03], // Taipei
  "ap-northeast-1": [139.69, 35.68], // Tokyo
  "ap-northeast-2": [126.98, 37.57], // Seoul
  "ap-northeast-3": [135.5, 34.69], // Osaka
  "ap-south-1": [72.88, 19.08], // Mumbai
  "ap-south-2": [78.49, 17.39], // Hyderabad
  "ap-southeast-1": [103.82, 1.35], // Singapore
  "ap-southeast-2": [151.21, -33.87], // Sydney
  "ap-southeast-3": [106.85, -6.21], // Jakarta
  "ap-southeast-4": [144.96, -37.81], // Melbourne
  "ap-southeast-5": [101.69, 3.14], // Malaysia (Kuala Lumpur)
  "ap-southeast-6": [174.76, -36.85], // New Zealand (Auckland)
  "ap-southeast-7": [100.5, 13.76], // Thailand (Bangkok)
  "ca-central-1": [-73.57, 45.5], // Montréal
  "ca-west-1": [-114.07, 51.05], // Calgary
  "cn-north-1": [116.41, 39.9], // Beijing
  "cn-northwest-1": [105.19, 37.51], // Ningxia (Zhongwei)
  "eu-central-1": [8.68, 50.11], // Frankfurt
  "eu-central-2": [8.54, 47.37], // Zurich
  "eu-north-1": [18.07, 59.33], // Stockholm
  "eu-south-1": [9.19, 45.46], // Milan
  "eu-south-2": [-0.88, 41.65], // Spain (Aragón)
  "eu-west-1": [-6.26, 53.35], // Ireland (Dublin)
  "eu-west-2": [-0.13, 51.51], // London
  "eu-west-3": [2.35, 48.86], // Paris
  "eusc-de-east-1": [13.06, 52.39], // European Sovereign Cloud, Brandenburg
  "il-central-1": [34.78, 32.09], // Tel Aviv
  "me-central-1": [55.27, 25.2], // UAE
  "me-south-1": [50.59, 26.23], // Bahrain
  "mx-central-1": [-100.39, 20.59], // Mexico (Querétaro)
  "sa-east-1": [-46.63, -23.55], // São Paulo
  "us-east-1": [-77.49, 39.04], // N. Virginia (Ashburn)
  "us-east-2": [-83.0, 39.96], // Ohio (Columbus)
  "us-gov-east-1": [-82.9, 40.06], // GovCloud US-East (Ohio)
  "us-gov-west-1": [-119.7, 45.84], // GovCloud US-West (Oregon)
  "us-west-1": [-122.42, 37.77], // N. California
  "us-west-2": [-119.7, 45.84], // Oregon (Boardman)
};

const AZURE: Record<string, LonLat> = {
  australiacentral: [149.13, -35.28], // Canberra
  australiacentral2: [149.19, -35.31], // Canberra
  australiaeast: [151.21, -33.87], // Sydney
  australiasoutheast: [144.96, -37.81], // Melbourne
  austriaeast: [16.37, 48.21], // Vienna
  belgiumcentral: [4.35, 50.85], // Brussels
  brazilsouth: [-46.63, -23.55], // São Paulo
  brazilse: [-43.17, -22.91], // Rio de Janeiro
  canadacentral: [-79.38, 43.65], // Toronto
  canadaeast: [-71.21, 46.81], // Québec City
  centralfrance: [2.35, 48.86], // Paris
  centralindia: [73.86, 18.52], // Pune
  centralus: [-93.62, 41.59], // Iowa
  chilec: [-70.67, -33.45], // Santiago
  chinaeast: [121.47, 31.23], // Shanghai
  chinaeast2: [121.47, 31.23],
  chinaeast3: [121.47, 31.23],
  chinanorth: [116.41, 39.9], // Beijing
  chinanorth2: [116.41, 39.9],
  chinanorth3: [114.88, 40.77], // Hebei
  denmarkeast: [12.57, 55.68], // Copenhagen
  eastasia: [114.17, 22.32], // Hong Kong
  eastus: [-78.39, 36.67], // Virginia (Boydton)
  eastus2: [-78.39, 36.67],
  germanyn: [13.4, 52.52], // Berlin
  germanywc: [8.68, 50.11], // Frankfurt
  indiasouthcentral: [78.49, 17.39], // Hyderabad
  indonesiacentral: [106.85, -6.21], // Jakarta
  israelcentral: [34.78, 32.09], // Tel Aviv area
  italynorth: [9.19, 45.46], // Milan
  japaneast: [139.69, 35.68], // Tokyo
  japanwest: [135.5, 34.69], // Osaka
  jioindiacentral: [79.09, 21.15], // Nagpur
  jioindiawest: [70.06, 22.47], // Jamnagar
  koreacentral: [126.98, 37.57], // Seoul
  koreasouth: [129.08, 35.18], // Busan
  malaysiasouth: [103.74, 1.49], // Johor
  malaysiawest: [101.69, 3.14], // Kuala Lumpur
  mexicocentral: [-100.39, 20.59], // Querétaro
  newzealandnorth: [174.76, -36.85], // Auckland
  northcentralus: [-87.63, 41.88], // Illinois (Chicago)
  northeurope: [-6.26, 53.35], // Ireland (Dublin)
  norwaye: [10.75, 59.91], // Oslo
  norwayw: [5.73, 58.97], // Stavanger
  polandcentral: [21.01, 52.23], // Warsaw
  qatarcentral: [51.53, 25.29], // Doha
  saudiarabiaeast: [50.1, 26.43], // Dammam
  southafricanorth: [28.05, -26.2], // Johannesburg
  southafricawest: [18.42, -33.92], // Cape Town
  southcentralus: [-98.49, 29.42], // Texas (San Antonio)
  southeastasia: [103.82, 1.35], // Singapore
  southfrance: [5.37, 43.3], // Marseille
  southindia: [80.27, 13.08], // Chennai
  spaincentral: [-3.7, 40.42], // Madrid
  swedencentral: [17.14, 60.67], // Gävle
  swedensouth: [13.0, 55.6], // Malmö
  switzerlandn: [8.54, 47.37], // Zurich
  switzerlandw: [6.14, 46.2], // Geneva
  taiwannorth: [121.56, 25.03], // Taipei
  uaecentral: [54.38, 24.45], // Abu Dhabi
  uaenorth: [55.27, 25.2], // Dubai
  uksouth: [-0.13, 51.51], // London
  ukwest: [-3.18, 51.48], // Cardiff
  usgovarizona: [-112.07, 33.45], // Phoenix
  usgovtexas: [-98.49, 29.42], // San Antonio
  usgovvirginia: [-78.39, 36.67], // Virginia
  westcentralus: [-104.82, 41.14], // Wyoming (Cheyenne)
  westeurope: [4.9, 52.37], // Netherlands (Amsterdam)
  westindia: [72.88, 19.08], // Mumbai
  westus: [-122.42, 37.77], // California
  westus2: [-119.85, 47.23], // Washington (Quincy)
  westus3: [-112.07, 33.45], // Arizona (Phoenix)
};

const GCP: Record<string, LonLat> = {
  "africa-south1": [28.05, -26.2], // Johannesburg
  "asia-east1": [120.54, 24.07], // Changhua County, Taiwan
  "asia-east2": [114.17, 22.32], // Hong Kong
  "asia-northeast1": [139.69, 35.68], // Tokyo
  "asia-northeast2": [135.5, 34.69], // Osaka
  "asia-northeast3": [126.98, 37.57], // Seoul
  "asia-south1": [72.88, 19.08], // Mumbai
  "asia-south2": [77.21, 28.61], // Delhi
  "asia-southeast1": [103.82, 1.35], // Singapore
  "asia-southeast2": [106.85, -6.21], // Jakarta
  "australia-southeast1": [151.21, -33.87], // Sydney
  "australia-southeast2": [144.96, -37.81], // Melbourne
  "europe-central2": [21.01, 52.23], // Warsaw
  "europe-north1": [27.2, 60.57], // Hamina, Finland
  "europe-north2": [18.07, 59.33], // Stockholm
  "europe-southwest1": [-3.7, 40.42], // Madrid
  "europe-west1": [3.82, 50.45], // St. Ghislain, Belgium
  "europe-west10": [13.4, 52.52], // Berlin
  "europe-west12": [7.69, 45.07], // Turin
  "europe-west2": [-0.13, 51.51], // London
  "europe-west3": [8.68, 50.11], // Frankfurt
  "europe-west4": [6.83, 53.44], // Eemshaven, Netherlands
  "europe-west6": [8.54, 47.37], // Zurich
  "europe-west8": [9.19, 45.46], // Milan
  "europe-west9": [2.35, 48.86], // Paris
  "me-central1": [51.53, 25.29], // Doha
  "me-central2": [50.1, 26.43], // Dammam
  "me-west1": [34.78, 32.09], // Tel Aviv
  "northamerica-northeast1": [-73.57, 45.5], // Montréal
  "northamerica-northeast2": [-79.38, 43.65], // Toronto
  "northamerica-south1": [-100.39, 20.59], // Querétaro
  "southamerica-east1": [-46.79, -23.53], // Osasco (São Paulo)
  "southamerica-west1": [-70.67, -33.45], // Santiago
  "us-central1": [-95.86, 41.26], // Council Bluffs, Iowa
  "us-east1": [-80.01, 33.2], // Moncks Corner, South Carolina
  "us-east4": [-77.49, 39.04], // Ashburn, Virginia
  "us-east5": [-83.0, 39.96], // Columbus, Ohio
  "us-south1": [-96.8, 32.78], // Dallas
  "us-west1": [-121.18, 45.59], // The Dalles, Oregon
  "us-west2": [-118.24, 34.05], // Los Angeles
  "us-west3": [-111.89, 40.76], // Salt Lake City
  "us-west4": [-115.14, 36.17], // Las Vegas
};

/** Oracle region names carry the city: "eu-frankfurt-1". */
const ORACLE_CITY: Record<string, LonLat> = {
  casablanca: [-7.59, 33.57],
  johannesburg: [28.05, -26.2],
  batam: [104.03, 1.13],
  chuncheon: [127.73, 37.88],
  delhi: [77.21, 28.61],
  hyderabad: [78.49, 17.39],
  kulai: [103.6, 1.66],
  melbourne: [144.96, -37.81],
  mumbai: [72.88, 19.08],
  osaka: [135.5, 34.69],
  seoul: [126.98, 37.57],
  singapore: [103.82, 1.35],
  sydney: [151.21, -33.87],
  tokyo: [139.69, 35.68],
  montreal: [-73.57, 45.5],
  toronto: [-79.38, 43.65],
  amsterdam: [4.9, 52.37],
  dublin: [-6.26, 53.35],
  frankfurt: [8.68, 50.11],
  jovanovac: [20.93, 44.05],
  madrid: [-3.7, 40.42],
  marseille: [5.37, 43.3],
  milan: [9.19, 45.46],
  paris: [2.35, 48.86],
  stockholm: [18.07, 59.33],
  zurich: [8.54, 47.37],
  jerusalem: [35.21, 31.77],
  abudhabi: [54.38, 24.45],
  dubai: [55.27, 25.2],
  jeddah: [39.19, 21.49],
  riyadh: [46.68, 24.71],
  monterrey: [-100.31, 25.69],
  queretaro: [-100.39, 20.59],
  bogota: [-74.07, 4.71],
  riodejaneiro: [-43.17, -22.91],
  santiago: [-70.67, -33.45],
  saopaulo: [-46.63, -23.55],
  valparaiso: [-71.62, -33.05],
  vinhedo: [-46.98, -23.03],
  cardiff: [-3.18, 51.48],
  london: [-0.13, 51.51],
  abilene: [-99.73, 32.45],
  ashburn: [-77.49, 39.04],
  boardman: [-119.7, 45.84],
  chicago: [-87.63, 41.88],
  dallas: [-96.8, 32.78],
  desmoines: [-93.62, 41.59],
  phoenix: [-112.07, 33.45],
  quincy: [-119.85, 47.23],
  saltlake: [-111.89, 40.76],
  sanantonio: [-98.49, 29.42],
  sanjose: [-121.89, 37.34],
  shawnee: [-94.72, 39.02],
};

const PROVIDERS: { file: string; name: string; locate: (region: string) => LonLat | undefined }[] = [
  { file: "aws.csv", name: "AWS", locate: (r) => AWS[r] },
  { file: "azure.csv", name: "Microsoft Azure", locate: (r) => AZURE[r] },
  { file: "googlecloud.csv", name: "Google Cloud", locate: (r) => GCP[r] },
  { file: "oracle.csv", name: "Oracle Cloud", locate: (r) => ORACLE_CITY[r.split("-")[1] ?? ""] },
];

export default defineSource({
  id: "cloud-regions",
  name: "Public cloud regions",
  repo: "tobilg/public-cloud-provider-ip-ranges",
  category: "infrastructure",
  theme: "internet",
  description:
    "A data-centre region of AWS, Azure, Google Cloud or Oracle Cloud; bigger dots announce more public IPv4 address blocks.",
  unit: "IPv4 prefixes",
  color: "#7aa2ff",
  license: "MIT",
  async collect(ctx) {
    const out: GeoFeature[] = [];
    for (const p of PROVIDERS) {
      const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", `data/providers/${p.file}`)));
      if (!rows.length || !("region" in rows[0])) throw new Error(`${p.file}: unexpected columns`);
      // The CSVs list IPv4 blocks only.
      const agg = new Map<string, { prefixes: number; addresses: number }>();
      for (const r of rows) {
        const a = agg.get(r.region) ?? { prefixes: 0, addresses: 0 };
        a.prefixes++;
        a.addresses += Number(r.ip_address_cnt) || 0;
        agg.set(r.region, a);
      }
      for (const [region, a] of agg) {
        const c = p.locate(region);
        if (!c) continue;
        out.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: c },
          properties: {
            title: `${p.name} ${region}`,
            value: a.prefixes,
            label: `${a.prefixes.toLocaleString("en-US")} IP prefixes`,
            extra: { provider: p.name, region, ipv4_addresses: a.addresses },
          },
        });
      }
    }
    return out;
  },
});
