/**
 * web/src/__tests__/lib/addressPattern.test.ts
 */

import { describe, it, expect } from "vitest";
import { addressPattern } from "@/lib/addressPattern";

const ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

describe("addressPattern", () => {
  it("should match the same address in any case", () => {
    expect(addressPattern(ADDRESS).test(ADDRESS.toLowerCase())).toBe(true);
    expect(addressPattern(ADDRESS.toLowerCase()).test(ADDRESS)).toBe(true);
  });

  it("should not match a longer or shorter value", () => {
    expect(addressPattern(ADDRESS).test(`${ADDRESS}0`)).toBe(false);
    expect(addressPattern(ADDRESS).test(ADDRESS.slice(0, -1))).toBe(false);
  });

  it("should treat regex metacharacters as literal text", () => {
    expect(addressPattern(".*").test(ADDRESS)).toBe(false);
    expect(addressPattern("(a+)+").test("aaaa")).toBe(false);
    expect(addressPattern("(").test("(")).toBe(true);
  });
});
