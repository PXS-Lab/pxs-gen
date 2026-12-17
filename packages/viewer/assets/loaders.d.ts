import type { ActionExtension, V2Bundle, V2Issue } from '@pxs-gen/protocol';

export interface ViewerInput {
  bundle: V2Bundle & { actionExtensions: ActionExtension[] };
  diagnostics: V2Issue[];
}
export function loadViewerFile(file: File): Promise<ViewerInput>;
export function loadViewerFiles(files: readonly File[]): Promise<ViewerInput>;
export function loadViewerZip(file: File): Promise<ViewerInput>;
export function loadViewerExtensions(files: readonly File[]): Promise<{
  bundlePatch: { actionExtensions: ActionExtension[] };
  diagnostics: V2Issue[];
}>;
