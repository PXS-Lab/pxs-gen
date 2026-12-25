/** Shared export option and result types consumed by the rig exporter and CLI. */

export type ExportFormat =
  | 'png'
  | 'gif'
  | 'frames'
  | 'aseprite'
  | 'texturepacker'
  | 'godot'
  | 'indexed'
  | 'lut'
  | 'manifest'
  | 'zip';

export interface ExportOptions {
  out: string;
  formats: readonly ExportFormat[];
  actions?: readonly string[];
  scale: 1 | 2 | 4;
  padding: number;
  facing: 'e' | 'w';
  hideEquipment: boolean;
  background: 'transparent' | `#${string}`;
  extensions: readonly string[];
  /** Optional NB3-Rig slot-overrides.json applied during rig export. */
  slotsFile?: string;
  /** Optional NB3-Rig outfit id to compose into exported frames ('none' = base only). */
  outfit?: string;
  /** Optional NB3-Rig direction code for multi-direction bundles (S/E/N/W; W mirrors E). */
  direction?: string;
}

export interface ExportFile {
  path: string;
  bytes: number;
  sha256: string;
}
