import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "nawakonnakhonchai-wq/rid-geojson-bot";

export default defineSource({
  id: "thailand-river-levels",
  name: "River levels in Thailand",
  repo: REPO,
  category: "nature",
  theme: "weather",
  description:
    "A telemetry station of Thailand's Royal Irrigation Department with the water level it last reported, compared with the river bank.",
  color: "#2dd4bf",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json<{ features: any[] }>(ctx.raw(REPO, "main", "rid_realtime.geojson"));
    const cutoff = new Date(Date.now() - 3 * 86_400_000).toISOString();
    return compact(
      data.features.map((f) => {
        // The columns of the upstream file are named in Thai.
        const p = f.properties;
        const level = num(p["ระดับน้ำปัจจุบัน (ม.รทก.)"]);
        const bank = num(p["ระดับตลิ่ง (ม.รทก.)"]);
        const time = p["เวลาบันทึกข้อมูล (UTC)"];
        if (level === undefined || !time || time < cutoff) return undefined;
        const gap = bank === undefined ? undefined : Math.round((level - bank) * 100) / 100;
        const river = p["แม่น้ำ/ลำน้ำ"];
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: `${p["รหัสสถานี"]} ${p["ชื่อสถานี"]}`,
          label:
            gap === undefined ? `${level} m above sea level` : `${Math.abs(gap)} m ${gap > 0 ? "over" : "below"} bank`,
          time,
          extra: {
            river: river ?? null,
            province: p["จังหวัด"] ?? null,
            level_m_asl: level,
            bank_m_asl: bank ?? null,
            flow_m3_per_s: num(p["อัตราการไหล (ลบ.ม./วิ)"]) ?? null,
          },
        });
      }),
    );
  },
});
