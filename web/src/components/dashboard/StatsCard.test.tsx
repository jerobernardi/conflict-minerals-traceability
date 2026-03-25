/**
 * web/src/components/dashboard/StatsCard.test.tsx
 *
 * Tests for the StatsCard component.
 *
 * StatsCard renders a Skeleton when isLoading=true.
 * When isLoading=false it renders the label, a locale-formatted value,
 * or "—" (em dash) when value is undefined.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Package } from "lucide-react";
import { StatsCard } from "./StatsCard";

describe("StatsCard", () => {
  // -------------------------------------------------------------------------
  // Loading state
  // -------------------------------------------------------------------------

  it("renders skeleton elements and hides label and value text when isLoading is true", () => {
    const { container } = render(
      <StatsCard
        label="Materials Created"
        value={42}
        icon={Package}
        isLoading={true}
      />
    );

    // Shadcn Skeleton elements are present (data-slot="skeleton")
    const skeletons = container.querySelectorAll("[data-slot='skeleton']");
    expect(skeletons.length).toBeGreaterThan(0);

    // Neither label nor value should be in the document
    expect(screen.queryByText("Materials Created")).not.toBeInTheDocument();
    expect(screen.queryByText("42")).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Loaded state — defined value
  // -------------------------------------------------------------------------

  it("renders the label and formatted value when isLoading is false and value is 42", () => {
    render(
      <StatsCard
        label="Materials Created"
        value={42}
        icon={Package}
        isLoading={false}
      />
    );

    expect(screen.getByText("Materials Created")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Loaded state — undefined value renders em dash
  // -------------------------------------------------------------------------

  it("renders em dash and not '0' when isLoading is false and value is undefined", () => {
    render(
      <StatsCard
        label="Certificates Issued"
        value={undefined}
        icon={Package}
        isLoading={false}
      />
    );

    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
    expect(screen.getByText("Certificates Issued")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Loaded state — locale formatting
  // -------------------------------------------------------------------------

  it("renders 1,500 (locale formatted) when value is 1500", () => {
    render(
      <StatsCard
        label="Active Materials"
        value={1500}
        icon={Package}
        isLoading={false}
      />
    );

    expect(screen.getByText("1,500")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Icon rendering
  // -------------------------------------------------------------------------

  it("renders an aria-hidden icon element", () => {
    const { container } = render(
      <StatsCard
        label="Transfers Pending"
        value={7}
        icon={Package}
        isLoading={false}
      />
    );

    // The icon has aria-hidden="true"
    const hiddenElements = container.querySelectorAll("[aria-hidden='true']");
    expect(hiddenElements.length).toBeGreaterThan(0);
  });
});
