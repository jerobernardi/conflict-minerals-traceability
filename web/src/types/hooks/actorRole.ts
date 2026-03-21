/**
 * web/src/types/hooks/actorRole.ts
 *
 * Return type of the useActorRole() hook.
 * Re-exported from "@/types" (index.ts).
 *
 * Note: the import below is type-only (erased at compile time).
 * TypeScript handles the circular re-export chain gracefully for pure types.
 */

import type { IActor, ActorRole } from "@/types";

export interface UseActorRoleResult {
  /** Full actor record from the contract — null when not registered or not connected */
  actor: IActor | null;
  /** The actor's on-chain role — ActorRole.None when not registered */
  role: ActorRole;
  /** True when the connected address matches NEXT_PUBLIC_ADMIN_ADDRESS */
  isAdmin: boolean;
  /** True while the actor fetch is in flight */
  isLoading: boolean;
  /** Human-readable error message if the fetch failed — null otherwise */
  error: string | null;
  /** Call to re-fetch the actor record from the contract */
  refetch: () => void;
}
