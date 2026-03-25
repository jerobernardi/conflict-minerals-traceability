"use client";

/**
 * web/src/components/dashboard/QuickActions.tsx
 *
 * Role-aware quick action buttons rendered as Next.js Links.
 * Renders nothing when the role has no configured actions.
 *
 * ActorRole numeric literals (DECISION 7 — const enums inlined at build time):
 *   1 = Extractor, 2 = Smelter, 3 = Manufacturer, 4 = OEM,
 *   6 = Certifier, 8 = Admin sentinel
 */

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import type { QuickActionsProps } from "@/types";

interface ActionDef {
  label: string;
  href: string;
}

/**
 * Maps role numbers to their quick-action buttons.
 * Uses numeric literals per DECISION 7 — const enum values erased at runtime.
 *   1 = Extractor, 2 = Smelter, 3 = Manufacturer, 4 = OEM,
 *   6 = Certifier, 8 = Admin sentinel
 */
const ACTIONS_BY_ROLE: Record<number, ActionDef[]> = {
  1: [{ label: "Create Mineral Batch", href: "/materials/create" }],
  2: [
    { label: "View Incoming Transfers", href: "/transfers" },
    { label: "Create Refined Lot", href: "/materials/create" },
  ],
  3: [{ label: "View Incoming Transfers", href: "/transfers" }],
  4: [{ label: "View Incoming Transfers", href: "/transfers" }],
  6: [{ label: "Issue Certificate", href: "/certificates/issue" }],
  8: [{ label: "Manage Actors", href: "/admin/actors" }],
};

export function QuickActions({ role, isAdmin }: QuickActionsProps) {
  const effectiveRole = isAdmin ? 8 : role;
  const actions = ACTIONS_BY_ROLE[effectiveRole];

  if (!actions || actions.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => (
        <Link
          key={action.href}
          href={action.href}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {action.label}
        </Link>
      ))}
    </div>
  );
}
