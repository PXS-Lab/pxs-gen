import { canonicalStringify } from '@pxs-gen/pipeline';

import { runExtract } from './extract.ts';
import { parseExportArgs, runExport } from './export.ts';
import { runModular } from './modular.ts';
import { runPreview } from './preview.ts';
import { runRef } from './ref.ts';
import { runRig } from './rig.ts';
import { CliError, cliError, type WorkspaceCommandResult } from './workspace-commands.ts';

const USAGE = [
  'Usage: pxs-gen preview [--port <n>] [--dist <dir>] [--slots-file <path>] [--dir <dir>]',
  '       pxs-gen preview --bundle <rig.json|file.pxsrig> --out-html <file.html> [--vfx <vfx-bank.json>] [--with-default-vfx] [--title <str>]',
  '       pxs-gen ref --list-profiles',
  '       pxs-gen ref --ref1 --profile <id> [--species <species>] --out <dir>',
  '       pxs-gen ref --id <id> --profile <id> [--dir <code|all>] [--species <species>] --out <dir>',
  '       pxs-gen ref --action <file> [--profile <id>] [--dir <R|S|E|N>] --out <dir>',
  '       pxs-gen extract --input <file> --profile <id> [--layout <1x4|2x4>] --out <dir> [--preserve-air-lift] [--auto-pitch] [--dir <R|S|E|N>]',
  '       pxs-gen rig compile --config <file> --out <file>',
  '       pxs-gen rig stats <file>',
  '       pxs-gen rig inspect <file>',
  '       pxs-gen rig transcode <file> --codec <rle-b64/1|raw-b64/1> --out <file>',
  '       pxs-gen rig pack --id <charId> --profile <id> --action <spec> [--action <spec> ...] [--base <file>] [--outfit-id <id>] [--outfit-label <label>] [--out <rig.json>] (default: <id>.rig.json in cwd)',
  '       pxs-gen rig vfx-bank --out <file.json>',
  '       pxs-gen rig starter --list',
  '       pxs-gen rig starter --id <rigId> --out <file-or-dir> [--with-vfx]',
  '       pxs-gen modular list [--assets-dir <dir>]',
  '       pxs-gen modular compile --recipe <id|path.json> [--assets-dir <dir>] [--id <charId>] [--palette <id>] [--actions <a,b,c>] [--outfit-id <id>] [--outfit-label <label>] [--hide-equipment] --out <file.pxsrig>',
  '       pxs-gen export <dir|rig.json> --out <dir> [...]',
].join('\n');

export async function main(args: readonly string[] = process.argv.slice(2), options: { distDir?: string } = {}): Promise<number> {
  try {
    const command = args[0];
    if (command === undefined) throw new CliError('USAGE', `missing command\n${USAGE}`, null, 1);
    if (command === 'preview') {
      return await runPreview(args.slice(1), options.distDir);
    }
    let output: WorkspaceCommandResult;
    if (command === 'ref') {
      output = await runRef(args.slice(1));
    } else if (command === 'extract') {
      output = await runExtract(args.slice(1));
    } else if (command === 'rig') {
      output = await runRig(args.slice(1));
    } else if (command === 'modular') {
      output = await runModular(args.slice(1));
    } else if (command === 'export') {
      const result = await runExport(parseExportArgs(args.slice(1)));
      output = { result: result.manifest, exitCode: 0 };
    } else {
      throw new CliError('USAGE', `unknown command "${command}"\n${USAGE}`, null, 1);
    }
    process.stdout.write(`${canonicalStringify(output.result)}\n`);
    return output.exitCode;
  } catch (error) {
    const failure = cliError(error);
    const { code, message, details } = failure;
    process.stderr.write(`${canonicalStringify({ code, message, details })}\n`);
    return failure.exitCode;
  }
}
