/**
 * web/src/__tests__/components/ActorRegistrationForm.test.tsx
 *
 * Tests for the actor registration form component.
 *
 * SELECT MOCK NOTE: The form uses @/components/ui/select which wraps
 * @base-ui/react/select. That primitive uses portals and requires a DOM
 * environment that jsdom cannot fully replicate (no ResizeObserver, no
 * floating-ui positioning). We mock the entire select module at the
 * component boundary and replace it with a plain <select> element whose
 * onChange wires into react-hook-form via Controller.
 *
 * CONST ENUM NOTE (DECISION 7): ActorRole is a const enum. The test file
 * cannot import it cross-module at runtime. Numeric literals are used
 * directly where needed (1 = Extractor, 2 = Smelter, ...) with comments.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import type { Web3ContextValue } from "@/types";
import { ActorRegistrationForm } from "@/components/actors/ActorRegistrationForm";
import { registerActor } from "@/lib/contract";
import { toast } from "sonner";

// ---------------------------------------------------------------------------
// Module mocks — declared before any imports that use them
// ---------------------------------------------------------------------------

vi.mock("@/hooks/useWallet");
vi.mock("@/lib/contract");
vi.mock("sonner");

/**
 * Mock the base-ui-backed Select with a plain native <select>.
 * The Controller in ActorRegistrationForm calls field.onChange(value)
 * via onValueChange. We replicate this by wiring the native onChange to
 * call the onValueChange prop, which react-hook-form provides through Controller.
 */
vi.mock("@/components/ui/select", () => ({
  Select: ({
    children,
    value,
    onValueChange,
  }: {
    children: React.ReactNode;
    value: string | null;
    onValueChange: (value: string) => void;
  }) => (
    <div data-testid="select-root">
      <select
        id="actor-role"
        data-testid="role-select"
        value={value ?? ""}
        onChange={(e) => onValueChange(e.target.value)}
      >
        <option value="">Select a role</option>
        <option value="1">Extractor</option>
        <option value="2">Smelter</option>
        <option value="3">Manufacturer</option>
        <option value="4">OEM</option>
        <option value="5">Distributor</option>
        <option value="6">Certifier</option>
        <option value="7">Auditor</option>
      </select>
      {children}
    </div>
  ),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <option value={value}>{children}</option>
  ),
  SelectValue: ({ placeholder }: { placeholder?: string }) => (
    <span>{placeholder}</span>
  ),
}));

// ---------------------------------------------------------------------------
// Import after mocks are registered
// ---------------------------------------------------------------------------

import { useWallet } from "@/hooks/useWallet";

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

const mockOnSuccess = vi.fn();

const mockConnectedWallet = {
  isConnected: true,
  address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  connect: vi.fn(),
  disconnect: vi.fn(),
  isConnecting: false,
  error: null,
  provider: {} as unknown as Web3ContextValue["provider"],
  // Non-null signer so that the submit path proceeds past the signer guard
  signer: {} as unknown as import("ethers").JsonRpcSigner,
  chainId: 31337,
};

const mockDisconnectedWallet = {
  ...mockConnectedWallet,
  isConnected: false,
  address: null,
  signer: null,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/organization name/i), "Test Mine");
  await user.selectOptions(screen.getByTestId("role-select"), "1"); // Extractor
  await user.type(screen.getByLabelText(/location/i), "DRC, Congo");
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ActorRegistrationForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useWallet).mockReturnValue(mockConnectedWallet);
  });

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  it("should render the registration form card", () => {
    render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);
    expect(screen.getByText(/register as an actor/i)).toBeInTheDocument();
  });

  it("should render all three form fields", () => {
    render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);
    expect(screen.getByLabelText(/organization name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/actor role/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/location/i)).toBeInTheDocument();
  });

  it("should render the submit button", () => {
    render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);
    expect(
      screen.getByRole("button", { name: /submit registration/i })
    ).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Form validation
  // -------------------------------------------------------------------------

  describe("form validation", () => {
    it("should show error when name is too short", async () => {
      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(screen.getByLabelText(/organization name/i), "A");
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/name must be at least 2 characters/i)
        ).toBeInTheDocument();
      });
    });

    it("should show error when name is too long", async () => {
      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      // 101 characters — one over the 100-char maximum
      const longName = "A".repeat(101);
      await user.type(screen.getByLabelText(/organization name/i), longName);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/name must be less than 100 characters/i)
        ).toBeInTheDocument();
      });
    });

    it("should show error when role is not selected", async () => {
      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      // Fill name and location but leave role as empty string
      await user.type(screen.getByLabelText(/organization name/i), "Valid Name");
      await user.type(screen.getByLabelText(/location/i), "DRC, Congo");
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/please select a valid role/i)
        ).toBeInTheDocument();
      });
    });

    it("should show error when location is empty", async () => {
      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(screen.getByLabelText(/organization name/i), "Valid Name");
      await user.selectOptions(screen.getByTestId("role-select"), "1");
      // location intentionally left empty
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/location must be at least 2 characters/i)
        ).toBeInTheDocument();
      });
    });

    it("should not call registerActor when validation fails", async () => {
      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      // Submit with empty form — all three fields fail validation
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(vi.mocked(registerActor)).not.toHaveBeenCalled();
      });
    });
  });

  // -------------------------------------------------------------------------
  // Successful submission
  // -------------------------------------------------------------------------

  describe("successful submission", () => {
    it("should call registerActor with correct arguments", async () => {
      vi.mocked(registerActor).mockResolvedValue({} as never);

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(vi.mocked(registerActor)).toHaveBeenCalledWith(
          mockConnectedWallet.signer,
          "Test Mine",
          1, // ActorRole.Extractor = 1
          "DRC, Congo"
        );
      });
    });

    it("should show success toast on successful registration", async () => {
      vi.mocked(registerActor).mockResolvedValue({} as never);

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(vi.mocked(toast.success)).toHaveBeenCalledWith(
          "Registration submitted. Awaiting admin approval."
        );
      });
    });

    it("should call onSuccess after successful registration", async () => {
      vi.mocked(registerActor).mockResolvedValue({} as never);

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledTimes(1);
      });
    });

    it("should disable submit button while transaction is pending", async () => {
      // Never resolves during this test so the pending state is observable
      vi.mocked(registerActor).mockReturnValue(new Promise(() => {}));

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /submitting/i })
        ).toBeDisabled();
      });
    });

    it("should show loading spinner text on submit button while pending", async () => {
      vi.mocked(registerActor).mockReturnValue(new Promise(() => {}));

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(screen.getByText(/submitting/i)).toBeInTheDocument();
      });
    });
  });

  // -------------------------------------------------------------------------
  // Error handling
  // -------------------------------------------------------------------------

  describe("error handling", () => {
    it("should show ActorAlreadyRegistered toast on that contract error", async () => {
      vi.mocked(registerActor).mockRejectedValue(
        new Error("ActorAlreadyRegistered")
      );

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
          "This wallet is already registered"
        );
      });
    });

    it("should show generic error toast on unknown error", async () => {
      vi.mocked(registerActor).mockRejectedValue(new Error("network timeout"));

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
          expect.stringContaining("Registration failed")
        );
      });
    });

    it("should re-enable submit button after a failed transaction", async () => {
      vi.mocked(registerActor).mockRejectedValue(new Error("network timeout"));

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      // After the rejection resolves the button label reverts to "Submit Registration"
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /submit registration/i })
        ).not.toBeDisabled();
      });
    });

    it("should show error toast when signer is not available", async () => {
      vi.mocked(useWallet).mockReturnValue(mockDisconnectedWallet);

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
          "Please connect your wallet first"
        );
      });
    });

    it("should not call onSuccess when registration fails", async () => {
      vi.mocked(registerActor).mockRejectedValue(new Error("some error"));

      const user = userEvent.setup();
      render(<ActorRegistrationForm onSuccess={mockOnSuccess} />);

      await fillValidForm(user);
      await user.click(screen.getByRole("button", { name: /submit registration/i }));

      await waitFor(() => {
        expect(mockOnSuccess).not.toHaveBeenCalled();
      });
    });
  });
});
