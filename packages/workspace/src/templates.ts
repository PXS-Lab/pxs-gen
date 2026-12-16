import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { CraftTier } from '@pxs-gen/craft';

import { WorkspaceError } from './transaction.ts';

export type TemplateTier = 16 | CraftTier;

export interface TemplateInfo {
  readonly id: string;
  readonly tier: TemplateTier;
  readonly title: string;
  readonly path: string;
}

const TEMPLATES: readonly TemplateInfo[] = [
  { id: 'starter-humanoid', tier: 16, title: 'Starter humanoid', path: '../../../fixtures/starter-humanoid/' },
  { id: 'pro-vanguard-48', tier: 48, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-48/' },
  { id: 'pro-vanguard-72', tier: 72, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-72/' },
  { id: 'pro-vanguard-128', tier: 128, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-128/' },
  { id: 'pro-vanguard-256', tier: 256, title: 'Vanguard (sword and board)', path: '../../../fixtures/templates/pro-vanguard-256/' },
];

export const TEMPLATE_IDS: readonly string[] = TEMPLATES.map(({ id }) => id);

export function listTemplates(): TemplateInfo[] {
  return TEMPLATES.map((template) => ({ ...template }));
}

export function resolveTemplate(id: string): TemplateInfo {
  const template = TEMPLATES.find((candidate) => candidate.id === id);
  if (!template) throw new WorkspaceError('TEMPLATE_UNKNOWN', `unknown template "${id}"`, { template: id });
  return { ...template };
}

export async function readTemplate(id: string): Promise<Record<string, string>> {
  const template = resolveTemplate(id);
  // Published @pxs-gen/cli ships compiled templates under <pkg>/templates/<id>/.
  const packagedRoot = fileURLToPath(new URL(`../../../templates/${template.id}/`, import.meta.url));
  const root = existsSync(packagedRoot)
    ? packagedRoot
    : fileURLToPath(new URL(template.path, import.meta.url));
  const files: Record<string, string> = {};
  for (const path of await readdir(root, { recursive: true, encoding: 'utf8' })) {
    const absolute = join(root, path);
    if (!(await stat(absolute)).isFile()) continue;
    files[path.split(sep).join('/')] = await readFile(absolute, 'utf8');
  }
  return files;
}
