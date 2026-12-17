import { existsSync, statSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

import { CharacterWorkspace, WorkspaceError, readTemplate } from '@pxs-gen/workspace';

import {
  CliError,
  parseCommandArgs,
  type ParsedCommandArgs,
  type WorkspaceCommandResult,
} from './workspace-commands.ts';

const DEFAULT_TEMPLATE = 'humanoid-64';
const USAGE = 'Usage: pxs-gen init <dir> [--template humanoid-64]';

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${USAGE}`, null, 1);
}

export async function initWorkspace(
  args: readonly string[],
  loadTemplate: (id: string) => Promise<Record<string, string>> = readTemplate,
): Promise<WorkspaceCommandResult> {
  let parsed: ParsedCommandArgs;
  try {
    parsed = parseCommandArgs(args, { values: ['--template'] });
  } catch (error) {
    if (error instanceof CliError && error.code === 'USAGE') throw usage(error.message);
    throw error;
  }
  if (parsed.positionals.length !== 1) throw usage('init requires exactly one directory');
  const template = parsed.values.get('--template') ?? DEFAULT_TEMPLATE;

  let files: Record<string, string>;
  try {
    files = await loadTemplate(template);
  } catch (error) {
    if (error instanceof WorkspaceError && error.code === 'TEMPLATE_UNKNOWN') {
      throw new CliError('TEMPLATE_UNKNOWN', error.message, error.details);
    }
    throw error;
  }

  const root = resolve(parsed.positionals[0]!);
  if (existsSync(root)) {
    if (!statSync(root).isDirectory()) {
      throw new CliError('WORKSPACE_INVALID', `workspace path "${root}" is not a directory`, { path: root });
    }
    if ((await readdir(root)).length > 0) {
      throw new CliError('INIT_DIR_NOT_EMPTY', `workspace directory "${root}" is not empty`, { path: root });
    }
  }

  const character = files['character.json'];
  const workspace = await CharacterWorkspace.create(
    root,
    character === undefined ? {} : { 'character.json': character },
    { checkpointName: 'init' },
  );
  return {
    result: {
      path: workspace.path,
      template,
      revision: workspace.revision,
      checkpoints: workspace.listCheckpoints(),
    },
    exitCode: 0,
  };
}
