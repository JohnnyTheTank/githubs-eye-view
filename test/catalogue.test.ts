import { describe, expect, it } from "vitest";
import { GROUPS } from "../collector/lib/groups.ts";
import { loadSources } from "../collector/run.ts";
import type { Manifest } from "../web/config.ts";
import { mergeFeatures, planLayers } from "../web/lib/catalogue.ts";
import type { Feature } from "../web/lib/mapdata.ts";

const quake = (lon: number, lat: number, time: string, value = 5): Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: { title: "quake", time, value },
});

describe("merged layers", async () => {
  const sources = await loadSources();

  it("only name existing sources, each at most once, with their own layer ids", () => {
    const ids = new Set(sources.map((s) => s.id));
    const members = GROUPS.flatMap((g) => g.members);
    expect(members.filter((m) => !ids.has(m))).toEqual([]);
    expect(members.length).toBe(new Set(members).size);
    expect(GROUPS.map((g) => g.id).filter((id) => ids.has(id))).toEqual([]);
    expect(new Set(GROUPS.map((g) => g.id)).size).toBe(GROUPS.length);
  });

  it("replace their members in the catalogue", () => {
    const manifest = {
      generatedAt: "2026-12-11T00:00:00Z",
      sources: sources.map((s) => ({ ...s, style: s.style ?? "point", count: 2, status: "ok", updatedAt: null })),
    } as unknown as Manifest;
    const layers = planLayers(manifest, GROUPS);
    const bears = layers.find((l) => l.id === "bear-sightings")!;
    expect(bears.sources.map((s) => s.id)).toEqual(["japan-bear-sightings", "fuji-bear-sightings"]);
    expect(bears.count).toBe(4);
    expect(layers.some((l) => l.id === "japan-bear-sightings")).toBe(false);
    expect(layers.flatMap((l) => l.sources)).toHaveLength(sources.length);
  });

  it("remember where each feature came from", () => {
    const out = mergeFeatures([[quake(0, 0, "2026-12-11T00:00:00Z")], [quake(50, 0, "2026-12-11T00:00:00Z")]]);
    expect(out.features.map((f) => f.properties?._s)).toEqual([0, 1]);
    expect(out.size).toHaveLength(2);
  });

  it("drop the same event reported by a second source, but keep different ones", () => {
    const first = [quake(120, 10, "2026-12-11T00:00:00Z"), quake(120.01, 10, "2026-12-11T00:01:00Z")];
    const second = [
      quake(120.2, 10.1, "2026-12-11T00:01:00Z"), // the same quake, seen by another agency
      quake(120, 10, "2026-12-11T05:00:00Z"), // hours later
      quake(125, 10, "2026-12-11T00:00:00Z"), // far away
    ];
    const out = mergeFeatures([first, second], { km: 60, minutes: 3 });
    expect(out.features).toHaveLength(4);
  });
});
