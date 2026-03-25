"use client";

/**
 * web/src/app/transfers/page.tsx
 *
 * Transfers page — two-tab layout: Inbox (incoming) | Sent (outgoing).
 *
 * Render states:
 *   1. Not connected         → ConnectWallet prompt
 *   2. Transfers loading     → skeleton
 *   3. Connected             → tab panel with InboxTable / OutgoingTable
 *
 * Accept / Reject actions call useTransferActions and refetch on completion.
 */

import { useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw, ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorAlert } from "@/components/shared/ErrorAlert";
import { InboxTable } from "@/components/transfers/InboxTable";
import { OutgoingTable } from "@/components/transfers/OutgoingTable";
import { useWallet } from "@/hooks/useWallet";
import { useTransfers } from "@/hooks/useTransfers";
import { useTransferActions } from "@/hooks/useTransferActions";

// ---------------------------------------------------------------------------
// Tab type
// ---------------------------------------------------------------------------

type ActiveTab = "inbox" | "sent";

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function TransfersPageSkeleton() {
  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-9 w-20 rounded-md" />
        <Skeleton className="h-9 w-20 rounded-md" />
      </div>
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page content
// ---------------------------------------------------------------------------

interface TransfersContentProps {
  address: string;
}

function TransfersContent({ address }: TransfersContentProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("inbox");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const { incoming, outgoing, isLoading, error, refetch } =
    useTransfers(address);

  const { acceptTransfer, rejectTransfer } = useTransferActions();

  async function handleAccept(id: string) {
    setPendingId(id);
    try {
      await acceptTransfer(BigInt(id));
      toast.success("Transfer accepted");
      refetch();
    } catch {
      toast.error("Accept failed");
    } finally {
      setPendingId(null);
    }
  }

  async function handleReject(id: string) {
    setPendingId(id);
    try {
      await rejectTransfer(BigInt(id));
      toast.success("Transfer rejected");
      refetch();
    } catch {
      toast.error("Reject failed");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      <PageHeader
        title="Transfers"
        description="Manage incoming and outgoing material custody transfers."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="ml-2 hidden sm:inline">Refresh</span>
            </Button>
            <Link
              href="/transfers/request"
              className={cn(buttonVariants({ variant: "default", size: "default" }))}
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Request transfer
            </Link>
          </div>
        }
      />

      {error && (
        <ErrorAlert
          title="Failed to load transfers"
          message={error}
          onRetry={refetch}
        />
      )}

      {/* Tab bar */}
      <div className="flex gap-1 rounded-lg border border-border bg-muted/40 p-1 w-fit">
        <button
          onClick={() => setActiveTab("inbox")}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === "inbox"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          Inbox
          {incoming.length > 0 && (
            <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
              {incoming.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("sent")}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            activeTab === "sent"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Sent
        </button>
      </div>

      {/* Tab panels */}
      {activeTab === "inbox" ? (
        <InboxTable
          transfers={incoming}
          onAccept={handleAccept}
          onReject={handleReject}
          pendingId={pendingId}
        />
      ) : (
        <OutgoingTable transfers={outgoing} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page export
// ---------------------------------------------------------------------------

export default function TransfersPage() {
  const { address, isConnected } = useWallet();

  if (!isConnected) {
    return <ConnectWallet />;
  }

  if (!address) {
    return <TransfersPageSkeleton />;
  }

  return <TransfersContent address={address} />;
}
