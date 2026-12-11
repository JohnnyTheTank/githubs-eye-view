import { compact, defineSource, point } from "../lib/define.ts";

/**
 * The hospitals of the National Health Insurance emergency board, keyed by NHI code:
 * [lon, lat, English name]. Positions are approximate, from common map knowledge.
 */
const HOSPITALS: Record<string, [number, number, string]> = {
  "0101020017": [121.5451, 25.0376, "Taipei City Hospital Ren'ai"],
  "0131060029": [121.4589, 25.0426, "Taipei Hospital (MOHW)"],
  "0401180014": [121.5189, 25.0408, "National Taiwan University Hospital"],
  "0401180023": [121.5208, 25.0419, "NTU Children's Hospital"],
  "0434010518": [121.7541, 24.7538, "NYCU Hospital, Yilan"],
  "0501110514": [121.5934, 25.0714, "Tri-Service General Hospital"],
  "0601160016": [121.5206, 25.1203, "Taipei Veterans General Hospital"],
  "1101020018": [121.5536, 25.0367, "Cathay General Hospital"],
  "1101100011": [121.5225, 25.0585, "MacKay Memorial Hospital, Taipei"],
  "1101100020": [121.522, 25.058, "MacKay Children's Hospital"],
  "1101150011": [121.5207, 25.0964, "Shin Kong Wu Ho-Su Memorial Hospital"],
  "1101160017": [121.5232, 25.1167, "Cheng Hsin General Hospital"],
  "1111060015": [121.7223, 25.1213, "Chang Gung Memorial Hospital, Keelung"],
  "1131010011": [121.4528, 24.9983, "Far Eastern Memorial Hospital"],
  "1131050515": [121.5358, 24.9858, "Taipei Tzu Chi Hospital"],
  "1131100010": [121.4608, 25.1389, "MacKay Memorial Hospital, Tamsui"],
  "1131130018": [121.4443, 24.9786, "Tucheng Hospital"],
  "1134020019": [121.7729, 24.6777, "Lo-Hsu (Poh-Ai) Hospital, Luodong"],
  "1231050017": [121.5389, 24.9759, "Cardinal Tien Hospital"],
  "1301170017": [121.5636, 25.0272, "Taipei Medical University Hospital"],
  "1301200010": [121.5576, 24.9997, "Wan Fang Hospital"],
  "1331040513": [121.4942, 24.9929, "Shuang Ho Hospital"],
  "1331160010": [121.4317, 25.0397, "Fu Jen Catholic University Hospital"],
  "0132010014": [121.2701, 24.9778, "Taoyuan General Hospital"],
  "0412040012": [120.9881, 24.8161, "NTU Hospital Hsinchu"],
  "0933050018": [121.0127, 24.8267, "Ton-Yen General Hospital"],
  "1112010519": [120.9922, 24.8003, "MacKay Memorial Hospital, Hsinchu"],
  "1112010537": [120.992, 24.7998, "Hsinchu MacKay Children's Hospital"],
  "1132070011": [121.3687, 25.0614, "Chang Gung Memorial Hospital, Linkou"],
  "1135050020": [120.9083, 24.6866, "Wei Gong Memorial Hospital"],
  "1535010051": [120.8213, 24.5653, "Da Chien General Hospital"],
  "0138010027": [120.6918, 23.9116, "Nantou Hospital (MOHW)"],
  "0617060018": [120.6043, 24.1844, "Taichung Veterans General Hospital"],
  "0936050029": [120.7118, 24.3465, "Kuang Tien (Hsiang Shang)"],
  "0936060016": [120.5427, 24.2512, "Tungs' Taichung MetroHarbor Hospital"],
  "0937010019": [120.5442, 24.0807, "Show Chwan Memorial Hospital"],
  "1136090519": [120.7022, 24.2146, "Taichung Tzu Chi Hospital"],
  "1137010024": [120.5445, 24.0714, "Changhua Christian Hospital"],
  "1137010042": [120.5436, 24.0709, "Changhua Christian Children's Hospital"],
  "1137020511": [120.4345, 24.0829, "Chang Bing Show Chwan Memorial Hospital"],
  "1303260014": [120.681, 24.1561, "China Medical University Children's Hospital"],
  "1317040011": [120.6511, 24.1216, "Chung Shan Medical University Hospital"],
  "1317050017": [120.681, 24.1572, "China Medical University Hospital"],
  "1517061032": [120.6082, 24.1822, "Cheng Ching Hospital"],
  "1536030075": [120.6234, 24.3482, "Kuang Tien Hospital, Dajia"],
  "0421040011": [120.2199, 23.0024, "National Cheng Kung University Hospital"],
  "0439010518": [120.5262, 23.6972, "NTU Hospital Yunlin"],
  "1122010012": [120.4535, 23.5001, "Chia-Yi Christian Hospital"],
  "1140010510": [120.2882, 23.4626, "Chang Gung Memorial Hospital, Chiayi"],
  "1140030012": [120.4999, 23.5949, "Dalin Tzu Chi Hospital"],
  "1141310019": [120.2515, 23.0207, "Chi Mei Medical Center"],
  "0602030026": [120.3222, 22.6791, "Kaohsiung Veterans General Hospital"],
  "0943030019": [120.4534, 22.4794, "Antai Tian-Sheng Memorial Hospital"],
  "1142100017": [120.3551, 22.6497, "Chang Gung Memorial Hospital, Kaohsiung"],
  "1142120001": [120.3653, 22.7659, "E-Da Hospital"],
  "1143010012": [120.5009, 22.6712, "Pingtung Christian Hospital"],
  "1302050014": [120.3113, 22.6461, "Kaohsiung Medical University Hospital"],
  "1145010010": [121.592, 23.9957, "Hualien Tzu Chi Hospital"],
  "1146010014": [121.1423, 22.754, "Taitung MacKay Memorial Hospital"],
};

export default defineSource({
  id: "taiwan-er-crowding",
  name: "Taiwan emergency rooms",
  repo: "limzijiang/nhi-er-live",
  category: "society",
  theme: "health",
  description: "Patients waiting in a Taiwanese emergency room for a ward bed, at the latest reading.",
  unit: "waiting for a bed",
  color: "#ff477e",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json(ctx.raw(this.repo, "main", "data/latest.json"));
    if (!data?.hosp || !data?.d || !data?.sysdate) throw new Error("latest.json: unexpected shape");
    const time = `${String(data.sysdate).replace(" ", "T")}:00+08:00`;
    return compact(
      Object.entries(data.d as Record<string, (number | null)[]>).map(([code, v]) => {
        const at = HOSPITALS[code];
        // [waiting to be seen, on trolleys, waiting for a ward, waiting for intensive care, full to ambulances]
        const [seen, , ward, icu, full] = v;
        if (!at || ward === null) return undefined;
        return point(at[0], at[1], {
          title: `${at[2]} (${data.hosp[code]?.n ?? code})`,
          value: ward,
          label: `${ward} waiting for a bed`,
          time,
          extra: {
            waiting_to_be_seen: seen,
            waiting_for_ward: ward,
            waiting_for_intensive_care: icu,
            reports_full_to_ambulances: full ? "yes" : "no",
          },
        });
      }),
    );
  },
});
