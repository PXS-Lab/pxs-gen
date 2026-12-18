import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { PRESET_ACTION_IDS, canonicalStringify } from '@pxs-gen/protocol';
import { buildActionGuide, buildCharacterGuide, type GuideBackground } from '@pxs-gen/workspace';

import { CliError, parseCommandArgs } from './workspace-commands.ts';

const VALUE_FLAGS = ['--subject', '--out', '--bg', '--scale', '--id', '--name', '--frames'];
const BOOLEAN_FLAGS = ['--loop', '--masks', '--no-masks'];
const ACTION_ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;

export const GUIDE_USAGE = [
  'Usage: pxs-gen guide --subject character --out <dir> [--bg transparent|#rrggbb] [--scale 1..8]',
  '       pxs-gen guide --subject action --id <action-id> --name <text> --frames <n> --out <dir> [--loop] [--masks|--no-masks] [--bg transparent|#rrggbb]',
].join('\n');

export type GuideRequest =
  | {
      subject: 'character';
      out: string;
      background: GuideBackground;
      scale: number;
    }
  | {
      subject: 'action';
      out: string;
      background: GuideBackground;
      actionId: string;
      name: string;
      frames: number;
      loop: boolean;
      masks: boolean;
    };

export interface GuideResult {
  out: string;
  files: string[];
  schema: 'pxs-gen/prompt-template/1';
}

function usage(message: string): CliError {
  return new CliError('USAGE', `${message}\n${GUIDE_USAGE}`, null, 1);
}

function parseScale(value: string | undefined): number {
  if (value === undefined) return 4;
  if (!/^\d+$/.test(value)) throw usage('--scale must be an integer between 1 and 8');
  const scale = Number(value);
  if (!Number.isSafeInteger(scale) || scale < 1 || scale > 8) {
    throw usage('--scale must be an integer between 1 and 8');
  }
  return scale;
}

function parseBackground(value: string | undefined): GuideBackground {
  if (value === undefined) return 'transparent';
  if (value !== 'transparent' && !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw usage('--bg must be transparent or #rrggbb');
  }
  return value === 'transparent' ? 'transparent' : (value as `#${string}`);
}

function parseFrames(value: string | undefined): number {
  if (value === undefined) throw usage('missing required flag --frames');
  if (!/^\d+$/.test(value)) throw usage('--frames must be an integer between 1 and 16');
  const frames = Number(value);
  if (!Number.isSafeInteger(frames) || frames < 1 || frames > 16) {
    throw usage('--frames must be an integer between 1 and 16');
  }
  return frames;
}

function parseActionId(value: string | undefined): string {
  if (value === undefined || value.length === 0) throw usage('missing required flag --id');
  if (!ACTION_ID_PATTERN.test(value) || (PRESET_ACTION_IDS as readonly string[]).includes(value)) {
    throw usage('--id must match ^[a-z][a-z0-9_]{0,31}$ and must not be a preset id');
  }
  return value;
}

export function parseGuideArgs(args: readonly string[]): GuideRequest {
  const { positionals, values, booleans } = parseCommandArgs(args, {
    values: VALUE_FLAGS,
    booleans: BOOLEAN_FLAGS,
  });
  if (positionals.length > 0) throw usage('guide accepts no positional arguments');
  const subject = values.get('--subject') ?? 'character';
  if (subject !== 'character' && subject !== 'action') throw usage('--subject must be character or action');
  const out = values.get('--out');
  if (out === undefined || out.length === 0) throw usage('missing required flag --out');
  const background = parseBackground(values.get('--bg'));
  if (subject === 'character') {
    if (booleans.size > 0 || values.has('--id') || values.has('--name') || values.has('--frames')) {
      throw usage('action guide flags require --subject action');
    }
    return {
      subject,
      out,
      background,
      scale: parseScale(values.get('--scale')),
    };
  }
  if (values.has('--scale')) throw usage('--scale is only valid for --subject character');
  const name = values.get('--name');
  if (name === undefined || name.trim().length === 0) throw usage('missing required flag --name');
  if (booleans.has('--masks') && booleans.has('--no-masks')) {
    throw usage('--masks and --no-masks are mutually exclusive');
  }
  return {
    subject,
    out,
    background,
    actionId: parseActionId(values.get('--id')),
    name,
    frames: parseFrames(values.get('--frames')),
    loop: booleans.has('--loop'),
    masks: !booleans.has('--no-masks'),
  };
}

export async function runGuide(request: GuideRequest): Promise<GuideResult> {
  const guide = request.subject === 'character'
    ? buildCharacterGuide({ background: request.background, scale: request.scale })
    : buildActionGuide({
        actionId: request.actionId,
        name: request.name,
        frames: request.frames,
        background: request.background,
        masks: request.masks,
        loop: request.loop,
      });
  await mkdir(request.out, { recursive: true });
  for (const image of guide.images) {
    await writeFile(join(request.out, image.name), image.png);
  }
  await writeFile(join(request.out, 'prompt-template.md'), guide.prompt.text, 'utf8');
  await writeFile(join(request.out, 'prompt-template.json'), canonicalStringify(guide.prompt), 'utf8');
  return {
    out: request.out,
    files: [...guide.images.map((image) => image.name), 'prompt-template.md', 'prompt-template.json'],
    schema: guide.prompt.schema,
  };
}
