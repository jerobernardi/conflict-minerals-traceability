/**
 * web/src/hooks/__tests__/useTransferActions.test.ts
 *
 * Unit tests for web/src/hooks/useTransferActions.ts.
 *
 * Strategy:
 *  - @/hooks/useWallet is mocked to control the `signer` value.
 *  - @/lib/contract is mocked so no real ethers.js or Anvil node is touched.
 *  - Each of the three write actions (requestTransfer, acceptTransfer,
 *    rejectTransfer) is tested for: initial state, loading → success flow,
 *    loading → error flow, and correct argument forwarding to the contract.
 *
 * The hook uses `useWallet` for its `signer` and calls the typed wrappers in
 * lib/contract.ts directly (not via a useContract hook). Mocking at the
 * lib/contract module boundary is therefore the correct isolation point.
 */

import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Web3ContextValue } from "@/types";
import { Web3Context } from "@/contexts/Web3Context";

// ---------------------------------------------------------------------------
// vi.hoisted — shared mutable refs for lib/contract mocks
// ---------------------------------------------------------------------------

const contractMocks = vi.hoisted(() => ({
  requestTransfer: vi.fn(),
  acceptTransfer: vi.fn(),
  rejectTransfer: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mock lib/contract before SUT import
// ---------------------------------------------------------------------------

vi.mock("@/lib/contract", () => ({
  requestTransfer: (...args: unknown[]) => contractMocks.requestTransfer(...args),
  acceptTransfer: (...args: unknown[]) => contractMocks.acceptTransfer(...args),
  rejectTransfer: (...args: unknown[]) => contractMocks.rejectTransfer(...args),
  // Other exports that are not used by this hook — stub to avoid import errors.
  getContract: vi.fn(),
  getMaterial: vi.fn(),
  getActor: vi.fn(),
  createMaterial: vi.fn(),
  registerActor: vi.fn(),
  certifyIssuer: vi.fn(),
  deactivateActor: vi.fn(),
  approveActor: vi.fn(),
  rejectActor: vi.fn(),
  createDerivedMaterial: vi.fn(),
  updateMaterialStatus: vi.fn(),
  recordProcess: vi.fn(),
  issueCertificate: vi.fn(),
  revokeCertificate: vi.fn(),
  getCertificate: vi.fn(),
  getTransfer: vi.fn(),
  getMaterialProcesses: vi.fn(),
  getMaterialCertificates: vi.fn(),
  verifyCertificate: vi.fn(),
  getFullTraceability: vi.fn(),
  verifyOriginChain: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Import SUT after mocks
// ---------------------------------------------------------------------------

import { useTransferActions } from "@/hooks/useTransferActions";

// ---------------------------------------------------------------------------
// Helpers — wallet context wrappers
// ---------------------------------------------------------------------------

/** Builds a minimal Web3ContextValue. Pass signer: null to simulate disconnected state. */
function makeContextValue(
  signer: Web3ContextValue["signer"]
): Web3ContextValue {
  return {
    provider: null,
    signer,
    address: signer ? "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266" : null,
    chainId: signer ? 31337 : null,
    isConnected: signer !== null,
    isConnecting: false,
    error: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

function makeWrapper(signer: Web3ContextValue["signer"]) {
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(
      Web3Context.Provider,
      { value: makeContextValue(signer) },
      children
    );
  Wrapper.displayName = "TestWrapper";
  return Wrapper;
}

/** Minimal fake signer — just needs to be a non-null object for the hook guard. */
const FAKE_SIGNER = {} as Web3ContextValue["signer"];

/** A fake ContractTransactionReceipt with the only field the hook reads: hash */
function fakeReceipt(hash = "0xdeadbeef") {
  return { hash };
}

// ---------------------------------------------------------------------------
// Reset mocks between tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
});

// =============================================================================
// describe: useTransferActions — initial state
// =============================================================================

describe("useTransferActions — initial state", () => {
  it("test_AllStatesAreIdle_OnInitialRender", () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    expect(result.current.requestState.isLoading).toBe(false);
    expect(result.current.requestState.error).toBeNull();
    expect(result.current.requestState.txHash).toBeNull();

    expect(result.current.acceptState.isLoading).toBe(false);
    expect(result.current.acceptState.error).toBeNull();
    expect(result.current.acceptState.txHash).toBeNull();

    expect(result.current.rejectState.isLoading).toBe(false);
    expect(result.current.rejectState.error).toBeNull();
    expect(result.current.rejectState.txHash).toBeNull();
  });

  it("test_ExposesThreeFunctions_OnInitialRender", () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    expect(typeof result.current.requestTransfer).toBe("function");
    expect(typeof result.current.acceptTransfer).toBe("function");
    expect(typeof result.current.rejectTransfer).toBe("function");
  });
});

// =============================================================================
// describe: requestTransfer
// =============================================================================

describe("useTransferActions — requestTransfer", () => {
  it("test_SetsIsLoadingFalse_Initially", () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    expect(result.current.requestState.isLoading).toBe(false);
  });

  it("test_SetsTxHash_OnSuccess", async () => {
    contractMocks.requestTransfer.mockResolvedValueOnce(fakeReceipt("0xaaa"));

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.requestTransfer(BigInt(1), "0xRecipient", BigInt(100));
    });

    expect(result.current.requestState.txHash).toBe("0xaaa");
    expect(result.current.requestState.error).toBeNull();
    expect(result.current.requestState.isLoading).toBe(false);
  });

  it("test_SetsError_WhenContractCallThrows", async () => {
    contractMocks.requestTransfer.mockRejectedValueOnce(
      new Error("NotAuthorized")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.requestTransfer(BigInt(1), "0xRecipient", BigInt(100)).catch(() => {});
    });

    expect(result.current.requestState.error).toBe("NotAuthorized");
    expect(result.current.requestState.txHash).toBeNull();
    expect(result.current.requestState.isLoading).toBe(false);
  });

  it("test_ThrowsError_WhenContractCallFails", async () => {
    contractMocks.requestTransfer.mockRejectedValueOnce(
      new Error("Contract revert")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    let thrown: Error | undefined;
    await act(async () => {
      try {
        await result.current.requestTransfer(BigInt(1), "0xRecipient", BigInt(100));
      } catch (e) {
        thrown = e as Error;
      }
    });

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown?.message).toBe("Contract revert");
  });

  it("test_CallsContractWithCorrectArgs_ForRequestTransfer", async () => {
    contractMocks.requestTransfer.mockResolvedValueOnce(fakeReceipt());

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.requestTransfer(BigInt(7), "0xToAddr", BigInt(500));
    });

    expect(contractMocks.requestTransfer).toHaveBeenCalledWith(
      FAKE_SIGNER,
      BigInt(7),
      "0xToAddr",
      BigInt(500)
    );
  });

  it("test_SetsErrorWalletNotConnected_WhenSignerIsNull", async () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(null),
    });

    let thrown: Error | undefined;
    await act(async () => {
      try {
        await result.current.requestTransfer(BigInt(1), "0xAddr", BigInt(100));
      } catch (e) {
        thrown = e as Error;
      }
    });

    expect(thrown?.message).toBe("Wallet not connected");
    expect(result.current.requestState.error).toBe("Wallet not connected");
  });

  it("test_ParsesUserRejectionError_ForRequestTransfer", async () => {
    contractMocks.requestTransfer.mockRejectedValueOnce(
      new Error("user rejected transaction")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.requestTransfer(BigInt(1), "0xAddr", BigInt(100)).catch(() => {});
    });

    expect(result.current.requestState.error).toBe("Transaction rejected by user");
  });
});

// =============================================================================
// describe: acceptTransfer
// =============================================================================

describe("useTransferActions — acceptTransfer", () => {
  it("test_SetsIsLoadingFalse_Initially", () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    expect(result.current.acceptState.isLoading).toBe(false);
  });

  it("test_SetsTxHash_OnSuccess", async () => {
    contractMocks.acceptTransfer.mockResolvedValueOnce(fakeReceipt("0xbbb"));

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.acceptTransfer(BigInt(42));
    });

    expect(result.current.acceptState.txHash).toBe("0xbbb");
    expect(result.current.acceptState.error).toBeNull();
    expect(result.current.acceptState.isLoading).toBe(false);
  });

  it("test_SetsError_WhenContractCallThrows", async () => {
    contractMocks.acceptTransfer.mockRejectedValueOnce(
      new Error("Transfer already accepted")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.acceptTransfer(BigInt(42)).catch(() => {});
    });

    expect(result.current.acceptState.error).toBe("Transfer already accepted");
    expect(result.current.acceptState.txHash).toBeNull();
  });

  it("test_CallsContractWithCorrectArgs_ForAcceptTransfer", async () => {
    contractMocks.acceptTransfer.mockResolvedValueOnce(fakeReceipt());

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.acceptTransfer(BigInt(99));
    });

    expect(contractMocks.acceptTransfer).toHaveBeenCalledWith(
      FAKE_SIGNER,
      BigInt(99)
    );
  });

  it("test_ThrowsError_WhenContractCallFails", async () => {
    contractMocks.acceptTransfer.mockRejectedValueOnce(
      new Error("Invalid transfer id")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    let thrown: Error | undefined;
    await act(async () => {
      try {
        await result.current.acceptTransfer(BigInt(1));
      } catch (e) {
        thrown = e as Error;
      }
    });

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown?.message).toBe("Invalid transfer id");
  });

  it("test_SetsErrorWalletNotConnected_WhenSignerIsNull", async () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(null),
    });

    let thrown: Error | undefined;
    await act(async () => {
      try {
        await result.current.acceptTransfer(BigInt(1));
      } catch (e) {
        thrown = e as Error;
      }
    });

    expect(thrown?.message).toBe("Wallet not connected");
    expect(result.current.acceptState.error).toBe("Wallet not connected");
  });
});

// =============================================================================
// describe: rejectTransfer
// =============================================================================

describe("useTransferActions — rejectTransfer", () => {
  it("test_SetsIsLoadingFalse_Initially", () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    expect(result.current.rejectState.isLoading).toBe(false);
  });

  it("test_SetsTxHash_OnSuccess", async () => {
    contractMocks.rejectTransfer.mockResolvedValueOnce(fakeReceipt("0xccc"));

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.rejectTransfer(BigInt(15));
    });

    expect(result.current.rejectState.txHash).toBe("0xccc");
    expect(result.current.rejectState.error).toBeNull();
    expect(result.current.rejectState.isLoading).toBe(false);
  });

  it("test_SetsError_WhenContractCallThrows", async () => {
    contractMocks.rejectTransfer.mockRejectedValueOnce(
      new Error("Transfer already rejected")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.rejectTransfer(BigInt(15)).catch(() => {});
    });

    expect(result.current.rejectState.error).toBe("Transfer already rejected");
    expect(result.current.rejectState.txHash).toBeNull();
  });

  it("test_CallsContractWithCorrectArgs_ForRejectTransfer", async () => {
    contractMocks.rejectTransfer.mockResolvedValueOnce(fakeReceipt());

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.rejectTransfer(BigInt(33));
    });

    expect(contractMocks.rejectTransfer).toHaveBeenCalledWith(
      FAKE_SIGNER,
      BigInt(33)
    );
  });

  it("test_ThrowsError_WhenContractCallFails", async () => {
    contractMocks.rejectTransfer.mockRejectedValueOnce(
      new Error("Not the recipient")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    let thrown: Error | undefined;
    await act(async () => {
      try {
        await result.current.rejectTransfer(BigInt(33));
      } catch (e) {
        thrown = e as Error;
      }
    });

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown?.message).toBe("Not the recipient");
  });

  it("test_SetsErrorWalletNotConnected_WhenSignerIsNull", async () => {
    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(null),
    });

    let thrown: Error | undefined;
    await act(async () => {
      try {
        await result.current.rejectTransfer(BigInt(1));
      } catch (e) {
        thrown = e as Error;
      }
    });

    expect(thrown?.message).toBe("Wallet not connected");
    expect(result.current.rejectState.error).toBe("Wallet not connected");
  });

  it("test_ParsesUserRejectionError_ForRejectTransfer", async () => {
    contractMocks.rejectTransfer.mockRejectedValueOnce(
      new Error("User rejected the transaction")
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.rejectTransfer(BigInt(1)).catch(() => {});
    });

    expect(result.current.rejectState.error).toBe("Transaction rejected by user");
  });
});

// =============================================================================
// describe: action isolation — states are independent
// =============================================================================

describe("useTransferActions — state isolation between actions", () => {
  it("test_RequestErrorDoesNotAffectAcceptState", async () => {
    contractMocks.requestTransfer.mockRejectedValueOnce(new Error("request error"));

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.requestTransfer(BigInt(1), "0xAddr", BigInt(100)).catch(() => {});
    });

    expect(result.current.requestState.error).toBe("request error");
    expect(result.current.acceptState.error).toBeNull();
    expect(result.current.rejectState.error).toBeNull();
  });

  it("test_AcceptSuccessDoesNotAffectRequestOrRejectState", async () => {
    contractMocks.acceptTransfer.mockResolvedValueOnce(fakeReceipt("0xsuccesshash"));

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    await act(async () => {
      await result.current.acceptTransfer(BigInt(5));
    });

    expect(result.current.acceptState.txHash).toBe("0xsuccesshash");
    expect(result.current.requestState.txHash).toBeNull();
    expect(result.current.rejectState.txHash).toBeNull();
  });

  it("test_LoadingStateForOneActionDoesNotAffectOthers", async () => {
    // acceptTransfer never resolves — we catch the loading state mid-flight.
    contractMocks.acceptTransfer.mockImplementationOnce(
      () => new Promise(() => {})
    );

    const { result } = renderHook(() => useTransferActions(), {
      wrapper: makeWrapper(FAKE_SIGNER),
    });

    act(() => {
      void result.current.acceptTransfer(BigInt(1));
    });

    await waitFor(() => expect(result.current.acceptState.isLoading).toBe(true));

    expect(result.current.requestState.isLoading).toBe(false);
    expect(result.current.rejectState.isLoading).toBe(false);
  });
});
