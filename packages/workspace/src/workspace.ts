import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';

import { WorkspaceError } from './errors.ts';
import type { PreviewOptions, PreviewResult } from './manifest.ts';
import { renderWorkspacePreview } from './preview.ts';
import {
  validateWorkspaceBundle,
  type WorkspaceValidation,
  type WorkspaceValidationOptions,
} from './validate.ts';

const REVISION_PATH = '.pxs-gen/revision.json';

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} is malformed`, error);
  }
}

function parseBundle(text: string, label = 'character.json'): V2Bundle {
  const value = parseJson(text, label);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `${label} must contain an object`);
  }
  return value as V2Bundle;
}

function writeRevisionFile(root: string, revision: number): Promise<void> {
  return writeFile(
    join(root, REVISION_PATH),
    JSON.stringify({ schema: 'pxs-gen/workspace/1', revision }),
    'utf8',
  );
}

function readRevisionSync(root: string): number {
  try {
    const value = JSON.parse(readFileSync(join(root, REVISION_PATH), 'utf8')) as Record<string, unknown>;
    if (typeof value !== 'object' || value === null) throw new Error('not an object');
    if (value.schema !== 'pxs-gen/workspace/1' || !Number.isSafeInteger(value.revision) || (value.revision as number) < 1) {
      throw new Error('invalid revision');
    }
    return value.revision as number;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'workspace revision is missing or malformed', error);
  }
}

async function readCharacterObject(root: string): Promise<void> {
  let character: unknown;
  try {
    character = parseJson(await readFile(join(root, 'character.json'), 'utf8'), 'character.json');
  } catch (error) {
    if (error instanceof WorkspaceError) throw error;
    throw new WorkspaceError('WORKSPACE_INVALID', `workspace "${root}" has no readable character.json`, error);
  }
  if (typeof character !== 'object' || character === null || Array.isArray(character)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'character.json must contain an object');
  }
}

export class CharacterWorkspace {
  readonly path: string;

  private constructor(path: string) {
    this.path = path;
  }

  static async open(path: string): Promise<CharacterWorkspace> {
    const root = resolve(path);
    await readCharacterObject(root);
    await mkdir(join(root, '.pxs-gen'), { recursive: true });
    if (existsSync(join(root, REVISION_PATH))) {
      readRevisionSync(root);
    } else {
      await writeRevisionFile(root, 1);
    }
    return new CharacterWorkspace(root);
  }

  // Workspaces are a fixed single-file set: only character.json is tracked.
  static async create(path: string, files: Record<string, string>): Promise<CharacterWorkspace> {
    const unsupported = Object.keys(files).filter((key) => key !== 'character.json').sort();
    if (unsupported.length > 0) {
      throw new WorkspaceError('WORKSPACE_INVALID', 'workspace create accepts only character.json', { unsupported });
    }
    if (!Object.hasOwn(files, 'character.json')) {
      throw new WorkspaceError('WORKSPACE_INVALID', 'workspace create requires character.json');
    }
    const root = resolve(path);
    if (existsSync(root)) {
      let entries: string[];
      try {
        entries = await readdir(root);
      } catch (error) {
        throw new WorkspaceError('WORKSPACE_INVALID', `workspace path "${root}" is not a directory`, error);
      }
      if (entries.length > 0) {
        throw new WorkspaceError('WORKSPACE_INVALID', 'workspace create requires an empty or absent directory');
      }
    }
    const bundle = parseBundle(files['character.json']!);
    const validation = validateWorkspaceBundle(bundle);
    if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'initial workspace bundle is invalid', { issues: validation.issues });
    await mkdir(root, { recursive: true });
    await writeFile(join(root, 'character.json'), canonicalStringify(bundle), 'utf8');
    await mkdir(join(root, '.pxs-gen'), { recursive: true });
    await writeRevisionFile(root, 1);
    return new CharacterWorkspace(root);
  }

  get revision(): number {
    return readRevisionSync(this.path);
  }

  readBundle(): V2Bundle {
    return parseBundle(readFileSync(join(this.path, 'character.json'), 'utf8'));
  }

  validate(options: WorkspaceValidationOptions = {}): WorkspaceValidation {
    return validateWorkspaceBundle(this.readBundle(), options);
  }

  renderPreview(options: PreviewOptions): PreviewResult {
    return renderWorkspacePreview(this.readBundle(), this.revision, options);
  }
}

export async function previewWorkspaceReadOnly(path: string, options: PreviewOptions): Promise<PreviewResult> {
  const root = resolve(path);
  let raw: string;
  try {
    raw = readFileSync(join(root, 'character.json'), 'utf8');
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `workspace "${root}" has no readable character.json`, error);
  }
  const bundle = parseBundle(raw);
  const revision = existsSync(join(root, REVISION_PATH)) ? readRevisionSync(root) : 1;
  return renderWorkspacePreview(bundle, revision, options);
}
