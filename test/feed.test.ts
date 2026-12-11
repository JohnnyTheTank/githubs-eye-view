import { XMLParser, XMLValidator } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import {
  buildFeeds,
  escapeXml,
  FEED_CAP,
  type FeedFeature,
  type FeedInput,
  type FeedLayer,
  httpUrl,
  layerFeed,
  mapLink,
  NEW_PER_LAYER,
  oneLine,
} from "../collector/lib/feed.ts";

const SITE = "https://example.test/site";
const opts = { site: SITE, generatedAt: "2026-12-11T09:17:33.426Z" };
const parse = (xml: string) =>
  new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", processEntities: true }).parse(xml);
const entriesIn = (xml: string): any[] => {
  const e = parse(xml).feed.entry;
  return e === undefined ? [] : Array.isArray(e) ? e : [e];
};

const layer = (id: string, name = id): FeedLayer => ({ id, name, sources: [{ name: "Src", repo: "owner/repo" }] });
const point = (title: string, props: Record<string, any> = {}, at = [10.5, 50.25]): FeedFeature => ({
  geometry: { type: "Point", coordinates: at },
  properties: { title, firstSeen: "2026-12-11T05:00:00Z", ...props },
});
const input = (l: FeedLayer, features: FeedFeature[]): FeedInput => ({
  layer: l,
  features,
  fresh: features.map((_, i) => i),
});

describe("escapeXml", () => {
  it("escapes markup and quotes", () => {
    expect(escapeXml(`<a href="x">Tom & 'Jerry'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; &apos;Jerry&apos;&lt;/a&gt;",
    );
  });

  it("drops characters XML cannot hold, lone surrogates and reordering controls", () => {
    expect(escapeXml("a\u0000b\u0008c\u000bde￿")).toBe("abcde");
    expect(escapeXml("x\ud800y")).toBe("xy");
    expect(escapeXml("cod‮exe")).toBe("codexe");
    expect(escapeXml("😀 ok")).toBe("😀 ok");
  });

  it("keeps a carriage return as a reference, so a parser does not turn it into a line feed", () => {
    expect(escapeXml("a\rb")).toBe("a&#13;b");
  });
});

describe("oneLine and httpUrl", () => {
  it("collapses whitespace and cuts long text", () => {
    expect(oneLine("  a \n\t b  ")).toBe("a b");
    expect(oneLine("x".repeat(300))).toHaveLength(200);
    expect(oneLine(undefined)).toBe("");
  });

  it("keeps http and https only", () => {
    expect(httpUrl("https://a.test/x?y=1&z=2")).toBe("https://a.test/x?y=1&z=2");
    expect(httpUrl("http://a.test")).toBe("http://a.test/");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "ftp://a.test", "/relative", "", null, 5]) {
      expect(httpUrl(bad)).toBeUndefined();
    }
  });
});

describe("mapLink", () => {
  it("opens the layer at the first position, closer for a point", () => {
    expect(mapLink(SITE, "ships", { type: "Point", coordinates: [10.5, 50.25] })).toBe(
      `${SITE}/#view=8/50.250/10.500&layers=ships`,
    );
    expect(
      mapLink(SITE, "cables", {
        type: "MultiLineString",
        coordinates: [
          [
            [1, 2],
            [3, 4],
          ],
        ],
      }),
    ).toBe(`${SITE}/#view=6/2.000/1.000&layers=cables`);
  });

  it("falls back to the layer alone", () => {
    expect(mapLink(SITE, "ships", { type: "Point", coordinates: [] })).toBe(`${SITE}/#layers=ships`);
  });
});

describe("a layer feed", () => {
  it("is well-formed Atom with the manifest's time and the feed's address", () => {
    const xml = layerFeed(input(layer("ships", "Ships & boats"), [point("Alpha")]), opts);
    expect(XMLValidator.validate(xml)).toBe(true);
    const feed = parse(xml).feed;
    expect(feed["@xmlns"]).toBe("http://www.w3.org/2005/Atom");
    expect(feed.id).toBe("urn:githubs-eye-view:feed:ships");
    expect(feed.title).toContain("Ships & boats");
    expect(feed.updated).toBe("2026-12-11T09:17:33.426Z");
    expect(feed.author.name).toBe("GitHub's Eye View");
    const self = feed.link.find((l: any) => l["@rel"] === "self");
    expect(self["@href"]).toBe(`${SITE}/feed/ships.xml`);
  });

  it("holds title, label, time, source and both links of a new feature", () => {
    const f = point("Alpha", {
      label: "3 aircraft",
      time: "2026-12-11T04:00:00Z",
      url: "https://news.test/a?x=1&y=2",
    });
    const [e] = entriesIn(layerFeed(input(layer("ships", "Ships"), [f]), opts));
    expect(e.title).toBe("Alpha");
    expect(e.published).toBe("2026-12-11T05:00:00.000Z");
    expect(e.updated).toBe(e.published);
    expect(e.summary["#text"]).toBe("3 aircraft\nTime: 2026-12-11T04:00:00.000Z\nLayer: Ships\nSource: owner/repo");
    const links = Object.fromEntries(e.link.map((l: any) => [l["@rel"], l["@href"]]));
    expect(links.alternate).toBe("https://news.test/a?x=1&y=2");
    expect(links.related).toBe(`${SITE}/#view=8/50.250/10.500&layers=ships`);
  });

  it("uses the map as the alternate link when the item has no usable address", () => {
    const xml = layerFeed(input(layer("ships"), [point("A", { url: "javascript:alert(1)" })]), opts);
    expect(xml).not.toContain("javascript");
    const [e] = entriesIn(xml);
    expect(e.link["@rel"]).toBe("alternate");
    expect(e.link["@href"]).toBe(`${SITE}/#view=8/50.250/10.500&layers=ships`);
  });

  it("holds hostile third-party text as text", () => {
    const evil = `</title><script>alert(1)</script>]]> & <![CDATA[ \u0000 "quoted" 'single'`;
    const f = point(evil, { label: evil, url: `https://a.test/?q="><x y='1'>&z=\u0001` });
    const xml = layerFeed(input(layer("ships", evil), [f]), opts);
    expect(XMLValidator.validate(xml)).toBe(true);
    expect(xml).not.toContain("<script>");
    expect(xml).not.toContain("<x y");
    expect(xml).not.toContain("\u0000");
    const [e] = entriesIn(xml);
    expect(e.title).toContain("<script>alert(1)</script>");
    expect(e.title).not.toContain("\u0000");
  });

  it("keeps its entries when features come back: same ids on the next day", () => {
    const a = layerFeed(input(layer("ships"), [point("Alpha", { key: "k1" }), point("Beta")]), opts);
    // Next day: the feature moved and was renamed, but keeps its key; the other one is the same.
    const b = layerFeed(input(layer("ships"), [point("Alpha 2", { key: "k1" }, [11, 51]), point("Beta")]), {
      ...opts,
      generatedAt: "2026-12-12T09:00:00Z",
    });
    const ids = (xml: string) => entriesIn(xml).map((e) => e.id);
    expect(ids(b).sort()).toEqual(ids(a).sort());
  });

  it("does not repeat a feature that appears twice, and leaves out one without a first-seen time", () => {
    const xml = layerFeed(
      input(layer("ships"), [point("Alpha"), point("Alpha"), point("Gamma", { firstSeen: "?" })]),
      opts,
    );
    expect(entriesIn(xml).map((e) => e.title)).toEqual(["Alpha"]);
  });

  it("separates the sources of a merged layer", () => {
    const merged: FeedLayer = {
      id: "m",
      name: "Merged",
      sources: [
        { name: "One", repo: "a/one" },
        { name: "Two", repo: "b/two" },
      ],
    };
    const xml = layerFeed(input(merged, [point("Same", { _s: 0 }), point("Same", { _s: 1 })]), opts);
    const es = entriesIn(xml);
    expect(es).toHaveLength(2);
    expect(es.map((e) => e.summary["#text"].split("\n").pop()).sort()).toEqual(["Source: a/one", "Source: b/two"]);
  });

  it("lists the newest first and stops at the cap", () => {
    const many = Array.from({ length: FEED_CAP + 20 }, (_, i) =>
      point(`n${i}`, { firstSeen: new Date(Date.UTC(2026, 11, 10, 0, i)).toISOString() }, [i % 180, 1]),
    );
    const es = entriesIn(layerFeed(input(layer("ships"), many), opts));
    expect(es).toHaveLength(FEED_CAP);
    expect(es[0].title).toBe(`n${FEED_CAP + 19}`);
  });

  it("is an empty, valid feed when nothing is new", () => {
    const xml = layerFeed({ layer: layer("ships"), features: [], fresh: [] }, opts);
    expect(XMLValidator.validate(xml)).toBe(true);
    expect(entriesIn(xml)).toEqual([]);
  });
});

describe("buildFeeds", () => {
  const ships = input(layer("ships", "Ships"), [point("S1"), point("S2")]);
  const air = input(layer("air", "Air"), [point("A1", { firstSeen: "2026-12-11T06:00:00Z" })]);
  const other = input(layer("other", "Other"), [point("O1")]);
  const quiet: FeedInput = { layer: layer("quiet"), features: [], fresh: [], count: 12 };
  const empty: FeedInput = { layer: layer("empty"), features: [], fresh: [], count: 0 };

  it("writes a feed per layer with data and the overall feed of the lens", () => {
    const files = buildFeeds([ships, air, other, quiet, empty], ["ships", "air", "missing"], opts);
    expect([...files.keys()].sort()).toEqual(
      ["feed/air.xml", "feed/new.xml", "feed/other.xml", "feed/quiet.xml", "feed/ships.xml"].sort(),
    );
    for (const xml of files.values()) expect(XMLValidator.validate(xml)).toBe(true);
    const overall = entriesIn(files.get("feed/new.xml")!);
    expect(overall.map((e) => e.title)).toEqual(["Air: A1", "Ships: S1", "Ships: S2"]);
    expect(overall.map((e) => e.category["@term"])).toEqual(["air", "ships", "ships"]);
  });

  it("writes the overall feed even when the lens has no news", () => {
    const xml = buildFeeds([other], ["ships"], opts).get("feed/new.xml")!;
    expect(XMLValidator.validate(xml)).toBe(true);
    expect(entriesIn(xml)).toEqual([]);
  });

  it("lets one layer fill only a few entries of the overall feed", () => {
    const busy = input(
      layer("busy", "Busy"),
      Array.from({ length: 30 }, (_, i) => point(`b${i}`, { firstSeen: "2026-12-11T08:00:00Z" }, [i, 1])),
    );
    const files = buildFeeds([busy, air], ["busy", "air"], opts);
    expect(entriesIn(files.get("feed/new.xml")!).filter((e) => e.category["@term"] === "busy")).toHaveLength(
      NEW_PER_LAYER,
    );
    expect(entriesIn(files.get("feed/busy.xml")!)).toHaveLength(30);
  });

  it("never writes a file for an id that is not a plain layer id", () => {
    const files = buildFeeds([input(layer("../evil"), [point("x")]), input(layer("A/b"), [point("x")])], [], opts);
    expect([...files.keys()]).toEqual(["feed/new.xml"]);
  });

  it("drops a trailing slash from the site address", () => {
    const xml = buildFeeds([ships], [], { ...opts, site: `${SITE}/` }).get("feed/ships.xml")!;
    expect(xml).toContain(`href="${SITE}/feed/ships.xml"`);
    expect(xml).not.toContain(`${SITE}//`);
  });
});
