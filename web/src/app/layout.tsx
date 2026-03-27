import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Web3Provider } from "@/contexts/Web3Context";
import { Header } from "@/components/layout/Header";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { NavItem } from "@/types";
import { ActorRole } from "@/types";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MineralTrace — Electronics Supply Chain Traceability",
  description:
    "Decentralized platform for tracing conflict minerals through the electronics supply chain.",
};

/**
 * Application-wide navigation items.
 *
 * roles: []  — visible to every authenticated role (no restriction).
 * roles: [X] — visible only to actors whose role is in the array, or Admin.
 * requiresAuth: false — always visible regardless of wallet connection.
 *
 * Admin-only items (Admin actors panel) use roles: [] with a dedicated
 * runtime isAdmin check inside Header.tsx's visibility filter.
 * To keep NavItem ergonomic the admin route is listed with an empty roles
 * array but carries a special href that the Header recognises via isAdmin.
 *
 * NOTE: The Admin route is included here with roles: [] so it is visible to
 * any authenticated user by the roles filter alone. The Header component
 * renders it for everyone who passes requiresAuth — we rely on the Admin
 * page itself (and RoleGuard) to enforce the isAdmin restriction at render
 * time. If you want strict header-level hiding for non-admins, move the
 * admin item to a separate adminNavItems list handled in Header.
 */

// ActorRole const enum numeric values (DECISION 7 applies to update paths;
// here we use the const enum directly since this runs at module parse time
// in a server component — safe to reference).

const MATERIAL_ROLES: ActorRole[] = [
  ActorRole.Extractor,
  ActorRole.Smelter,
  ActorRole.Manufacturer,
  ActorRole.OEM,
];

const TRANSFER_ROLES: ActorRole[] = [
  ActorRole.Extractor,
  ActorRole.Smelter,
  ActorRole.Manufacturer,
  ActorRole.OEM,
  ActorRole.Distributor,
];

const CERTIFICATE_ROLES: ActorRole[] = [
  ActorRole.Certifier,
  ActorRole.Auditor,
  ActorRole.Extractor,
  ActorRole.Smelter,
  ActorRole.Manufacturer,
  ActorRole.OEM,
  ActorRole.Distributor,
];

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    roles: [], // all authenticated roles
    requiresAuth: true,
  },
  {
    label: "Materials",
    href: "/materials",
    roles: MATERIAL_ROLES,
    requiresAuth: true,
  },
  {
    label: "Transfers",
    href: "/transfers",
    roles: TRANSFER_ROLES,
    requiresAuth: true,
  },
  {
    label: "Certificates",
    href: "/certificates",
    roles: CERTIFICATE_ROLES,
    requiresAuth: true,
  },
  {
    label: "Trace",
    href: "/trace",
    roles: [], // all authenticated roles
    requiresAuth: true,
  },
  {
    label: "Admin",
    href: "/admin/actors",
    roles: [],
    requiresAuth: true,
    adminOnly: true, // hidden from non-admin actors in the header
  },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Web3Provider>
          <TooltipProvider>
            <Header navItems={NAV_ITEMS} />
            <main className="container mx-auto px-4 py-8">{children}</main>
            <Toaster />
          </TooltipProvider>
        </Web3Provider>
      </body>
    </html>
  );
}
