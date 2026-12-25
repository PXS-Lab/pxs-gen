import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

function readRootVersion(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const candidate = join(dir, 'package.json');
    try {
      const parsed: unknown = JSON.parse(readFileSync(candidate, 'utf8'));
      if (parsed !== null && typeof parsed === 'object' && 'name' in parsed && 'version' in parsed) {
        if ((parsed.name === 'pxs-gen' || parsed.name === '@pxs-gen/cli') && typeof parsed.version === 'string' && parsed.version.length > 0) {
          return parsed.version;
        }
      }
    } catch {
      // Keep walking upward until the repository root package.json is found.
    }
    const parent = dirname(dir);
    if (parent === dir) throw new Error('Unable to resolve pxs-gen package.json version');
    dir = parent;
  }
}

export const SERVER_VERSION = readRootVersion();
