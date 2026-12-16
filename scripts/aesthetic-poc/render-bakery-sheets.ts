import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compilePixelCharacter } from '../../packages/pixel/src/index.ts';
import { bakeCharacter, validateBakeSpec, type BakeActionId, type BakeRigSpec } from '../../packages/bakery/src/index.ts';
import { composeContact, composeSheet, encodePng, parseCliArgs, type RgbaImage } from './lib.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = resolve(HERE, '../../packages/bakery/test/fixtures/rig-vanguard.json');
const TIERS = [48, 72, 128, 256] as const;
const DIRECTIONS = ['e', 'ne', 'n', 's', 'se', 'w', 'sw', 'nw'] as const;

interface Row {
  readonly action: BakeActionId;
  readonly frameIndex: number;
  readonly label: string;
}

function rowsFor(tier: (typeof TIERS)[number]): Row[] {
  const rows: Row[] = [
    { action: 'idle', frameIndex: 0, label: 'idle 0' },
    { action: 'attack', frameIndex: 1, label: 'attack 1' },
    { action: 'attack', frameIndex: 2, label: 'attack 2' },
    { action: 'attack', frameIndex: 3, label: 'attack 3' },
  ];
  if (tier !== 48) {
    rows.push(
      { action: 'slash', frameIndex: 1, label: 'l1' },
      { action: 'slash', frameIndex: 2, label: 'l2' },
      { action: 'slash', frameIndex: 3, label: 'l3' },
    );
  }
  return rows;
}

function main(): void {
  const args = parseCliArgs(process.argv.slice(2));
  const researchArg = args.research;
  if (!researchArg) throw new Error('Usage: node scripts/aesthetic-poc/render-bakery-sheets.ts --research <dir>');
  const researchDir = resolve(researchArg);
  const outDir = join(researchDir, 'bakery');
  mkdirSync(outDir, { recursive: true });
  const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8')) as BakeRigSpec;
  const written: Array<{ tier: number; sheet: string; contact: string; specklePct: number[]; timingMs: number }> = [];

  for (const tier of TIERS) {
    const actions: BakeActionId[] = tier === 48 ? ['idle', 'attack'] : ['idle', 'attack', 'slash'];
    const spec = validateBakeSpec({ ...fixture, tier, facing: '8dir', actions });
    const result = bakeCharacter(spec);
    const rows = rowsFor(tier);
    const cells: RgbaImage[][] = rows.map((row) =>
      DIRECTIONS.map((direction) => {
        const compiled = compilePixelCharacter(result.bundle, { facing: direction });
        const frame = compiled.frames[row.action][row.frameIndex];
        if (!frame) throw new Error(`missing frame ${row.action}.${row.frameIndex}@${direction} for tier ${tier}`);
        return { width: frame.width, height: frame.height, rgba: frame.rgba };
      }),
    );
    const sheet = composeSheet(cells);
    const labels = rows.map((row) => `t${tier} / ${row.label}`);
    const contact = composeContact(sheet, tier, labels);
    const sheetPath = join(outDir, `sheet-${tier}.png`);
    const contactPath = join(outDir, `contact-${tier}.png`);
    writeFileSync(sheetPath, encodePng(sheet.width, sheet.height, sheet.rgba));
    writeFileSync(contactPath, encodePng(contact.width, contact.height, contact.rgba));
    written.push({
      tier,
      sheet: sheetPath,
      contact: contactPath,
      specklePct: result.cel.map((report) => report.specklePct),
      timingMs: Math.round(result.timingMs),
    });
  }
  console.log(JSON.stringify({ outDir, written }, null, 2));
}

main();
