import { SYMBOL_ALPHABET, type ImportConceptResult } from '@pxs-gen/craft';
import type { Pxs2DSymbolDef } from '@pxs-gen/protocol';

export const LEGACY_FACE_REGION: readonly [number, number, number, number] = [0.35, 0.08, 0.65, 0.3];

// Retired Checkpoint 1 semantic face template kept POC-local for historical evidence only.
export const LEGACY_FACE_TEMPLATE_48: readonly string[] = [
  'klklklkldkdkdkdk',
  'lklklklkkdkdkdkd',
  'klklklkldkdkdkdk',
  'lklbbbbkkbbbbdkd',
  'klklklkldkdkdkdk',
  'lklkeelkkdeekdkd',
  'klkleilkdkeidkdk',
  'lklklklkkdkdkdkd',
  'klklklksskdkdkdk',
  'lklklklmmdkdkdkd',
  'klklklkldkdkdkdk',
  'lklklklkkdkdkdkd',
];

const LEGACY_FACE_TOKENS: Readonly<Record<string, readonly [string, number]>> = {
  k: ['skin', 2],
  l: ['skin', 3],
  d: ['skin', 1],
  s: ['skin', 5],
  e: ['eye', 1],
  i: ['eye', 3],
  b: ['eye', 5],
  m: ['eye', 5],
};

export function mapLegacyFaceRegion(
  faceRegion: readonly [number, number, number, number],
  size: number,
): [number, number, number, number] {
  if (
    !Array.isArray(faceRegion)
    || faceRegion.length !== 4
    || faceRegion.some((value) => typeof value !== 'number' || !Number.isFinite(value))
    || !(faceRegion[0] > 0 && faceRegion[1] > 0 && faceRegion[2] < 1 && faceRegion[3] < 1 && faceRegion[0] < faceRegion[2] && faceRegion[1] < faceRegion[3])
  ) {
    throw new Error('legacy faceRegion must satisfy 0 < x0 < x1 < 1 and 0 < y0 < y1 < 1');
  }
  const rx0 = Math.floor(faceRegion[0] * size);
  const ry0 = Math.floor(faceRegion[1] * size);
  const rx1 = Math.min(size - 1, Math.ceil(faceRegion[2] * size) - 1);
  const ry1 = Math.min(size - 1, Math.ceil(faceRegion[3] * size) - 1);
  if (rx0 > rx1 || ry0 > ry1) throw new Error('legacy faceRegion maps to an empty pixel rect');
  return [rx0, ry0, rx1, ry1];
}

export function applyLegacyFaceGuard(
  result: ImportConceptResult,
  faceRegion: readonly [number, number, number, number] = LEGACY_FACE_REGION,
): ImportConceptResult {
  const size = result.width;
  const [rx0, ry0, rx1, ry1] = mapLegacyFaceRegion(faceRegion, size);
  const rectWidth = rx1 - rx0 + 1;
  const rectHeight = ry1 - ry0 + 1;
  const symbols: Record<string, Pxs2DSymbolDef> = { ...result.symbols };
  const used = new Set(Object.keys(symbols));
  let nextSymbol = 0;
  const symbolFor = (slot: string, shade: number): string => {
    for (const [char, def] of Object.entries(symbols)) {
      if (def.slot === slot && def.shade === shade) return char;
    }
    while (nextSymbol < SYMBOL_ALPHABET.length && used.has(SYMBOL_ALPHABET[nextSymbol])) nextSymbol += 1;
    if (nextSymbol >= SYMBOL_ALPHABET.length) throw new Error('legacy face guard exhausted the symbol alphabet');
    const char = SYMBOL_ALPHABET[nextSymbol];
    nextSymbol += 1;
    used.add(char);
    symbols[char] = { kind: 'color', slot, shade };
    return char;
  };
  const rows = result.grid.map((row) => row.split(''));
  const templateHeight = LEGACY_FACE_TEMPLATE_48.length;
  const templateWidth = LEGACY_FACE_TEMPLATE_48[0].length;
  for (let row = 0; row < rectHeight; row += 1) {
    const templateRow = LEGACY_FACE_TEMPLATE_48[Math.min(templateHeight - 1, Math.floor((row * templateHeight) / rectHeight))];
    for (let column = 0; column < rectWidth; column += 1) {
      const token = templateRow[Math.min(templateWidth - 1, Math.floor((column * templateWidth) / rectWidth))];
      if (token === '.') {
        rows[ry0 + row][rx0 + column] = symbolFor('skin', 2);
        continue;
      }
      const [slot, shade] = LEGACY_FACE_TOKENS[token];
      rows[ry0 + row][rx0 + column] = symbolFor(slot, shade);
    }
  }
  return {
    ...result,
    grid: rows.map((row) => row.join('')),
    symbols,
  };
}
