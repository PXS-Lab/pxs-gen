/** Draft schema identifier carried by every `CharacterBundle`. */
export const SCHEMA_VERSION = 'pxs-gen/1.0' as const;

/** Slice B flips this to `'stable'` once both media share one bundle. */
export const SCHEMA_STATUS: 'draft' | 'stable' = 'stable';
