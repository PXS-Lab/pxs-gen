import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { LiveCharacterBank } from 'pxs-gen/pixel';
import type { CharacterBundle } from 'pxs-gen/protocol';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';
import type { FrameScheduler } from 'pxs-gen/render-canvas2d';
import { Runtime } from 'pxs-gen/runtime';

export interface UsePxsCharacterOptions {
  bundle: CharacterBundle;
  action?: string;
  scheduler?: FrameScheduler;
  onController?: (controller: CharacterController | null) => void;
  onRuntime?: (runtime: Runtime | null) => void;
}

export function usePxsCharacter(options: UsePxsCharacterOptions): RefObject<HTMLCanvasElement | null> {
  const { bundle, action, scheduler, onController, onRuntime } = options;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const actionRef = useRef(action);
  const onControllerRef = useRef(onController);
  const onRuntimeRef = useRef(onRuntime);
  actionRef.current = action;
  onControllerRef.current = onController;
  onRuntimeRef.current = onRuntime;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runtime = new Runtime({ bundle, seed: 0, fixedDtMs: 16 });
    const bank = new LiveCharacterBank(bundle, { maxEntries: 1 });
    const context = canvas.getContext('2d');
    const controller = new CharacterController({
      runtime,
      bank,
      scheduler,
      onFrame: (_sample, frame) => {
        if (!context || !frame) return;
        if (canvas.width !== frame.width) canvas.width = frame.width;
        if (canvas.height !== frame.height) canvas.height = frame.height;
        drawFrame(context, frame);
      },
    });
    runtimeRef.current = runtime;
    onControllerRef.current?.(controller);
    onRuntimeRef.current?.(runtime);
    try {
      if (actionRef.current) runtime.request({ kind: 'action', action: actionRef.current });
      controller.start();
    } catch (error) {
      controller.stop();
      runtimeRef.current = null;
      onControllerRef.current?.(null);
      onRuntimeRef.current?.(null);
      throw error;
    }
    return () => {
      controller.stop();
      runtimeRef.current = null;
      onControllerRef.current?.(null);
      onRuntimeRef.current?.(null);
    };
  }, [bundle, scheduler]);

  useEffect(() => {
    if (!action) return;
    runtimeRef.current?.request({ kind: 'action', action });
  }, [action]);

  return canvasRef;
}
