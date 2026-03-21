/**
 * web/src/__tests__/hooks/useWallet.test.ts
 *
 * Unit tests for web/src/hooks/useWallet.ts.
 *
 * Strategy:
 *  - useWallet() is a thin wrapper around useContext(Web3Context).
 *  - Tests that need a valid context use React.createElement to build a
 *    Web3Context.Provider wrapper that injects a controlled mock value.
 *  - The "outside provider" test renders without any wrapper so the context
 *    returns null, triggering the guard throw.
 */

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useWallet } from "@/hooks/useWallet";
import { Web3Context } from "@/contexts/Web3Context";
import type { Web3ContextValue } from "@/types";

// ---------------------------------------------------------------------------
// Shared mock context value — represents a fully-disconnected wallet state.
// All fields from Web3ContextValue are present so TypeScript is satisfied.
// ---------------------------------------------------------------------------

const mockContextValue: Web3ContextValue = {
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

// ---------------------------------------------------------------------------
// Wrapper factory — wraps children inside a controlled Web3Context.Provider.
// Using React.createElement avoids JSX in a .ts file.
// ---------------------------------------------------------------------------

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(Web3Context.Provider, { value: mockContextValue }, children);

// =============================================================================
// describe: useWallet
// =============================================================================

describe("useWallet", () => {
  it("should return context value when inside Web3Provider", () => {
    const { result } = renderHook(() => useWallet(), { wrapper });

    expect(result.current.provider).toBeNull();
    expect(result.current.signer).toBeNull();
    expect(result.current.address).toBeNull();
    expect(result.current.chainId).toBeNull();
    expect(result.current.isConnected).toBe(false);
    expect(result.current.isConnecting).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("should throw error when used outside Web3Provider", () => {
    // Suppress the console.error React normally prints for thrown errors in
    // renderHook so the test output stays clean.
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => {
      renderHook(() => useWallet());
    }).toThrow("useWallet must be used within a Web3Provider");

    consoleError.mockRestore();
  });

  it("should expose connect function", () => {
    const { result } = renderHook(() => useWallet(), { wrapper });

    expect(typeof result.current.connect).toBe("function");
  });

  it("should expose disconnect function", () => {
    const { result } = renderHook(() => useWallet(), { wrapper });

    expect(typeof result.current.disconnect).toBe("function");
  });

  it("should return isConnected false by default", () => {
    const { result } = renderHook(() => useWallet(), { wrapper });

    expect(result.current.isConnected).toBe(false);
  });

  it("should return the exact same connect reference provided by the context", () => {
    const { result } = renderHook(() => useWallet(), { wrapper });

    // The function reference must be identity-equal to the one in mockContextValue,
    // confirming no wrapping or transformation occurs in useWallet.
    expect(result.current.connect).toBe(mockContextValue.connect);
  });

  it("should return the exact same disconnect reference provided by the context", () => {
    const { result } = renderHook(() => useWallet(), { wrapper });

    expect(result.current.disconnect).toBe(mockContextValue.disconnect);
  });

  it("should reflect isConnected true when context provides it", () => {
    const connectedValue: Web3ContextValue = {
      ...mockContextValue,
      isConnected: true,
      address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      chainId: 31337,
    };

    const connectedWrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(Web3Context.Provider, { value: connectedValue }, children);

    const { result } = renderHook(() => useWallet(), { wrapper: connectedWrapper });

    expect(result.current.isConnected).toBe(true);
    expect(result.current.address).toBe("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
    expect(result.current.chainId).toBe(31337);
  });

  it("should reflect error message when context provides one", () => {
    const errorValue: Web3ContextValue = {
      ...mockContextValue,
      error: "MetaMask is not installed. Please install it to continue.",
    };

    const errorWrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(Web3Context.Provider, { value: errorValue }, children);

    const { result } = renderHook(() => useWallet(), { wrapper: errorWrapper });

    expect(result.current.error).toBe(
      "MetaMask is not installed. Please install it to continue."
    );
  });

  it("should reflect isConnecting true when context provides it", () => {
    const connectingValue: Web3ContextValue = {
      ...mockContextValue,
      isConnecting: true,
    };

    const connectingWrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(Web3Context.Provider, { value: connectingValue }, children);

    const { result } = renderHook(() => useWallet(), { wrapper: connectingWrapper });

    expect(result.current.isConnecting).toBe(true);
  });
});
