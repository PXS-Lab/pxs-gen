import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { WorkspaceError } from './transaction.ts';

export interface TemplateInfo {
  readonly id: string;
  readonly title: string;
  readonly path: string;
}

const TEMPLATES: readonly TemplateInfo[] = [
  { id: 'starter-humanoid', title: 'Starter humanoid', path: '../../../fixtures/starter-humanoid/' },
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
