/** Public pxs-gen/2.0 pixel surface. */
export type {
  V2ActionFrames,
  V2Character,
  V2CompileOptions,
  V2Frame,
} from './v2/compile.ts';
export { compileV2Bundle, compileV2Character } from './v2/compile.ts';
export type {
  ComposedFrame,
  V2LayerTransform,
  V2LayerTransforms,
  V2ScenePart,
} from './v2/composit.ts';
export { composeV2Frame } from './v2/composit.ts';
export type { PoseCoverage, StructuralDiagnostic } from './v2/diagnostics.ts';
export { diagnoseV2Character } from './v2/diagnostics.ts';
export type { ResolvedRamp } from './ramp.ts';
export { resolveColorRamp } from './ramp.ts';
