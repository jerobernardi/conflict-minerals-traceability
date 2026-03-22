"use client";

/**
 * web/src/components/shared/ConnectWallet.tsx
 *
 * Full-page call-to-action card for wallet connection.
 * Shown on the landing page when the user is not yet connected.
 * This is NOT the header button — it is the centered hero prompt.
 */

import { Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useWallet } from "@/hooks/useWallet";

/** Inline SVG placeholder for the MetaMask fox icon */
function MetaMaskIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-16 w-16"
      aria-hidden="true"
    >
      {/* Simplified fox silhouette — placeholder for the real MetaMask SVG */}
      <rect width="40" height="40" rx="8" fill="#F6851B" />
      <text
        x="50%"
        y="54%"
        dominantBaseline="middle"
        textAnchor="middle"
        fontSize="22"
        fill="white"
        fontWeight="bold"
      >
        M
      </text>
    </svg>
  );
}

export function ConnectWallet() {
  const { isConnecting, error, connect } = useWallet();

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md p-8 flex flex-col items-center gap-6 text-center shadow-lg">
        <MetaMaskIcon />

        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">
            Connect your wallet
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Connect MetaMask to access the MineralTrace platform and trace
            conflict minerals through the supply chain.
          </p>
        </div>

        <Button
          onClick={() => void connect()}
          disabled={isConnecting}
          size="lg"
          className="w-full"
        >
          {isConnecting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Connecting…
            </>
          ) : (
            "Connect MetaMask"
          )}
        </Button>

        {error && (
          <Alert variant="destructive" className="text-left w-full">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </Card>
    </div>
  );
}
