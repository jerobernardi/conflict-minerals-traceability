/**
 * web/src/components/materials/MaterialCard.test.tsx
 *
 * Unit tests for the MaterialCard component.
 * No real blockchain — all data is plain fixture objects.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MaterialCard } from "./MaterialCard";
import type { IMongoMaterial } from "@/types";

// ---------------------------------------------------------------------------
// next/link renders a plain <a> in the test environment — no router needed
// ---------------------------------------------------------------------------

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

function makeMaterial(overrides: Partial<IMongoMaterial> = {}): IMongoMaterial {
  return {
    id: "7",
    creator: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    mineralType: "Cobalt",
    origin: "Kolwezi, DRC",
    quantity: "500",
    unit: "kg",
    dateCreated: "1700000000",
    status: 0,
    parentIds: [],
    certificateIds: [],
    processIds: [],
    blockNumber: 1,
    transactionHash: "0xabc",
    indexedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MaterialCard", () => {
  it("renders the mineral type as the card title", () => {
    render(<MaterialCard material={makeMaterial()} />);
    expect(screen.getByText("Cobalt")).toBeInTheDocument();
  });

  it("renders the 'Created' status badge for status 0", () => {
    render(<MaterialCard material={makeMaterial({ status: 0 })} />);
    expect(screen.getByText("Created")).toBeInTheDocument();
  });

  it("renders the 'In Transit' status badge for status 1", () => {
    render(<MaterialCard material={makeMaterial({ status: 1 })} />);
    expect(screen.getByText("In Transit")).toBeInTheDocument();
  });

  it("renders the 'Finished' status badge for status 4", () => {
    render(<MaterialCard material={makeMaterial({ status: 4 })} />);
    expect(screen.getByText("Finished")).toBeInTheDocument();
  });

  it("renders the 'Delivered' status badge for status 5", () => {
    render(<MaterialCard material={makeMaterial({ status: 5 })} />);
    expect(screen.getByText("Delivered")).toBeInTheDocument();
  });

  it("renders origin text for a raw material (no parentIds)", () => {
    render(<MaterialCard material={makeMaterial({ parentIds: [] })} />);
    expect(screen.getByText("Kolwezi, DRC")).toBeInTheDocument();
  });

  it("renders 'Derived from 1 material' for a derived material with one parent", () => {
    render(<MaterialCard material={makeMaterial({ parentIds: ["3"] })} />);
    expect(screen.getByText(/Derived from 1 material/i)).toBeInTheDocument();
  });

  it("renders 'Derived from 2 materials' (plural) for two parents", () => {
    render(
      <MaterialCard material={makeMaterial({ parentIds: ["1", "2"] })} />
    );
    expect(screen.getByText(/Derived from 2 materials/i)).toBeInTheDocument();
  });

  it("renders quantity and unit together", () => {
    render(<MaterialCard material={makeMaterial()} />);
    expect(screen.getByText(/500\s+kg/)).toBeInTheDocument();
  });

  it("truncates a long creator address", () => {
    render(<MaterialCard material={makeMaterial()} />);
    // 0xf39Fd...2266 truncated form
    expect(screen.getByText("0xf39F...2266")).toBeInTheDocument();
  });

  it("does not truncate a short creator address", () => {
    render(
      <MaterialCard material={makeMaterial({ creator: "0xshort" })} />
    );
    expect(screen.getByText("0xshort")).toBeInTheDocument();
  });

  it("navigates to /materials/[id] on click", () => {
    render(<MaterialCard material={makeMaterial({ id: "7" })} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/materials/7");
  });

  it("renders '—' when dateCreated is 0", () => {
    render(<MaterialCard material={makeMaterial({ dateCreated: "0" })} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("renders a formatted date for a non-zero timestamp", () => {
    // 1700000000 → Nov 14 2023 (locale-independent check: just verify not "—")
    render(<MaterialCard material={makeMaterial({ dateCreated: "1700000000" })} />);
    const dateEl = screen.queryByText("—");
    expect(dateEl).not.toBeInTheDocument();
  });

  it("renders 'Unknown' label for an unrecognised status ordinal", () => {
    render(<MaterialCard material={makeMaterial({ status: 99 as IMongoMaterial["status"] })} />);
    expect(screen.getByText("Unknown")).toBeInTheDocument();
  });
});
