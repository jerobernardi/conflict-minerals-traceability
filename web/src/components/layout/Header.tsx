"use client";

/**
 * web/src/components/layout/Header.tsx
 *
 * Top navigation bar for the MineralTrace platform.
 * Renders role-conditional nav links and wallet connection controls.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gem, Loader2, ChevronDown, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useWallet } from "@/hooks/useWallet";
import { useActorRole } from "@/hooks/useActorRole";
import { ActorRole, ActorRoleLabel } from "@/types";
import type { HeaderProps, NavItem } from "@/types";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function truncateAddress(address: string): string {
  return address.slice(0, 6) + "..." + address.slice(-4);
}

/**
 * Tailwind className overrides for each role badge.
 * Badge component only ships default/secondary/destructive/outline variants,
 * so we apply colour classes directly.
 */
const ROLE_BADGE_CLASS: Record<ActorRole, string> = {
  // ActorRole.None = 0
  [0]: "bg-slate-100 text-slate-700 border-slate-200",
  // ActorRole.Extractor = 1
  [1]: "bg-blue-100 text-blue-700 border-blue-200",
  // ActorRole.Smelter = 2
  [2]: "bg-orange-100 text-orange-700 border-orange-200",
  // ActorRole.Manufacturer = 3
  [3]: "bg-purple-100 text-purple-700 border-purple-200",
  // ActorRole.OEM = 4
  [4]: "bg-green-100 text-green-700 border-green-200",
  // ActorRole.Distributor = 5
  [5]: "bg-yellow-100 text-yellow-700 border-yellow-200",
  // ActorRole.Certifier = 6
  [6]: "bg-red-100 text-red-700 border-red-200",
  // ActorRole.Auditor = 7
  [7]: "bg-pink-100 text-pink-700 border-pink-200",
};

const ADMIN_BADGE_CLASS = "bg-slate-200 text-slate-800 border-slate-300";

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function RoleBadge({
  role,
  isAdmin,
}: {
  role: ActorRole;
  isAdmin: boolean;
}) {
  if (isAdmin) {
    return (
      <Badge
        variant="outline"
        className={cn(ADMIN_BADGE_CLASS, "ml-2 text-xs font-semibold")}
      >
        Admin
      </Badge>
    );
  }
  if (role === ActorRole.None) return null;
  return (
    <Badge
      variant="outline"
      className={cn(
        ROLE_BADGE_CLASS[role as keyof typeof ROLE_BADGE_CLASS],
        "ml-2 text-xs font-semibold"
      )}
    >
      {ActorRoleLabel[role]}
    </Badge>
  );
}

function WalletButton() {
  const { address, isConnected, isConnecting, connect, disconnect } =
    useWallet();
  const { role, isAdmin } = useActorRole();

  if (isConnecting) {
    return (
      <Button variant="outline" disabled>
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Connecting…
      </Button>
    );
  }

  if (!isConnected || !address) {
    return (
      <Button onClick={() => void connect()} variant="default">
        Connect Wallet
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="font-mono text-sm">{truncateAddress(address)}</span>
        <RoleBadge role={role} isAdmin={isAdmin} />
        <ChevronDown className="ml-1 h-4 w-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={disconnect}
          className="cursor-pointer"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ---------------------------------------------------------------------------
// Nav link rendering
// ---------------------------------------------------------------------------

function NavLink({
  item,
  isActive,
}: {
  item: NavItem;
  isActive: boolean;
}) {
  return (
    <Link
      href={item.href}
      className={cn(
        "text-sm font-medium transition-colors hover:text-foreground",
        isActive
          ? "text-foreground underline underline-offset-4"
          : "text-muted-foreground"
      )}
    >
      {item.label}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

export function Header({ navItems }: HeaderProps) {
  const pathname = usePathname();
  const { isConnected } = useWallet();
  const { role, isAdmin } = useActorRole();

  const visibleItems = navItems.filter((item) => {
    // Items requiring auth are hidden when wallet is disconnected
    if (item.requiresAuth && !isConnected) return false;
    // Admin-only items are hidden from non-admin actors
    if (item.adminOnly && !isAdmin) return false;
    // Items with no role restriction are visible to any authenticated user
    if (item.roles.length === 0) return true;
    // Role-restricted items: check current role
    return item.roles.includes(role) || isAdmin;
  });

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        {/* Left — brand */}
        <Link
          href="/"
          className="flex items-center gap-2 font-bold text-lg tracking-tight"
        >
          <Gem className="h-5 w-5 text-primary" />
          MineralTrace
        </Link>

        {/* Center — nav links */}
        {visibleItems.length > 0 && (
          <nav className="hidden md:flex items-center gap-6">
            {visibleItems.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                isActive={
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href)
                }
              />
            ))}
          </nav>
        )}

        {/* Right — wallet */}
        <div className="flex items-center">
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
