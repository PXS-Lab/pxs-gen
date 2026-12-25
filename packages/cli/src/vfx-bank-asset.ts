import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CliError } from './workspace-commands.ts';

const VFX_BANK_CANDIDATES = [
  'vfx-bank.json',
  join('vfx', 'vfx-bank.json'),
  join('packages', 'pipeline', 'vfx', 'vfx-bank.json'),
  join('assets', 'vfx-bank.json'),
  join('viewer', 'assets', 'vfx-bank.json'),
  join('viewer', 'vfx-bank.json'),
  join('packages', 'viewer', 'assets', 'vfx-bank.json'),
];

/** Finds the bundled vfx bank from source or staged CLI layouts. */
export function resolveBundledVfxBankPath(): string {
  const start = dirname(fileURLToPath(import.meta.url));
  let dir = start;
  for (let depth = 0; depth < 10; depth += 1) {
    for (const relative of VFX_BANK_CANDIDATES) {
      const candidate = join(dir, relative);
      if (existsSync(candidate)) return candidate;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new CliError('INPUT_INVALID', `bundled vfx-bank asset not found near ${start} (expected vfx-bank.json)`);
}
