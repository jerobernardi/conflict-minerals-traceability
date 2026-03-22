import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PageHeader } from "@/components/shared/PageHeader";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PageHeader", () => {
  it("should render title", () => {
    render(<PageHeader title="Materials" />);

    expect(
      screen.getByRole("heading", { name: "Materials", level: 1 })
    ).toBeInTheDocument();
  });

  it("should render description when provided", () => {
    render(
      <PageHeader
        title="Materials"
        description="Track mineral batches through the supply chain"
      />
    );

    expect(
      screen.getByText("Track mineral batches through the supply chain")
    ).toBeInTheDocument();
  });

  it("should not render description when not provided", () => {
    const { container } = render(<PageHeader title="Materials" />);

    // Only the h1 text should be in the heading area, no description paragraph
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(0);
  });

  it("should render action slot when provided", () => {
    render(
      <PageHeader
        title="Materials"
        action={<button>Create Material</button>}
      />
    );

    expect(
      screen.getByRole("button", { name: "Create Material" })
    ).toBeInTheDocument();
  });

  it("should not render action slot when not provided", () => {
    render(<PageHeader title="Materials" />);

    expect(
      screen.queryByRole("button")
    ).not.toBeInTheDocument();
  });
});
