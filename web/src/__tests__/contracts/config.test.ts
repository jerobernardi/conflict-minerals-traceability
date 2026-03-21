/**
 * web/src/__tests__/contracts/config.test.ts
 *
 * Unit tests for CONTRACT_CONFIG in web/src/contracts/config.ts.
 * Verifies defaults, ABI shape, and address typing — no ethers calls made here.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";

describe("CONTRACT_CONFIG", () => {
  // Store original env values so each test runs in a clean environment.
  const originalEnv = { ...process.env };

  afterEach(() => {
    // Restore env after every test that may mutate it.
    Object.keys(process.env).forEach((key) => {
      if (!(key in originalEnv)) delete process.env[key];
    });
    Object.assign(process.env, originalEnv);
    // Purge the module from the registry so the next import picks up fresh env.
    vi.resetModules();
  });

  it("should export correct chainId default as 31337 when env is unset", async () => {
    delete process.env.NEXT_PUBLIC_CHAIN_ID;
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(CONTRACT_CONFIG.chainId).toBe(31337);
  });

  it("should read chainId from NEXT_PUBLIC_CHAIN_ID when set", async () => {
    process.env.NEXT_PUBLIC_CHAIN_ID = "11155111";
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(CONTRACT_CONFIG.chainId).toBe(11155111);
  });

  it("should export correct rpcUrl default when env is unset", async () => {
    delete process.env.NEXT_PUBLIC_RPC_URL;
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(CONTRACT_CONFIG.rpcUrl).toBe("http://localhost:8545");
  });

  it("should read rpcUrl from NEXT_PUBLIC_RPC_URL when set", async () => {
    process.env.NEXT_PUBLIC_RPC_URL = "http://127.0.0.1:9545";
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(CONTRACT_CONFIG.rpcUrl).toBe("http://127.0.0.1:9545");
  });

  it("should have abi property that is a non-empty array", async () => {
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(Array.isArray(CONTRACT_CONFIG.abi)).toBe(true);
    expect(CONTRACT_CONFIG.abi.length).toBeGreaterThan(0);
  });

  it("should have abi entries that each contain a type string", async () => {
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    for (const entry of CONTRACT_CONFIG.abi) {
      expect(typeof (entry as { type: string }).type).toBe("string");
    }
  });

  it("should expose address as a 0x-prefixed string when env is set", async () => {
    process.env.NEXT_PUBLIC_CONTRACT_ADDRESS = "0xabcdef1234567890abcdef1234567890abcdef12";
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(typeof CONTRACT_CONFIG.address).toBe("string");
    expect((CONTRACT_CONFIG.address as string).startsWith("0x")).toBe(true);
  });

  it("should accept any 0x-prefixed hex string as address type", async () => {
    const testAddress = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    process.env.NEXT_PUBLIC_CONTRACT_ADDRESS = testAddress;
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(CONTRACT_CONFIG.address).toBe(testAddress);
  });

  it("should have abi containing expected function names", async () => {
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    const functionNames = (CONTRACT_CONFIG.abi as ReadonlyArray<{type: string; name?: string}>)
      .filter((entry) => entry.type === "function")
      .map((entry) => entry.name);
    expect(functionNames).toContain("createMaterial");
    expect(functionNames).toContain("issueCertificate");
    expect(functionNames).toContain("getFullTraceability");
    expect(functionNames).toContain("getCertificate");
    expect(functionNames).toContain("getTransfer");
  });

  it("should have abi containing expected event names", async () => {
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    const eventNames = (CONTRACT_CONFIG.abi as ReadonlyArray<{type: string; name?: string}>)
      .filter((entry) => entry.type === "event")
      .map((entry) => entry.name);
    expect(eventNames).toContain("MaterialCreated");
    expect(eventNames).toContain("CertificateIssued");
    expect(eventNames).toContain("ActorRegistered");
  });

  it("should have 56 or more ABI entries", async () => {
    vi.resetModules();
    const { CONTRACT_CONFIG } = await import("@/contracts/config");
    expect(CONTRACT_CONFIG.abi.length).toBeGreaterThanOrEqual(56);
  });
});
