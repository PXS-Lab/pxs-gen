import { existsSync, statSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

import { CharacterWorkspace, WorkspaceError, readTemplate } from '@pxs-gen/workspace';

import { CliError, parseArgs, type WorkspaceCommandResult } from './workspace-commands.ts';

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\nUsage: pxs-gen init <dir> --template <id>`, null, 1);
}

export async function initWorkspace(
  args: readonly string[],
  loadTemplate: (id: string) => Promise<Record<string, string>> = readTemplate,
): Promise<WorkspaceCommandResult> {
  const positional: string[] = [];
  const flags: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--template') {
      flags.push(arg);
      const value = args[index + 1];
      if (value !== undefined) flags.push(value);
      index += 1;
    } else if (arg.startsWith('--')) {
      flags.push(arg);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) throw usage('init requires exactly one directory');
  const { values } = parseArgs(flags, ['--template']);
  const template = values.get('--template');
  if (template === undefined) throw usage('missing required flag --template');

  let files: Record<string, string>;
  try {
    files = await loadTemplate(template);
  } catch (error) {
    if (error instanceof WorkspaceError && error.code === 'TEMPLATE_UNKNOWN') {
      throw new CliError('TEMPLATE_UNKNOWN', error.message, error.details);
    }
    throw error;
  }

  const root = resolve(positional[0]);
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
