import type { RigIndicesCodec } from '@pxs-gen/runtime';

import type { PaletteLutSet, Rgb, SemanticGroup } from './indexed-palette.ts';

export type { RigIndicesCodec } from '@pxs-gen/runtime';

export interface SerializedIndexedSprite {
  width: number;
  height: number;
  transparentIndex: number;
  /** Base64-encoded Uint8 palette indices, row-major (see `codec`). */
  indices: string;
  /** Encoding of `indices`; omitted means legacy `raw-b64/1`. */
  codec?: RigIndicesCodec;
  palette: Rgb[];
  groups: SemanticGroup[];
  luts: PaletteLutSet;
}

export interface SerializedIndexedLayer {
  width: number;
  height: number;
  transparentIndex: number;
  /** Base64-encoded palette indices, row-major; indices refer to the parent palette (see `codec`). */
  indices: string;
  /** Encoding of `indices`; omitted means legacy `raw-b64/1`. */
  codec?: RigIndicesCodec;
}
