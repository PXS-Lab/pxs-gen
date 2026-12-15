/**
 * Read-only legacy oracle module hook.
 *
 * Maps the single bare specifier the legacy renderer needs to the pure grid
 * module so the package root (and its chemistry exports) is never loaded.
 */

import { registerHooks } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface OracleResolution {
  specifier: string;
  url: string;
}

export interface LegacyOracleHook {
  root: string;
  resolutions: OracleResolution[];
}

export function installLegacyOracleHooks(legacyRoot: string): LegacyOracleHook {
  const root = resolve(legacyRoot);
  const gridUrl = pathToFileURL(join(root, 'packages', 'pxs', 'src', 'grid.ts')).href;
  const resolutions: OracleResolution[] = [];

  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith('@pixel-engine/')) {
        if (specifier !== '@pixel-engine/pxs') {
          throw new Error(`legacy oracle refused specifier "${specifier}"`);
        }
        resolutions.push({ specifier, url: gridUrl });
        return { url: gridUrl, shortCircuit: true };
      }
      const resolved = nextResolve(specifier, context);
      const url = resolved.url;
      if (
        url.includes('/chemistry/') ||
        /(^|\/)chemistry\/|chemistry\//i.test(specifier) ||
        url.includes('/node_modules/') ||
        specifier.includes('node_modules')
      ) {
        throw new Error(`legacy oracle refused forbidden resolution for "${specifier}" -> ${url}`);
      }
      resolutions.push({ specifier, url });
      return resolved;
    },
  });

  return { root, resolutions };
}
