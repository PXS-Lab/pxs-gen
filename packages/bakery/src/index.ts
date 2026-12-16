export {
  BAKE_ACTIONS,
  BakeryError,
  FACE_DETAIL,
  SHADE_BANDS,
  TIER_DETAIL,
  TIER_PROJECTION,
  YAW,
  validateBakeSpec,
} from './spec.ts';
export type {
  BakeActionId,
  BakeJoint,
  BakeJointTransform,
  BakePose,
  BakeResult,
  BakeRigSpec,
  BakeShape,
  BakeryErrorCode,
  CelReport,
  FaceDetailMinimum,
} from './spec.ts';
export { JOINT_HIERARCHY, POSE_LIBRARY, posesFor } from './pose.ts';
export { bakeCharacter, bakeToBundle } from './bake.ts';
export type { DetailDensityReport } from '@pxs-gen/craft';
