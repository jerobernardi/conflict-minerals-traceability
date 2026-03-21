"use client";

/**
 * web/src/hooks/useWallet.ts
 *
 * Thin consumer of Web3Context.
 * This is what every component imports for wallet state.
 * Components never import Web3Context directly.
 */

import { useContext } from "react";
import { Web3Context } from "@/contexts/Web3Context";
import type { Web3ContextValue } from "@/types";

export function useWallet(): Web3ContextValue {
  const context = useContext(Web3Context);
  if (!context) {
    throw new Error("useWallet must be used within a Web3Provider");
  }
  return context;
}
