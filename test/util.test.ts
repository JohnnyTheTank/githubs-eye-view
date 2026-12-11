import { describe, expect, it } from "vitest";
import { isTypingTarget } from "../web/util.ts";

const el = (props: object) => props as unknown as EventTarget;

describe("isTypingTarget", () => {
  it("leaves text fields their keys", () => {
    expect(isTypingTarget(el({ tagName: "INPUT", type: "search" }))).toBe(true);
    expect(isTypingTarget(el({ tagName: "TEXTAREA" }))).toBe(true);
    expect(isTypingTarget(el({ tagName: "SELECT" }))).toBe(true);
    expect(isTypingTarget(el({ tagName: "DIV", isContentEditable: true }))).toBe(true);
  });

  it("lets shortcuts through everywhere else", () => {
    expect(isTypingTarget(el({ tagName: "BODY", isContentEditable: false }))).toBe(false);
    expect(isTypingTarget(el({ tagName: "BUTTON" }))).toBe(false);
    expect(isTypingTarget(el({ tagName: "INPUT", type: "checkbox" }))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
