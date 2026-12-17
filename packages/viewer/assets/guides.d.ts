export interface GuideModel {
  gridSize: number;
  strongEvery: number;
  ground: { y: number };
  bodyGuide: { x: number; y: number; size: number };
}
export interface GuideLine { position: number; strong: boolean }
export interface GuideGeometry {
  frame: { x: number; y: number; width: number; height: number };
  grid: { vertical: GuideLine[]; horizontal: GuideLine[] };
  ground: { y: number };
  bodyGuide: { x: number; y: number; width: number; height: number };
}
export function buildGuideModel(): GuideModel;
export function buildGuideGeometry(model?: GuideModel): GuideGeometry;
