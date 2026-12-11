import { defineSource } from "../lib/define.ts";
import { type Cinemas, weekOfScreenings } from "./_cinema-showtimes.ts";

/** Art-house screens in and around Taipei; positions from common map knowledge. */
const CINEMAS: Cinemas = {
  真善美劇院: ["Wonderful Theatre, Ximending", 121.5072, 25.0433],
  光點華山電影館: ["SPOT Huashan Cinema", 121.5293, 25.044],
  SPOT台北之家: ["SPOT Taipei Film House", 121.5226, 25.0528],
  府中15放映院: ["Fuzhong 15, Banqiao", 121.4594, 25.0087],
  國家電影及視聽文化中心: ["Taiwan Film and Audiovisual Institute", 121.4502, 25.0585],
  桃園光影文化館: ["Taoyuan Arts Cinema", 121.3098, 24.9958],
};

export default defineSource({
  id: "taipei-cinema-screenings",
  name: "Taipei art-house screenings",
  repo: "jakobng/cinema-scrapers",
  category: "society",
  theme: "culture",
  description: "An art-house cinema in or near Taipei and how many screenings it has in the coming week.",
  unit: "screenings in 7 days",
  color: "#f15bb5",
  license: "unspecified",
  collect(ctx) {
    return weekOfScreenings(ctx, ctx.raw(this.repo, "main", "taipei/data/showtimes.json"), CINEMAS, 8);
  },
});
