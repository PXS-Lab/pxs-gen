import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { compileV2Character } from 'pxs-gen/pixel';
import type { V2Character } from 'pxs-gen/pixel';
import type { V2Bundle } from 'pxs-gen/protocol';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';
import type { FrameScheduler } from 'pxs-gen/render-canvas2d';

export interface UsePxsCharacterOptions {
  bundle: V2Bundle;
  action?: string;
  scheduler?: FrameScheduler;
  onController?: (controller: CharacterController | null) => void;
  onCharacter?: (character: V2Character | null) => void;
}

export function usePxsCharacter(options: UsePxsCharacterOptions): RefObject<HTMLCanvasElement | null> {
  const { bundle, action, scheduler, onController, onCharacter } = options;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<CharacterController | null>(null);
  const actionRef = useRef(action);
  const onControllerRef = useRef(onController);
  const onCharacterRef = useRef(onCharacter);
  actionRef.current = action;
  onControllerRef.current = onController;
  onCharacterRef.current = onCharacter;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const character = compileV2Character(bundle);
    const context = canvas.getContext('2d');
    const controller = new CharacterController({
      character,
      scheduler,
      onFrame: (_sample, frame) => {
        if (!frame) return;
        if (canvas.width !== frame.width) canvas.width = frame.width;
        if (canvas.height !== frame.height) canvas.height = frame.height;
        if (context) drawFrame(context, frame);
      },
    });
    controllerRef.current = controller;
    onControllerRef.current?.(controller);
    onCharacterRef.current?.(character);
    try {
      if (actionRef.current) controller.setAction(actionRef.current);
      controller.start();
    } catch (error) {
      controller.stop();
      controllerRef.current = null;
      onControllerRef.current?.(null);
      onCharacterRef.current?.(null);
      throw error;
    }
    return () => {
      controller.stop();
      controllerRef.current = null;
      onControllerRef.current?.(null);
      onCharacterRef.current?.(null);
    };
  }, [bundle, scheduler]);

  useEffect(() => {
    if (!action) return;
    controllerRef.current?.setAction(action);
  }, [action]);

  return canvasRef;
}
