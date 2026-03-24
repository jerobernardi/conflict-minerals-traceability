/**
 * web/src/types/enums/userStatus.ts
 *
 * UI-only enum representing the registration lifecycle of an actor.
 * This enum is NOT derived from the smart contract ABI — the contract
 * has no explicit approval queue. The mapping is:
 *
 *   Pending  → actor is registered on-chain but isActive = false AND
 *               the address was never deactivated by admin (first-time state)
 *   Approved → actor.isActive = true
 *   Rejected → actor.isActive = false (deactivated by admin)
 *   Canceled → reserved, not yet used
 *
 * DECISION 7 NOTE: This is a const enum. All cross-module numeric references
 * must use literal values. In-file references are safe (TypeScript inlines them).
 */
export const enum ActorStatus {
  Pending = 0,
  Approved = 1,
  Rejected = 2,
  Canceled = 3,
}

// Backward-compatibility alias — canonical name is ActorStatus
export { ActorStatus as UserStatus };
