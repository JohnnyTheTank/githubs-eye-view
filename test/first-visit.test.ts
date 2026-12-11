import { describe, expect, it } from "vitest";
import { greetsWithTour } from "../web/lib/first-visit.ts";

const plain = { link: false, embed: false };
const keys = ["layers", "tour"];
const nothing = () => null;

describe("tour on the first visit", () => {
  it("greets someone who is new and came without a particular view", () => {
    expect(greetsWithTour(plain, nothing, keys)).toBe(true);
  });

  it("leaves shared links and embeds alone", () => {
    expect(greetsWithTour({ ...plain, link: true }, nothing, keys)).toBe(false);
    expect(greetsWithTour({ ...plain, embed: true }, nothing, keys)).toBe(false);
  });

  it("does not come back for someone who has been here", () => {
    expect(greetsWithTour(plain, (key) => (key === "tour" ? "1" : null), keys)).toBe(false);
    expect(greetsWithTour(plain, (key) => (key === "layers" ? "[]" : null), keys)).toBe(false);
  });

  it("stays away when storage is blocked, rather than greet on every visit", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(greetsWithTour(plain, blocked, keys)).toBe(false);
  });
});
