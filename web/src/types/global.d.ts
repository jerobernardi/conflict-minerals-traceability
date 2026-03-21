/**
 * web/src/types/global.d.ts
 *
 * Augments the global Window interface with the MetaMask ethereum provider
 * injected by the browser extension.
 *
 * This file is a .d.ts declaration file — it is automatically picked up by
 * TypeScript without any explicit import. Do NOT add runtime code here.
 *
 * The ethereum property is typed as EIP-1193 Provider plus the event listener
 * methods MetaMask exposes for accountsChanged / chainChanged events.
 */

import type { ethers } from "ethers";

declare global {
  interface Window {
    ethereum?: ethers.Eip1193Provider & {
      on: (event: string, handler: (...args: unknown[]) => void) => void;
      removeListener: (
        event: string,
        handler: (...args: unknown[]) => void
      ) => void;
    };
  }
}

export {};
