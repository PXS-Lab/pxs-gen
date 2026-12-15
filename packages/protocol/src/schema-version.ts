/** Stable schema identifier carried by every `CharacterBundle`. */
export const SCHEMA_VERSION = 'pxs-gen/1.0' as const;

/** Stable marker for the frozen `pxs-gen/1.0` contract. */
export const SCHEMA_STATUS: 'draft' | 'stable' = 'stable';
