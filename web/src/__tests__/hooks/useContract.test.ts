/**
 * web/src/__tests__/hooks/useContract.test.ts
 *
 * Unit tests for web/src/hooks/useContract.ts.
 *
 * Strategy:
 *  - vi.mock("@/hooks/useWallet") provides controlled signer/provider values.
 *  - vi.mock("@/lib/contract") replaces getContract() with a sentinel-returning spy.
 *  - vi.mock("ethers") replaces ethers.JsonRpcProvider with a spy constructor so
 *    we can assert the fallback provider path without touching a real RPC node.
 *  - The hook uses useMemo keyed on [signer, provider], so changing either
 *    dependency causes a new contract instance to be requested from getContract.
 *
 * NOTE: useContract calls useWallet() internally. useWallet() would normally
 * call useContext(Web3Context) and throw if outside a provider. Because we mock
 * the entire "@/hooks/useWallet" module, the context is bypassed entirely —
 * no Web3Provider wrapper is needed in these tests.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";

// ---------------------------------------------------------------------------
// Module-level mocks — must be declared before any SUT import.
// ---------------------------------------------------------------------------

vi.mock("@/hooks/useWallet", () => ({
  useWallet: vi.fn(),
}));

vi.mock("@/lib/contract", () => ({
  getContract: vi.fn(),
}));

// Mock ethers so we can track JsonRpcProvider constructor calls.
// We must use vi.hoisted to keep the mock ref accessible inside the factory.
const ethersRefs = vi.hoisted(() => ({
  JsonRpcProviderInstance: { _isMockRpcProvider: true } as Record<string, unknown>,
  JsonRpcProviderSpy: vi.fn(),
}));

vi.mock("ethers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ethers")>();
  // JsonRpcProvider must be a regular function (not arrow) to be newable.
  // eslint-disable-next-line prefer-arrow-callback
  ethersRefs.JsonRpcProviderSpy = vi.fn(function MockJsonRpcProvider(
    this: Record<string, unknown>
  ) {
    // Copy the sentinel fields onto the constructed instance so callers can
    // verify they received the fallback provider.
    Object.assign(this, ethersRefs.JsonRpcProviderInstance);
  });

  return {
    ...actual,
    ethers: {
      ...actual.ethers,
      JsonRpcProvider: ethersRefs.JsonRpcProviderSpy,
    },
  };
});

// ---------------------------------------------------------------------------
// Import SUT and mocked helpers AFTER vi.mock declarations.
// ---------------------------------------------------------------------------

import { useContract } from "@/hooks/useContract";
import { useWallet } from "@/hooks/useWallet";
import { getContract } from "@/lib/contract";
import type { Web3ContextValue } from "@/types";

// ---------------------------------------------------------------------------
// Typed mock references.
// ---------------------------------------------------------------------------

const mockUseWallet = vi.mocked(useWallet);
const mockGetContract = vi.mocked(getContract);

// ---------------------------------------------------------------------------
// Sentinel objects — used to distinguish provider vs. signer call paths.
// ---------------------------------------------------------------------------

const MOCK_SIGNER = { _isMockSigner: true } as never;
const MOCK_PROVIDER = { _isMockProvider: true } as never;
const MOCK_CONTRACT = { _isMockContract: true } as never;

// ---------------------------------------------------------------------------
// Helper: build a complete Web3ContextValue with controlled signer/provider.
// ---------------------------------------------------------------------------

function makeWalletState(
  overrides: Partial<Pick<Web3ContextValue, "signer" | "provider">>
): Web3ContextValue {
  return {
    provider: overrides.provider ?? null,
    signer: overrides.signer ?? null,
    address: null,
    chainId: null,
    isConnected: false,
    isConnecting: false,
    error: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

// ---------------------------------------------------------------------------
// Reset mocks between tests.
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
  // Default: getContract returns the sentinel contract for all calls.
  mockGetContract.mockReturnValue(MOCK_CONTRACT as never);
});

// =============================================================================
// describe: useContract
// =============================================================================

describe("useContract", () => {
  // -------------------------------------------------------------------------
  // 1. Signer available — getContract is called with the signer.
  // -------------------------------------------------------------------------

  it("should use signer when available", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: MOCK_SIGNER, provider: MOCK_PROVIDER })
    );

    renderHook(() => useContract());

    expect(mockGetContract).toHaveBeenCalledTimes(1);
    expect(mockGetContract).toHaveBeenCalledWith(MOCK_SIGNER);
  });

  // -------------------------------------------------------------------------
  // 2. No signer, provider available — getContract is called with the provider.
  // -------------------------------------------------------------------------

  it("should fall back to provider when no signer is available", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: null, provider: MOCK_PROVIDER })
    );

    renderHook(() => useContract());

    expect(mockGetContract).toHaveBeenCalledTimes(1);
    expect(mockGetContract).toHaveBeenCalledWith(MOCK_PROVIDER);
  });

  // -------------------------------------------------------------------------
  // 3. Neither signer nor provider — JsonRpcProvider fallback is constructed
  //    and passed to getContract.
  // -------------------------------------------------------------------------

  it("should fall back to JsonRpcProvider when neither signer nor provider is available", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: null, provider: null })
    );

    renderHook(() => useContract());

    // The fallback provider constructor must have been called once.
    expect(ethersRefs.JsonRpcProviderSpy).toHaveBeenCalledTimes(1);
    // getContract must receive an instance of the fallback provider.
    expect(mockGetContract).toHaveBeenCalledTimes(1);
    const providerPassedToGetContract = mockGetContract.mock.calls[0][0];
    // The constructed instance has the sentinel fields we assigned in the mock.
    expect(
      (providerPassedToGetContract as Record<string, unknown>)._isMockRpcProvider
    ).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 4. Signer takes priority over provider — provider is NOT used.
  // -------------------------------------------------------------------------

  it("should never pass provider to getContract when signer is present", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: MOCK_SIGNER, provider: MOCK_PROVIDER })
    );

    renderHook(() => useContract());

    expect(mockGetContract).toHaveBeenCalledWith(MOCK_SIGNER);
    expect(mockGetContract).not.toHaveBeenCalledWith(MOCK_PROVIDER);
  });

  // -------------------------------------------------------------------------
  // 5. The returned value is whatever getContract returns.
  // -------------------------------------------------------------------------

  it("should return the contract instance produced by getContract", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: MOCK_SIGNER })
    );

    const { result } = renderHook(() => useContract());

    expect(result.current).toBe(MOCK_CONTRACT);
  });

  // -------------------------------------------------------------------------
  // 6. Memoization — getContract is not called again when deps unchanged.
  // -------------------------------------------------------------------------

  it("should not call getContract again on re-render when signer and provider are stable", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: MOCK_SIGNER, provider: MOCK_PROVIDER })
    );

    const { rerender } = renderHook(() => useContract());

    // Force a re-render without changing the deps.
    rerender();

    // useMemo with stable deps — still only one call.
    expect(mockGetContract).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // 7. Dep change — signer becomes available after starting with null.
  //    getContract must be called a second time with the new signer.
  // -------------------------------------------------------------------------

  it("should return new contract instance when signer changes from null to a signer", () => {
    // Start: no signer, provider available.
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: null, provider: MOCK_PROVIDER })
    );

    const { rerender } = renderHook(() => useContract());

    // First call: provider path.
    expect(mockGetContract).toHaveBeenCalledTimes(1);
    expect(mockGetContract).toHaveBeenNthCalledWith(1, MOCK_PROVIDER);

    // Change: signer is now available.
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: MOCK_SIGNER, provider: MOCK_PROVIDER })
    );

    rerender();

    // Second call: signer path.
    expect(mockGetContract).toHaveBeenCalledTimes(2);
    expect(mockGetContract).toHaveBeenNthCalledWith(2, MOCK_SIGNER);
  });

  // -------------------------------------------------------------------------
  // 8. Dep change — provider changes (e.g. reconnect to a different network).
  // -------------------------------------------------------------------------

  it("should call getContract again when provider reference changes", () => {
    const providerV1 = { _isMockProvider: true, version: 1 } as never;
    const providerV2 = { _isMockProvider: true, version: 2 } as never;

    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: null, provider: providerV1 })
    );

    const { rerender } = renderHook(() => useContract());
    expect(mockGetContract).toHaveBeenNthCalledWith(1, providerV1);

    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: null, provider: providerV2 })
    );

    rerender();

    expect(mockGetContract).toHaveBeenCalledTimes(2);
    expect(mockGetContract).toHaveBeenNthCalledWith(2, providerV2);
  });

  // -------------------------------------------------------------------------
  // 9. Fallback path — JsonRpcProvider is NOT constructed when a real
  //    provider exists, even when signer is null.
  // -------------------------------------------------------------------------

  it("should not construct JsonRpcProvider when provider is available", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: null, provider: MOCK_PROVIDER })
    );

    renderHook(() => useContract());

    expect(ethersRefs.JsonRpcProviderSpy).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 10. Fallback path — JsonRpcProvider is NOT constructed when a signer
  //     is available (signer alone is enough for the first branch).
  // -------------------------------------------------------------------------

  it("should not construct JsonRpcProvider when signer is available", () => {
    mockUseWallet.mockReturnValue(
      makeWalletState({ signer: MOCK_SIGNER, provider: null })
    );

    renderHook(() => useContract());

    expect(ethersRefs.JsonRpcProviderSpy).not.toHaveBeenCalled();
  });
});
