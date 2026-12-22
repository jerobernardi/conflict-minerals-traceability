"use client";

/**
 * web/src/app/page.tsx
 *
 * Landing page. Renders one of seven states based on wallet connection
 * and on-chain actor registration status.
 *
 * State machine (evaluated top-to-bottom):
 *   STATE 1 — isLoading                  → LoadingSpinner
 *   STATE 2 — Not connected              → Hero + ConnectWallet
 *   STATE 3 — Connected, not registered  → ActorRegistrationForm
 *   STATE 4 — actor.status === 0         → PendingApprovalState
 *             (ActorStatus.Pending — registered, awaiting admin approval)
 *   STATE 5 — actor.status === 1         → redirect to /dashboard
 *             (ActorStatus.Approved — active actor)
 *   STATE 6 — actor.status === 2         → RejectedState
 *             (ActorStatus.Rejected — admin rejected; user may re-register)
 *   STATE 7 — actor.status === 3         → DeactivatedState
 *             (ActorStatus.Canceled — admin deactivated; read-only)
 *
 * ActorStatus numeric mapping (DECISION 7 — const enum erasure):
 *   ActorStatus.Pending  = 0
 *   ActorStatus.Approved = 1
 *   ActorStatus.Rejected = 2
 *   ActorStatus.Canceled = 3
 */

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Shield, Link2, FileCheck } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ActorRegistrationForm } from "@/components/actors/ActorRegistrationForm";
import { PendingApprovalState } from "@/components/actors/PendingApprovalState";
import { RejectedState } from "@/components/actors/RejectedState";
import { DeactivatedState } from "@/components/actors/DeactivatedState";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

// =============================================================================
// Feature cards — shown on the hero (STATE 1)
// =============================================================================

interface FeatureCardData {
  title: string;
  description: string;
  icon: React.ReactNode;
}

function FeatureCard({ title, description, icon }: FeatureCardData) {
  return (
    <Card className="flex-1 min-w-[220px] text-center">
      <CardHeader className="items-center gap-3 pb-2">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          {icon}
        </div>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <CardDescription className="text-xs leading-relaxed">
          {description}
        </CardDescription>
      </CardContent>
    </Card>
  );
}

const FEATURE_CARDS: FeatureCardData[] = [
  {
    title: "Immutable Records",
    description:
      "Every certificate and transfer is anchored on-chain. No party can alter records after the fact.",
    icon: <Shield className="h-6 w-6" aria-hidden="true" />,
  },
  {
    title: "Full Traceability",
    description:
      "Visualize the complete supply chain from mine to OEM assembly with our DAG traceability graph.",
    icon: <Link2 className="h-6 w-6" aria-hidden="true" />,
  },
  {
    title: "Compliance Ready",
    description:
      "Keeps the custody and certificate records that supply chain due diligence rules such as Regulation (EU) 2017/821 ask for.",
    icon: <FileCheck className="h-6 w-6" aria-hidden="true" />,
  },
];

// =============================================================================
// Hero — STATE 1
// =============================================================================

function HeroState() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-12 px-4 py-16">
      {/* Hero heading */}
      <div className="flex flex-col items-center gap-4 text-center max-w-xl">
        <h1 className="text-5xl font-bold tracking-tight">MineralTrace</h1>
        <p className="text-xl font-medium text-muted-foreground">
          Blockchain-powered conflict mineral traceability for the electronics
          supply chain
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-md">
          Since 2021, EU importers of tin, tantalum, tungsten and gold must carry
          out supply chain due diligence under Regulation (EU) 2017/821.
          MineralTrace anchors certificates and custody records on-chain so any
          actor can verify authenticity without trusting a central authority.
        </p>
      </div>

      {/* Wallet connect CTA */}
      <ConnectWallet />

      {/* Feature cards */}
      <div className="flex flex-wrap justify-center gap-4 max-w-3xl">
        {FEATURE_CARDS.map((card) => (
          <FeatureCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// Page component
// =============================================================================

export default function HomePage() {
  const { isConnected } = useWallet();
  const { actor, isLoading, refetch } = useActorRole();
  const router = useRouter();

  // When true, show the ActorRegistrationForm even if actor.status === 2
  // (Rejected). The user clicked "Submit New Registration" on RejectedState,
  // so we surface the form so they can re-register with updated information.
  // Reset to false on successful re-submission (onSuccess calls refetch, which
  // will update actor.status — the state machine then transitions away on its
  // own).
  const [showReregistration, setShowReregistration] = useState(false);

  const handleRequestAgain = useCallback(() => {
    setShowReregistration(true);
  }, []);

  // STATE 5 — Approved: redirect to /dashboard
  // ActorStatus.Approved = 1 (DECISION 7: numeric literal)
  useEffect(() => {
    if (!isLoading && isConnected && actor?.status === 1) {
      router.push("/dashboard");
    }
  }, [isLoading, isConnected, actor, router]);

  // STATE 1 — Loading
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" label="Loading your profile..." />
      </div>
    );
  }

  // STATE 2 — Not connected
  if (!isConnected) {
    return <HeroState />;
  }

  // STATE 3 — Connected, not registered OR re-registering after rejection
  if (actor === null || showReregistration) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-16">
        <ActorRegistrationForm
          onSuccess={() => {
            setShowReregistration(false);
            refetch();
          }}
        />
      </div>
    );
  }

  // Connected and actor exists below here.
  // All branches use actor.status numeric literals per DECISION 7.
  //
  // ActorStatus.Pending  = 0
  // ActorStatus.Approved = 1
  // ActorStatus.Rejected = 2
  // ActorStatus.Canceled = 3

  // STATE 4 — Pending admin approval
  // ActorStatus.Pending = 0
  if (actor.status === 0) {
    return (
      <PendingApprovalState
        actorName={actor.name}
        role={actor.role}
        onRefresh={refetch}
      />
    );
  }

  // STATE 5 — Approved (redirect in progress, show spinner while useEffect fires)
  // ActorStatus.Approved = 1
  if (actor.status === 1) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" label="Redirecting to dashboard..." />
      </div>
    );
  }

  // STATE 6 — Rejected by admin; user may submit a new registration
  // ActorStatus.Rejected = 2
  if (actor.status === 2) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-16">
        <RejectedState onRequestAgain={handleRequestAgain} />
      </div>
    );
  }

  // STATE 7 — Account canceled (deactivated) by admin; read-only
  // ActorStatus.Canceled = 3
  if (actor.status === 3) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-16">
        <DeactivatedState />
      </div>
    );
  }

  // Fallback — unknown status; should not be reachable with a valid contract.
  // Render the loading spinner rather than a blank page.
  return (
    <div className="flex min-h-screen items-center justify-center">
      <LoadingSpinner size="lg" label="Loading your profile..." />
    </div>
  );
}
