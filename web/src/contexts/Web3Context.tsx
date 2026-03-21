"use client";

/**
 * web/src/contexts/Web3Context.tsx
 *
 * Single source of wallet state for the entire application.
 * All wallet interaction flows through here. No component ever touches
 * window.ethereum directly.
 *
 * Exposes: Web3Context (the React context) and Web3Provider (the wrapper).
 * Components consume wallet state via useWallet() — never via direct context import.
 */

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { ethers } from "ethers";
import type { Web3ContextValue } from "@/types";
import { CONTRACT_CONFIG } from "@/contracts/config";

// =============================================================================
// Context
// =============================================================================

export const Web3Context = createContext<Web3ContextValue | null>(null);

// =============================================================================
// Provider
// =============================================================================

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // disconnect — clears all state
  // ---------------------------------------------------------------------------

  const disconnect = useCallback(() => {
    setProvider(null);
    setSigner(null);
    setAddress(null);
    setChainId(null);
    setIsConnected(false);
    setIsConnecting(false);
    setError(null);
    localStorage.removeItem("lastConnectedAddress");
  }, []);

  // ---------------------------------------------------------------------------
  // connect — requests accounts and wires up ethers v6 provider + signer
  // ---------------------------------------------------------------------------

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setError(
        "MetaMask is not installed. Please install it to continue."
      );
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      const browserProvider = new ethers.BrowserProvider(window.ethereum);

      // Request account access — MetaMask prompts the user if not already authorized
      await browserProvider.send("eth_requestAccounts", []);

      const resolvedSigner = await browserProvider.getSigner();
      const resolvedAddress = await resolvedSigner.getAddress();
      const network = await browserProvider.getNetwork();
      const resolvedChainId = Number(network.chainId);

      if (resolvedChainId !== CONTRACT_CONFIG.chainId) {
        setError(
          "Wrong network. Please switch to the correct network in MetaMask."
        );
        return;
      }

      setProvider(browserProvider);
      setSigner(resolvedSigner);
      setAddress(resolvedAddress);
      setChainId(resolvedChainId);
      setIsConnected(true);
      setError(null);

      localStorage.setItem("lastConnectedAddress", resolvedAddress);
    } catch (err) {
      // Map MetaMask rejection and other ethers errors to readable messages
      if (err instanceof Error) {
        // User denied the connection request
        if (
          err.message.includes("user rejected") ||
          err.message.includes("User denied")
        ) {
          setError("Connection request was rejected. Please try again.");
        } else {
          setError(err.message);
        }
      } else {
        setError("Failed to connect wallet. Please try again.");
      }
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Auto-reconnect on mount — silent, never crashes the app
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const lastAddress = localStorage.getItem("lastConnectedAddress");
    if (lastAddress && window.ethereum) {
      connect().catch(() => {
        // Silent failure — user may have locked MetaMask or revoked permissions
        localStorage.removeItem("lastConnectedAddress");
      });
    }
    // connect is stable (wrapped in useCallback with no deps that change)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------------------
  // MetaMask event listeners — attach once, clean up on unmount
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (...args: unknown[]) => {
      const accounts = (args[0] ?? []) as string[];
      if (accounts.length === 0) {
        // User disconnected all accounts in MetaMask
        disconnect();
      } else if (accounts[0] !== address) {
        // User switched to a different account — refresh connection state
        connect().catch(() => {
          disconnect();
        });
      }
    };

    const handleChainChanged: (...args: unknown[]) => void = () => {
      // MetaMask recommends a full page reload on chain change.
      // We handle it gracefully by re-running connect() so the UI updates
      // without forcing the user to reload.
      connect().catch(() => {
        disconnect();
      });
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum?.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener("chainChanged", handleChainChanged);
    };
  }, [address, connect, disconnect]);

  // ---------------------------------------------------------------------------
  // Context value
  // ---------------------------------------------------------------------------

  const value: Web3ContextValue = {
    provider,
    signer,
    address,
    chainId,
    isConnected,
    isConnecting,
    error,
    connect,
    disconnect,
  };

  return (
    <Web3Context.Provider value={value}>
      {children}
    </Web3Context.Provider>
  );
}

// ---------------------------------------------------------------------------
// Internal hook — used only within this file for the export below.
// Components should import useWallet() from "@/hooks/useWallet", not this.
// ---------------------------------------------------------------------------

export function useWeb3Context(): Web3ContextValue {
  const ctx = useContext(Web3Context);
  if (!ctx) {
    throw new Error("useWeb3Context must be used within a Web3Provider");
  }
  return ctx;
}
