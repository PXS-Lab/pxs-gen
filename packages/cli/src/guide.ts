import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import { buildCharacterGuide, type GuideBackground } from '@pxs-gen/workspace';

import { CliError, parseCommandArgs } from './workspace-commands.ts';

const VALUE_FLAGS = ['--subject', '--out', '--bg', '--scale'];

export const GUIDE_USAGE = 'Usage: pxs-gen guide --subject character --out <dir> [--bg transparent|#rrggbb] [--scale 1..8]';

export interface GuideRequest {
  subject: 'character';
  out: string;
  background: GuideBackground;
  scale: number;
}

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

export function parseGuideArgs(args: readonly string[]): GuideRequest {
  const { positionals, values } = parseCommandArgs(args, { values: VALUE_FLAGS });
  if (positionals.length > 0) throw usage('guide accepts no positional arguments');
  const subject = values.get('--subject') ?? 'character';
  if (subject !== 'character') throw usage('--subject must be character');
  const out = values.get('--out');
  if (out === undefined || out.length === 0) throw usage('missing required flag --out');
  return {
    subject,
    out,
    background: parseBackground(values.get('--bg')),
    scale: parseScale(values.get('--scale')),
  };
}

export async function runGuide(request: GuideRequest): Promise<GuideResult> {
  const guide = buildCharacterGuide({ background: request.background, scale: request.scale });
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
