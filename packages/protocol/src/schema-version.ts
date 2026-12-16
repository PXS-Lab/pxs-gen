/** Stable schema identifier carried by every `CharacterBundle`. */
export const SCHEMA_VERSION = 'pxs-gen/1.0' as const;

/** Stable marker for the frozen `pxs-gen/1.0` contract. */
export const SCHEMA_STATUS: 'draft' | 'stable' = 'stable';

/** Stable schema identifier carried by every 2.0 bundle. */
export const V2_SCHEMA_VERSION = 'pxs-gen/2.0' as const;

/** Stable schema identifier carried by typed 2.0 action extensions. */
export const V2_ACTION_EXTENSION_SCHEMA_VERSION = 'pxs-action-ext/2.0' as const;
