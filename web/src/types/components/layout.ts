/**
 * web/src/types/components/layout.ts
 *
 * Prop interfaces for layout and navigation components.
 * Re-exported from "@/types" via index.ts.
 */

import type { ActorRole } from "@/types";
import type { ReactNode } from "react";

export interface NavItem {
  /** Display label shown in the navigation bar */
  label: string;
  /** Next.js route path, e.g. "/dashboard" */
  href: string;
  /**
   * Actor roles that can see this nav item.
   * An empty array means the item is visible to all authenticated roles.
   * Items with requiresAuth=false are always visible regardless of this field.
   */
  roles: ActorRole[];
  /** When true the item is hidden if the wallet is not connected */
  requiresAuth: boolean;
  /** When true the item is only shown to admin actors (isAdmin === true) */
  adminOnly?: boolean;
}

export interface HeaderProps {
  navItems: NavItem[];
}

export interface RoleGuardProps {
  /**
   * Actor roles permitted to view the wrapped content.
   * An empty array means any authenticated role is permitted.
   */
  allowedRoles: ActorRole[];
  /**
   * When true, a disconnected wallet renders the fallback (or ConnectWallet).
   * Defaults to true.
   */
  requiresAuth?: boolean;
  /**
   * Custom fallback rendered instead of the default access-denied card or
   * ConnectWallet component.
   */
  fallback?: ReactNode;
  children: ReactNode;
}
