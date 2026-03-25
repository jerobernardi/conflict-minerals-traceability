/**
 * web/src/components/admin/__tests__/AdminStats.test.tsx
 *
 * Tests for the AdminStats component — purely presentational.
 * No mocks required: the component accepts only plain numeric props and
 * renders four StatCard elements.
 *
 * Note: the "Rejected / Canceled" card displays (rejected + canceled) summed,
 * so that is what we assert on.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AdminStats } from "@/components/admin/AdminStats";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("AdminStats", () => {
  it("should render total actors count", () => {
    render(
      <AdminStats total={42} pending={5} approved={30} rejected={4} canceled={3} />
    );
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("Total Actors")).toBeInTheDocument();
  });

  it("should render pending count", () => {
    render(
      <AdminStats total={10} pending={3} approved={5} rejected={1} canceled={1} />
    );
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Pending Review")).toBeInTheDocument();
  });

  it("should render approved count", () => {
    render(
      <AdminStats total={10} pending={3} approved={5} rejected={1} canceled={1} />
    );
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
  });

  it("should render rejected count combined with canceled count", () => {
    render(
      <AdminStats total={10} pending={3} approved={5} rejected={2} canceled={0} />
    );
    // The card sums rejected + canceled
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Rejected / Canceled")).toBeInTheDocument();
  });

  it("should sum rejected and canceled into one count", () => {
    render(
      <AdminStats total={10} pending={2} approved={4} rejected={2} canceled={2} />
    );
    // rejected(2) + canceled(2) = 4
    const allFours = screen.getAllByText("4");
    // At least one "4" should be rendered (the approved count is also 4 in this fixture,
    // so we check the label specifically)
    expect(screen.getByText("Rejected / Canceled")).toBeInTheDocument();
    // Both "4" values should appear in the document — approved=4 and rejected+canceled=4
    expect(allFours.length).toBeGreaterThanOrEqual(2);
  });

  it("should show zero counts when all are zero", () => {
    render(
      <AdminStats total={0} pending={0} approved={0} rejected={0} canceled={0} />
    );
    // All four stat cards display 0
    const zeros = screen.getAllByText("0");
    expect(zeros.length).toBe(4);
    // Labels still present
    expect(screen.getByText("Total Actors")).toBeInTheDocument();
    expect(screen.getByText("Pending Review")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText("Rejected / Canceled")).toBeInTheDocument();
  });

  it("should render all four stat cards", () => {
    // Use distinct values so each count appears exactly once
    render(
      <AdminStats total={100} pending={10} approved={80} rejected={6} canceled={2} />
    );
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("80")).toBeInTheDocument();
    // rejected(6) + canceled(2) = 8 — distinct from all other values
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("Rejected / Canceled")).toBeInTheDocument();
  });

  it("should render unique counts for each stat with distinct values", () => {
    render(
      <AdminStats total={100} pending={11} approved={22} rejected={5} canceled={3} />
    );
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("11")).toBeInTheDocument();
    expect(screen.getByText("22")).toBeInTheDocument();
    // rejected(5) + canceled(3) = 8
    expect(screen.getByText("8")).toBeInTheDocument();
  });
});
