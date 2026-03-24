/**
 * web/src/__tests__/hooks/useActorRole.test.ts
 *
 * Unit tests for web/src/hooks/useActorRole.ts.
 *
 * Strategy:
 *  - vi.mock("@/hooks/useWallet") controls what the hook sees as wallet state.
 *  - vi.mock("@/lib/contract") controls what getActor() returns or throws.
 *  - ActorRole is a const enum — numeric literals are used in mock return
 *    values because esbuild inlines const enum members at compile time and
 *    the runtime objects are not available for comparison.
 *  - All assertions on role use numeric literals (0 = None, 1 = Extractor, etc.)
 *    to avoid depending on the const enum being present at runtime.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useActorRole } from "@/hooks/useActorRole";
import type { Web3ContextValue, IActor } from "@/types";

// ---------------------------------------------------------------------------
// Module-level mocks — established before any import of the SUT.
// ---------------------------------------------------------------------------

vi.mock("@/hooks/useWallet", () => ({
  useWallet: vi.fn(),
}));

vi.mock("@/lib/contract", () => ({
  getActor: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Import mocked modules AFTER vi.mock declarations.
// ---------------------------------------------------------------------------

import { useWallet } from "@/hooks/useWallet";
import { getActor } from "@/lib/contract";

// ---------------------------------------------------------------------------
// Typed mock references.
// ---------------------------------------------------------------------------

const mockUseWallet = vi.mocked(useWallet);
const mockGetActor = vi.mocked(getActor);

// ---------------------------------------------------------------------------
// Mock actor — Extractor role (ordinal 1).
// Use numeric literals throughout to avoid const enum runtime issues.
// ---------------------------------------------------------------------------

const MOCK_ACTOR: IActor = {
  actorAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  name: "Test Mine",
  role: 1 as never, // ActorRole.Extractor = 1
  location: "DRC",
  isActive: true,
  isCertifiedIssuer: false,
  status: 1 as never, // ActorStatus.Approved = 1
};

// ---------------------------------------------------------------------------
// Helper: build a complete Web3ContextValue for a connected wallet.
// All required fields are present so TypeScript strict mode is satisfied.
// ---------------------------------------------------------------------------

function mockWalletConnected(address: string): void {
  const contextValue: Web3ContextValue = {
    // provider is typed as ethers.BrowserProvider | null — the hook only
    // passes it to getActor(), which is mocked, so any truthy object works.
    provider: { _isMockProvider: true } as never,
    signer: null,
    address,
    chainId: 31337,
    isConnected: true,
    isConnecting: false,
    error: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  mockUseWallet.mockReturnValue(contextValue);
}

function mockWalletDisconnected(): void {
  const contextValue: Web3ContextValue = {
    provider: null,
    signer: null,
    address: null,
    chainId: null,
    isConnected: false,
    isConnecting: false,
    error: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  mockUseWallet.mockReturnValue(contextValue);
}

// ---------------------------------------------------------------------------
// Reset mocks between tests to prevent state bleed.
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
});

// =============================================================================
// describe: useActorRole
// =============================================================================

describe("useActorRole", () => {
  // -------------------------------------------------------------------------
  // 1. Not connected — returns None role immediately without fetching.
  // -------------------------------------------------------------------------

  it("should return role None when not connected", () => {
    mockWalletDisconnected();

    const { result } = renderHook(() => useActorRole());

    // role must be 0 (ActorRole.None) — const enum inlined value
    expect(result.current.role).toBe(0);
    expect(result.current.actor).toBeNull();
    // isLoading should never be true when not connected — no fetch is triggered
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    // getActor must never be called when the wallet is not connected
    expect(mockGetActor).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // 2. Connected — fetches actor and returns it when found.
  // -------------------------------------------------------------------------

  it("should fetch actor when connected and return the actor record", async () => {
    mockWalletConnected("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
    mockGetActor.mockResolvedValue(MOCK_ACTOR);

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // role is 1 (ActorRole.Extractor)
    expect(result.current.role).toBe(1);
    expect(result.current.actor).not.toBeNull();
    expect(result.current.actor?.name).toBe("Test Mine");
    expect(result.current.actor?.location).toBe("DRC");
    expect(result.current.error).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 3. ActorNotFound — treated as normal unregistered state, not an error.
  // -------------------------------------------------------------------------

  it("should set actor null and no error when ActorNotFound error is thrown", async () => {
    mockWalletConnected("0x0000000000000000000000000000000000000123");
    mockGetActor.mockRejectedValue(new Error("ActorNotFound"));

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Not registered is not an error — actor is null, error is null
    expect(result.current.actor).toBeNull();
    expect(result.current.error).toBeNull();
    // role falls back to 0 (ActorRole.None) because actor is null
    expect(result.current.role).toBe(0);
  });

  // -------------------------------------------------------------------------
  // 4. execution reverted — also treated as not registered, not an error.
  // -------------------------------------------------------------------------

  it("should set actor null and no error when execution reverted error is thrown", async () => {
    mockWalletConnected("0x0000000000000000000000000000000000000456");
    mockGetActor.mockRejectedValue(new Error("execution reverted"));

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.actor).toBeNull();
    expect(result.current.error).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 5. Unexpected error — sets the error message string.
  // -------------------------------------------------------------------------

  it("should set error on unexpected contract failure", async () => {
    mockWalletConnected("0x0000000000000000000000000000000000000789");
    mockGetActor.mockRejectedValue(new Error("network error"));

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe("Failed to fetch actor role");
    expect(result.current.actor).toBeNull();
  });

  // -------------------------------------------------------------------------
  // 6. refetch — calling it increments the trigger and re-runs the effect.
  // -------------------------------------------------------------------------

  it("should re-trigger fetch when refetch is called", async () => {
    mockWalletConnected("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
    mockGetActor.mockResolvedValue(MOCK_ACTOR);

    const { result } = renderHook(() => useActorRole());

    // Wait for the initial fetch to complete.
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const callsAfterFirst = mockGetActor.mock.calls.length;
    expect(callsAfterFirst).toBe(1);

    // Trigger a refetch.
    result.current.refetch();

    // Wait for the second fetch to complete.
    await waitFor(() => {
      expect(mockGetActor.mock.calls.length).toBe(2);
    });

    expect(result.current.actor?.name).toBe("Test Mine");
  });

  // -------------------------------------------------------------------------
  // 7. isAdmin — true when address matches NEXT_PUBLIC_ADMIN_ADDRESS.
  // -------------------------------------------------------------------------

  it("should return isAdmin true when address matches NEXT_PUBLIC_ADMIN_ADDRESS", async () => {
    const ADMIN_ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

    // Set the env var before rendering.
    const originalEnv = process.env.NEXT_PUBLIC_ADMIN_ADDRESS;
    process.env.NEXT_PUBLIC_ADMIN_ADDRESS = ADMIN_ADDRESS;

    mockWalletConnected(ADMIN_ADDRESS);
    mockGetActor.mockResolvedValue(MOCK_ACTOR);

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAdmin).toBe(true);

    // Restore env.
    process.env.NEXT_PUBLIC_ADMIN_ADDRESS = originalEnv;
  });

  // -------------------------------------------------------------------------
  // 8. isAdmin — false when address does NOT match NEXT_PUBLIC_ADMIN_ADDRESS.
  // -------------------------------------------------------------------------

  it("should return isAdmin false when address does not match NEXT_PUBLIC_ADMIN_ADDRESS", async () => {
    const ADMIN_ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    const OTHER_ADDRESS = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

    const originalEnv = process.env.NEXT_PUBLIC_ADMIN_ADDRESS;
    process.env.NEXT_PUBLIC_ADMIN_ADDRESS = ADMIN_ADDRESS;

    mockWalletConnected(OTHER_ADDRESS);
    mockGetActor.mockResolvedValue({ ...MOCK_ACTOR, actorAddress: OTHER_ADDRESS });

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAdmin).toBe(false);

    process.env.NEXT_PUBLIC_ADMIN_ADDRESS = originalEnv;
  });

  // -------------------------------------------------------------------------
  // 9. isAdmin comparison is case-insensitive (both sides lowercased).
  // -------------------------------------------------------------------------

  it("should compare addresses case-insensitively for isAdmin", async () => {
    // The hook lowercases both sides: address.toLowerCase() === adminAddress.toLowerCase()
    const ADMIN_ADDRESS_UPPER = "0xF39FD6E51AAD88F6F4CE6AB8827279CFFFB92266";
    const ADMIN_ADDRESS_LOWER = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266";

    const originalEnv = process.env.NEXT_PUBLIC_ADMIN_ADDRESS;
    process.env.NEXT_PUBLIC_ADMIN_ADDRESS = ADMIN_ADDRESS_UPPER;

    mockWalletConnected(ADMIN_ADDRESS_LOWER);
    mockGetActor.mockResolvedValue(MOCK_ACTOR);

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAdmin).toBe(true);

    process.env.NEXT_PUBLIC_ADMIN_ADDRESS = originalEnv;
  });

  // -------------------------------------------------------------------------
  // 10. isLoading transitions — starts false, goes true while fetching,
  //     returns to false once resolved.
  // -------------------------------------------------------------------------

  it("should set isLoading true during fetch and false after it completes", async () => {
    mockWalletConnected("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");

    // Delay resolution to observe the loading state in flight.
    let resolveGetActor!: (actor: IActor) => void;
    const getActorPromise = new Promise<IActor>((resolve) => {
      resolveGetActor = resolve;
    });
    mockGetActor.mockReturnValue(getActorPromise);

    const { result } = renderHook(() => useActorRole());

    // At some point during the fetch, isLoading is true.
    await waitFor(() => {
      expect(result.current.isLoading).toBe(true);
    });

    // Resolve the fetch.
    resolveGetActor(MOCK_ACTOR);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.actor?.name).toBe("Test Mine");
  });

  // -------------------------------------------------------------------------
  // 11. getActor is called with the connected provider and address.
  // -------------------------------------------------------------------------

  it("should call getActor with the provider and address from useWallet", async () => {
    const testAddress = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    const mockProvider = { _isMockProvider: true } as never;

    mockUseWallet.mockReturnValue({
      provider: mockProvider,
      signer: null,
      address: testAddress,
      chainId: 31337,
      isConnected: true,
      isConnecting: false,
      error: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
    });
    mockGetActor.mockResolvedValue(MOCK_ACTOR);

    const { result } = renderHook(() => useActorRole());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockGetActor).toHaveBeenCalledWith(mockProvider, testAddress);
  });
});
