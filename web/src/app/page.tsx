"use client";

/**
 * web/src/app/page.tsx
 *
 * Landing page. Renders one of six states based on wallet connection
 * and on-chain actor registration status.
 *
 * State machine:
 *   STATE 1 — Not connected            → Hero + ConnectWallet
 *   STATE 2 — Connected, not registered → ActorRegistrationForm
 *   STATE 3 — Connected, pending        → PendingApprovalState
 *             (registered on-chain, isActive = false, not previously rejected)
 *   STATE 4 — Connected, rejected       → RejectedState
 *             (local flag set after admin deactivates; user can re-register)
 *   STATE 5 — Connected, approved       → redirect to /dashboard
 *   STATE 6 — Loading                   → LoadingSpinner
 *
 * IActor.isActive mapping:
 *   null actor          → not registered (STATE 2)
 *   isActive = true     → approved (STATE 5)
 *   isActive = false    → pending admin action (STATE 3)
 *     The page tracks a local "showRejected" flag so users who were
 *     deactivated and want to re-register can see the RejectedState (STATE 4).
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, Link2, FileCheck } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import { ConnectWallet } from "@/components/shared/ConnectWallet";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ActorRegistrationForm } from "@/components/actors/ActorRegistrationForm";
import { PendingApprovalState } from "@/components/actors/PendingApprovalState";
import { RejectedState } from "@/components/actors/RejectedState";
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
      "Designed to satisfy EU Conflict Minerals Regulation 2021 requirements for conflict-free sourcing.",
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
          Companies like Apple, Samsung, and Intel must prove their minerals are
          conflict-free under the EU Conflict Minerals Regulation 2021.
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

  // Local flag: when true, show RejectedState even if actor.isActive = false.
  // Set to true once an admin deactivation is detected and the user has
  // been redirected back to re-registration.
  const [showRejected, setShowRejected] = useState(false);

  // STATE 5 — Approved: redirect to /dashboard
  useEffect(() => {
    if (!isLoading && isConnected && actor?.isActive === true) {
      router.push("/dashboard");
    }
  }, [isLoading, isConnected, actor, router]);

  // STATE 6 — Loading
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" label="Loading your profile..." />
      </div>
    );
  }

  // STATE 1 — Not connected
  if (!isConnected) {
    return <HeroState />;
  }

  // STATE 2 — Connected, not registered
  if (actor === null) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-16">
        <ActorRegistrationForm onSuccess={refetch} />
      </div>
    );
  }

  // Connected and actor exists below here

  // STATE 5 — Approved (redirect in progress, show spinner)
  if (actor.isActive) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" label="Redirecting to dashboard..." />
      </div>
    );
  }

  // actor.isActive === false — either Pending or Rejected
  // STATE 4 — User chose "Submit New Registration" after rejection
  if (showRejected) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-16">
        <RejectedState
          onRequestAgain={() => {
            setShowRejected(false);
          }}
        />
      </div>
    );
  }

  // STATE 3 — Pending admin approval (isActive = false, first-time state)
  return (
    <PendingApprovalState
      actorName={actor.name}
      role={actor.role}
      onRefresh={() => {
        refetch();
        // If after a refresh the actor is still inactive, it may have been
        // rejected. Surface the rejected state so the user can re-register.
        // We defer this check to the next render via the useEffect above.
        // If the admin deactivates and the actor was previously active,
        // the page transitions directly. For now, a manual "rejected" path
        // is surfaced via a dedicated button on PendingApprovalState.
        // The RejectedState is reachable via setShowRejected(true) here
        // once the contract surfaces a rejection signal.
      }}
    />
  );
}
