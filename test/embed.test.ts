import { describe, expect, it } from "vitest";
import { embedCode, fullViewUrl, isEmbed } from "../web/lib/embed.ts";

const view = "https://example.org/eye/#view=5/38/139&layers=bear-sightings";

describe("embed mode", () => {
  it("is switched on by the query", () => {
    expect(isEmbed("?embed=1")).toBe(true);
    expect(isEmbed("?embed=0")).toBe(false);
    expect(isEmbed("")).toBe(false);
  });

  it("writes an iframe for the current view", () => {
    expect(embedCode(view)).toContain('src="https://example.org/eye/?embed=1#view=5/38/139&amp;layers=bear-sightings"');
  });

  it("keeps the colour scheme and language the visitor chose", () => {
    expect(embedCode(view, { scheme: "light", lang: "de" })).toContain(
      'src="https://example.org/eye/?embed=1&amp;scheme=light&amp;lang=de#view=5/38/139&amp;layers=bear-sightings"',
    );
    expect(embedCode(view, { scheme: undefined, lang: undefined })).toContain('src="https://example.org/eye/?embed=1#');
  });

  it("links back to the full view", () => {
    expect(fullViewUrl("https://example.org/eye/?embed=1#theme=ships")).toBe("https://example.org/eye/#theme=ships");
  });
});
