/**
 * web/src/components/dashboard/QuickActions.test.tsx
 *
 * Tests for the QuickActions component.
 *
 * ActorRole numeric literals (DECISION 7 — const enums inlined at build time):
 *   1 = Extractor, 2 = Smelter, 3 = Manufacturer, 4 = OEM,
 *   5 = Distributor, 6 = Certifier, 8 = Admin sentinel
 *
 * next/link is mocked globally in vitest.setup.ts via next/navigation,
 * but the Link component itself is not — it renders an <a> tag in jsdom.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { QuickActions } from "./QuickActions";

describe("QuickActions", () => {
  // -------------------------------------------------------------------------
  // Extractor (role=1)
  // -------------------------------------------------------------------------

  it("renders 'Create Mineral Batch' link pointing to /materials/create for Extractor (role=1)", () => {
    render(<QuickActions role={1} isAdmin={false} />);

    const link = screen.getByRole("link", { name: "Create Mineral Batch" });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/materials/create");
  });

  // -------------------------------------------------------------------------
  // Smelter (role=2)
  // -------------------------------------------------------------------------

  it("renders both 'View Incoming Transfers' and 'Create Refined Lot' links for Smelter (role=2)", () => {
    render(<QuickActions role={2} isAdmin={false} />);

    const transferLink = screen.getByRole("link", {
      name: "View Incoming Transfers",
    });
    expect(transferLink).toBeInTheDocument();
    expect(transferLink).toHaveAttribute("href", "/transfers");

    const lotLink = screen.getByRole("link", { name: "Create Refined Lot" });
    expect(lotLink).toBeInTheDocument();
    expect(lotLink).toHaveAttribute("href", "/materials/create");
  });

  // -------------------------------------------------------------------------
  // Manufacturer (role=3)
  // -------------------------------------------------------------------------

  it("renders 'View Incoming Transfers' link for Manufacturer (role=3)", () => {
    render(<QuickActions role={3} isAdmin={false} />);

    const link = screen.getByRole("link", { name: "View Incoming Transfers" });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/transfers");
  });

  // -------------------------------------------------------------------------
  // OEM (role=4)
  // -------------------------------------------------------------------------

  it("renders 'View Incoming Transfers' link for OEM (role=4)", () => {
    render(<QuickActions role={4} isAdmin={false} />);

    const link = screen.getByRole("link", { name: "View Incoming Transfers" });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/transfers");
  });

  // -------------------------------------------------------------------------
  // Certifier (role=6)
  // -------------------------------------------------------------------------

  it("renders 'Issue Certificate' link for Certifier (role=6)", () => {
    render(<QuickActions role={6} isAdmin={false} />);

    const link = screen.getByRole("link", { name: "Issue Certificate" });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/certificates/issue");
  });

  // -------------------------------------------------------------------------
  // Admin (isAdmin=true)
  // -------------------------------------------------------------------------

  it("renders 'Manage Actors' link pointing to /admin/actors when isAdmin is true regardless of role", () => {
    render(<QuickActions role={1} isAdmin={true} />);

    const link = screen.getByRole("link", { name: "Manage Actors" });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/admin/actors");

    // Should NOT show the Extractor action because isAdmin overrides the role
    expect(
      screen.queryByRole("link", { name: "Create Mineral Batch" })
    ).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Distributor (role=5) — no configured actions
  // -------------------------------------------------------------------------

  it("renders nothing for Distributor (role=5) which has no configured actions", () => {
    const { container } = render(<QuickActions role={5} isAdmin={false} />);

    // No links should be present
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    // Container should be effectively empty (null return → no DOM output)
    expect(container.firstChild).toBeNull();
  });

  // -------------------------------------------------------------------------
  // All rendered items are anchor (Link) elements
  // -------------------------------------------------------------------------

  it("all rendered action items are link elements with href attributes", () => {
    render(<QuickActions role={2} isAdmin={false} />);

    const links = screen.getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);

    links.forEach((link) => {
      expect(link.tagName).toBe("A");
      expect(link).toHaveAttribute("href");
    });
  });
});
