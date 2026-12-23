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
    return await response.json();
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
  return body as unknown as VfxBank;
}
