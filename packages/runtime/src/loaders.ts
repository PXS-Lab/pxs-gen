import type { RigCharacterBundle } from './rig-types.ts';
import type { VfxBank } from './vfx-types.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatInput(input: string | URL): string {
  return typeof input === 'string' ? input : input.href;
}

async function fetchJson(
  input: string | URL,
  init: RequestInit | undefined,
  fetchImpl: typeof fetch | undefined,
  label: string,
): Promise<unknown> {
  const fetcher = fetchImpl ?? fetch;
  const url = formatInput(input);
  const response = await fetcher(input, init);
  if (!response.ok) {
    const status = response.statusText ? `${response.status} ${response.statusText}` : String(response.status);
    throw new Error(`failed to load ${label} from ${url}: HTTP ${status}`);
  }
  try {
    // Parse the body directly so `.pxsrig` and `.json` loads ignore response Content-Type.
    return JSON.parse(await response.text()) as unknown;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`failed to parse ${label} JSON from ${url}: ${reason}`);
  }
}

export async function loadRig(input: string | URL, init?: RequestInit, fetchImpl?: typeof fetch): Promise<RigCharacterBundle> {
  const url = formatInput(input);
  const body = await fetchJson(input, init, fetchImpl, 'rig bundle');
  if (!isRecord(body)) {
    throw new Error(`invalid rig bundle from ${url}: expected a JSON object`);
  }
  if (body.schemaVersion !== 'pxs-rig-character/1') {
    throw new Error(`invalid rig bundle from ${url}: schemaVersion must equal "pxs-rig-character/1"`);
  }
  if (typeof body.id !== 'string' || body.id.length === 0) {
    throw new Error(`invalid rig bundle shape from ${url}: required "id" must be a non-empty string`);
  }
  if (typeof body.profile !== 'string' || body.profile.length === 0) {
    throw new Error(`invalid rig bundle shape from ${url}: required "profile" must be a non-empty string`);
  }
  if (typeof body.cell !== 'number' || !Number.isFinite(body.cell) || body.cell <= 0) {
    throw new Error(`invalid rig bundle shape from ${url}: required "cell" must be a positive number`);
  }
  for (const field of ['viewport', 'actions', 'weapons', 'hats', 'outfits', 'telemetry'] as const) {
    if (!isRecord(body[field])) {
      throw new Error(`invalid rig bundle shape from ${url}: required "${field}" must be an object`);
    }
  }
  if (Object.keys(body.actions as Record<string, unknown>).length === 0) {
    throw new Error(`invalid rig bundle shape from ${url}: required "actions" must not be empty`);
  }
  return body as unknown as RigCharacterBundle;
}

export async function loadVfxBank(input: string | URL, init?: RequestInit, fetchImpl?: typeof fetch): Promise<VfxBank> {
  const url = formatInput(input);
  const body = await fetchJson(input, init, fetchImpl, 'VFX bank');
  if (!isRecord(body)) {
    throw new Error(`invalid VFX bank from ${url}: expected a JSON object`);
  }
  if (body.schemaVersion !== 'vfx-bank/1') {
    throw new Error(`invalid VFX bank from ${url}: schemaVersion must equal "vfx-bank/1"`);
  }
  if (!isRecord(body.assets)) {
    throw new Error(`invalid VFX bank shape from ${url}: required "assets" must be an object keyed by asset id`);
  }
  for (const [key, asset] of Object.entries(body.assets)) {
    validateVfxAsset(asset, key, url);
  }
  return body as unknown as VfxBank;
}

function isPositiveNumber(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function validateVfxAsset(value: unknown, key: string, url: string): void {
  if (!isRecord(value)) {
    throw new Error(`invalid VFX bank shape from ${url}: asset "${key}" field "asset" must be an object`);
  }
  const label = typeof value.id === 'string' && value.id.length > 0 ? value.id : key;
  const fail = (field: string): never => {
    throw new Error(`invalid VFX bank shape from ${url}: asset "${label}" field "${field}" is invalid`);
  };
  if (value.schemaVersion !== 'vfx-asset/1') fail('schemaVersion');
  if (typeof value.id !== 'string' || value.id.length === 0) fail('id');
  if (typeof value.label !== 'string' || value.label.length === 0) fail('label');
  if (!isPositiveNumber(value.frameDurationMs)) fail('frameDurationMs');
  if (!isPositiveNumber(value.cell)) fail('cell');
  if (typeof value.loop !== 'boolean') fail('loop');
  if (!isRecord(value.strip)) fail('strip');
  const strip = value.strip as Record<string, unknown>;
  if (!isPositiveNumber(strip.width)) fail('strip.width');
  if (!isPositiveNumber(strip.height)) fail('strip.height');
  if (
    typeof strip.transparentIndex !== 'number' ||
    !Number.isInteger(strip.transparentIndex) ||
    strip.transparentIndex < 0
  ) {
    fail('strip.transparentIndex');
  }
  if (typeof strip.indices !== 'string') fail('strip.indices');
  if (strip.codec !== 'rle-b64/1') fail('strip.codec');
  if (!Array.isArray(strip.palette)) fail('strip.palette');
  if (!Array.isArray(strip.groups)) fail('strip.groups');
  if (!isRecord(strip.luts)) fail('strip.luts');
}
