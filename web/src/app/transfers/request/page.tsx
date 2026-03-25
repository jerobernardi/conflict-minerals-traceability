"use client";

/**
 * web/src/app/transfers/request/page.tsx
 *
 * Request Transfer page — form to initiate a new material transfer.
 *
 * Render states:
 *   1. Not connected  → ConnectWallet prompt
 *   2. Connected      → RequestTransferForm inside a Card
 *
 * On successful submission the form calls onSuccess → router.push("/transfers").
 */

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { PageHeader } from "@/components/shared/PageHeader";
import { RequestTransferForm } from "@/components/transfers/RequestTransferForm";
import { useWallet } from "@/hooks/useWallet";

export default function RequestTransferPage() {
  const { isConnected } = useWallet();
  const router = useRouter();

  if (!isConnected) {
    return <ConnectWallet />;
  }

  function handleSuccess() {
    router.push("/transfers");
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-6 space-y-6">
      <PageHeader
        title="Request transfer"
        description="Initiate a custody transfer of a material to another actor. The recipient must accept before ownership changes on-chain."
        action={
          <Link
            href="/transfers"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back
          </Link>
        }
      />

      <Card className="p-6">
        <RequestTransferForm onSuccess={handleSuccess} />
      </Card>
    </div>
  );
}
