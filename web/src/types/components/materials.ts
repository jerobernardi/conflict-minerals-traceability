/**
 * web/src/types/components/materials.ts
 *
 * Prop interfaces for all material-domain UI components.
 * Re-exported from "@/types" via index.ts.
 *
 * Note: imports from "@/types" are type-only (erased at compile time).
 */

import type { IMongoMaterial, IMongoProcess } from "@/types";

/**
 * Props for the MaterialCard component.
 * Card displays the key fields of a single material and navigates to detail on click.
 */
export interface MaterialCardProps {
  material: IMongoMaterial;
}

/**
 * Props for the MaterialList component.
 * Renders a responsive grid of MaterialCard components with loading/empty states.
 */
export interface MaterialListProps {
  materials: IMongoMaterial[];
  isLoading: boolean;
}

/**
 * Props for the CreateMaterialForm component.
 * Creates a raw mineral batch on-chain via createMaterial().
 * Only shown to Extractors.
 */
export interface CreateMaterialFormProps {
  /** Called after a successful on-chain transaction to trigger list refresh. */
  onSuccess: () => void;
}

/**
 * Props for the CreateDerivedMaterialForm component.
 * Creates a derived material from parent material IDs on-chain.
 * Only shown to Smelters, Manufacturers, and OEMs.
 */
export interface CreateDerivedMaterialFormProps {
  /** Called after a successful on-chain transaction to trigger list refresh. */
  onSuccess: () => void;
}

/**
 * Props for the MaterialDetail component (used on the /materials/[id] page).
 * Shows full metadata card with status, all IDs, and creation info.
 */
export interface MaterialDetailProps {
  material: IMongoMaterial;
}

/**
 * Props for the ProcessTimeline component.
 * Renders an ordered vertical timeline of process steps.
 */
export interface ProcessTimelineProps {
  /** MongoDB-serialized process documents for this material */
  processes: IMongoProcess[];
  isLoading: boolean;
}

/**
 * Props for a single ProcessTimelineItem.
 */
export interface ProcessTimelineItemProps {
  process: IMongoProcess;
  /** True when this is the last item (no bottom connector line) */
  isLast: boolean;
}

/**
 * Props for the TransferInitiationForm component.
 * Shown only when the connected address is the material owner.
 */
export interface TransferInitiationFormProps {
  /** The material being transferred */
  material: IMongoMaterial;
  /** Called after a successful transfer request transaction */
  onSuccess: () => void;
}
