import { describe, expect, it } from "vitest";
import { forScheme, LIGHT_MAX_LIGHTNESS } from "../web/lib/colour.ts";
import { choiceFrom, nextChoice, resolveScheme } from "../web/lib/scheme.ts";

describe("colour scheme choice", () => {
  it("takes an embed's query first, then the stored choice, else follows the system", () => {
    expect(choiceFrom("light", "dark")).toBe("light");
    expect(choiceFrom(null, "dark")).toBe("dark");
    expect(choiceFrom("auto", null)).toBe("auto");
    expect(choiceFrom("purple", "nonsense")).toBe("auto");
  });

  it("resolves auto by the system and keeps an explicit choice", () => {
    expect(resolveScheme("auto", true)).toBe("dark");
    expect(resolveScheme("auto", false)).toBe("light");
    expect(resolveScheme("light", true)).toBe("light");
    expect(resolveScheme("dark", false)).toBe("dark");
  });

  it("cycles auto, light, dark", () => {
    expect(nextChoice("auto")).toBe("light");
    expect(nextChoice("light")).toBe("dark");
    expect(nextChoice("dark")).toBe("auto");
  });
});

/** HSL lightness of a #rrggbb colour. */
const lightness = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (Math.max(...c) + Math.min(...c)) / 2 / 255;
};

describe("forScheme", () => {
  it("leaves every colour alone on the dark globe", () => {
    expect(forScheme("#e0f2fe", "dark")).toBe("#e0f2fe");
  });

  it("darkens pale colours on the light globe and keeps their hue", () => {
    const pale = forScheme("#e0f2fe", "light");
    expect(lightness(pale)).toBeLessThanOrEqual(LIGHT_MAX_LIGHTNESS + 0.01);
    const n = Number.parseInt(pale.slice(1), 16);
    // Still a blue: blue is the strongest channel.
    expect(n & 255).toBeGreaterThan((n >> 16) & 255);
    expect(lightness(forScheme("#ffffff", "light"))).toBeLessThanOrEqual(LIGHT_MAX_LIGHTNESS + 0.01);
  });

  it("keeps colours that are dark enough, and anything that is not #rrggbb", () => {
    expect(forScheme("#1e3a8a", "light")).toBe("#1e3a8a");
    expect(forScheme("red", "light")).toBe("red");
  });
});
