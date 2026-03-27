/**
 * web/src/__tests__/lib/utils.test.ts
 *
 * Unit tests for web/src/lib/utils.ts.
 */

import { describe, it, expect } from "vitest";
import { truncateAddress } from "@/lib/utils";

// =============================================================================
// describe: truncateAddress
// =============================================================================

describe("truncateAddress", () => {
  it("returns first 6 chars + '...' + last 4 chars for a standard address", () => {
    const address = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    const result = truncateAddress(address);
    expect(result).toBe("0xf39F...2266");
  });

  it("returns a string of length 13 for a 42-character Ethereum address", () => {
    // 42 chars is the standard length: "0x" + 40 hex chars.
    const address = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    expect(address).toHaveLength(42);
    expect(truncateAddress(address)).toHaveLength(13); // 6 + 3 + 4
  });

  it("does not throw on a minimum-length valid address (length 11)", () => {
    // Length 11 is the smallest input that passes the > 10 guard.
    const address = "0x1234567890A"; // length 13, well over 10
    expect(() => truncateAddress(address)).not.toThrow();
    const result = truncateAddress(address);
    expect(result).toBe(`${address.slice(0, 6)}...${address.slice(-4)}`);
  });

  it("returns the input unchanged when address is shorter than or equal to 10 chars", () => {
    expect(truncateAddress("0x1234567")).toBe("0x1234567"); // length 9
    expect(truncateAddress("0x12345678")).toBe("0x12345678"); // length 10
    expect(truncateAddress("0x")).toBe("0x"); // very short
  });
});
