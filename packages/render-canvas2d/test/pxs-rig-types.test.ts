import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';

import type {
  PxsRigElement,
  PxsRigElementAttributes,
  PxsRigIntrinsicElements,
} from '../src/index.ts';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
  ? true
  : false;

const tagMapMatchesElement: Equal<HTMLElementTagNameMap['pxs-rig'], PxsRigElement> = true;
const intrinsicsMatchAttributes: Equal<
  PxsRigIntrinsicElements['pxs-rig'],
  PxsRigElementAttributes
> = true;
void tagMapMatchesElement;
void intrinsicsMatchAttributes;

const VIRTUAL_TSX_PATH = fileURLToPath(new URL('./__virtual_rig_jsx__.tsx', import.meta.url));

const JSX_SOURCE = `
import type {
  PxsRigElement,
  PxsRigElementAttributes,
  PxsRigIntrinsicElements,
} from '../src/index.ts';

declare global {
  namespace JSX {
    interface IntrinsicElements extends PxsRigIntrinsicElements {}
  }
}

const element = (
  <pxs-rig
    id="hero"
    src="/rigs/side_chibi_64_mvp/rig.json"
    vfx-src="/vfx/vfx-bank.json"
    action="cast"
    direction="R"
    outfit="default"
    weapon="spark_blade"
    hat="cap"
    main-hand="spark_blade"
    off-hand="buckler"
    float-weapon="spirit"
    back="cloak"
    palette="ember"
    scale={4}
    flip
    paused={false}
    show-vfx={true}
    hair-mode="hat"
    carry-mode="float"
    unified-outline
  />
);

// @ts-expect-error unknown attributes must be rejected
const rejected = <pxs-rig bogus="x" />;
// @ts-expect-error invalid attribute types must be rejected
const rejectedScale = <pxs-rig scale={{}} />;

const tagElement: HTMLElementTagNameMap['pxs-rig'] = element as unknown as PxsRigElement;
const attributes: PxsRigElementAttributes = {
  src: '/rig.json',
  action: 'idle',
  scale: 2,
  'show-vfx': 'true',
};
void tagElement;
void attributes;
void rejected;
void rejectedScale;
`;

test('pxs-rig types compile in TSX and augment HTMLElementTagNameMap', () => {
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    isolatedModules: true,
    verbatimModuleSyntax: true,
    allowImportingTsExtensions: true,
    jsx: ts.JsxEmit.Preserve,
    types: ['node'],
  };
  const host = ts.createCompilerHost(options);
  const originalFileExists = host.fileExists.bind(host);
  const originalReadFile = host.readFile.bind(host);
  const originalGetSourceFile = host.getSourceFile.bind(host);
  host.fileExists = (fileName) => fileName === VIRTUAL_TSX_PATH || originalFileExists(fileName);
  host.readFile = (fileName) => (fileName === VIRTUAL_TSX_PATH ? JSX_SOURCE : originalReadFile(fileName));
  host.getSourceFile = (fileName, languageVersion, onError, shouldCreateNewSourceFile) => {
    if (fileName === VIRTUAL_TSX_PATH) {
      return ts.createSourceFile(fileName, JSX_SOURCE, languageVersion, true, ts.ScriptKind.TSX);
    }
    return originalGetSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile);
  };

  const program = ts.createProgram([VIRTUAL_TSX_PATH], options, host);
  const diagnostics = ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
  assert.deepEqual(diagnostics, []);
});
