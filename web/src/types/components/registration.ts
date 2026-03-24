/**
 * web/src/types/components/registration.ts
 *
 * Prop and form-value interfaces for actor registration components.
 * Re-exported from "@/types" via index.ts.
 */

import type { ActorRole } from "@/types";

/**
 * Validated form values for the actor registration form.
 * Derived from the zod registrationSchema in ActorRegistrationForm.
 */
export interface ActorRegistrationFormValues {
  name: string;
  role: ActorRole;
  location: string;
}

/**
 * Props for the ActorRegistrationForm component.
 */
export interface ActorRegistrationFormProps {
  /** Called after a successful transaction receipt is received. */
  onSuccess: () => void;
}

/**
 * Props for the PendingApprovalState component.
 */
export interface PendingApprovalProps {
  /** Human-readable name of the registered actor organization. */
  actorName: string;
  /** The role the actor registered under. */
  role: ActorRole;
  /** Called when the user clicks "Check Status" to re-fetch actor data. */
  onRefresh: () => void;
}

/**
 * Props for the RejectedState component.
 */
export interface RejectedStateProps {
  /** Called when the user wants to start a new registration attempt. */
  onRequestAgain: () => void;
}

/**
 * Props for the DeactivatedState component.
 * Shown when the connected actor's account has been canceled (status = 3)
 * by the platform administrator. No actions are available — read-only state.
 *
 * The interface is intentionally empty per DECISION 6 (mirrored scaffolding)
 * to allow future extension (e.g. a contactEmail prop) without a types refactor.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DeactivatedStateProps {}
