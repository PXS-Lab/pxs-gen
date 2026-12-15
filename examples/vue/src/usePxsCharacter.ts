import { onBeforeUnmount, onMounted, ref, toValue, watch } from 'vue';
import type { MaybeRefOrGetter, Ref } from 'vue';
import { LiveCharacterBank } from 'pxs-gen/pixel';
import type { CharacterBundle } from 'pxs-gen/protocol';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';
import type { FrameScheduler } from 'pxs-gen/render-canvas2d';
import { Runtime } from 'pxs-gen/runtime';

export interface UsePxsCharacterOptions {
  bundle: CharacterBundle;
  action?: MaybeRefOrGetter<string | undefined>;
  scheduler?: FrameScheduler;
  onController?: (controller: CharacterController | null) => void;
  onRuntime?: (runtime: Runtime | null) => void;
}

export function usePxsCharacter(options: UsePxsCharacterOptions): { canvasRef: Ref<HTMLCanvasElement | null> } {
  const { bundle, action, scheduler, onController, onRuntime } = options;
  const canvasRef = ref<HTMLCanvasElement | null>(null);
  let runtime: Runtime | null = null;
  let controller: CharacterController | null = null;

  onMounted(() => {
    const canvas = canvasRef.value;
    if (!canvas) return;
    const activeRuntime = new Runtime({ bundle, seed: 0, fixedDtMs: 16 });
    const bank = new LiveCharacterBank(bundle, { maxEntries: 1 });
    const context = canvas.getContext('2d');
    const activeController = new CharacterController({
      runtime: activeRuntime,
      bank,
      scheduler,
      onFrame: (_sample, frame) => {
        if (!context || !frame) return;
        if (canvas.width !== frame.width) canvas.width = frame.width;
        if (canvas.height !== frame.height) canvas.height = frame.height;
        drawFrame(context, frame);
      },
    });
    runtime = activeRuntime;
    controller = activeController;
    onController?.(activeController);
    onRuntime?.(activeRuntime);
    activeController.start();
    const initialAction = toValue(action);
    if (initialAction) activeRuntime.request({ kind: 'action', action: initialAction });
  });

  watch(
    () => toValue(action),
    (nextAction) => {
      if (!nextAction || !runtime) return;
      runtime.request({ kind: 'action', action: nextAction });
    },
  );

  onBeforeUnmount(() => {
    controller?.stop();
    controller = null;
    runtime = null;
    onController?.(null);
    onRuntime?.(null);
  });

  return { canvasRef };
}
