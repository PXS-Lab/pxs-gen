import { isRef, onBeforeUnmount, onMounted, ref, toRaw, toValue, watch } from 'vue';
import type { MaybeRefOrGetter, Ref } from 'vue';
import { LiveCharacterBank } from 'pxs-gen/pixel';
import type { CharacterBundle } from 'pxs-gen/protocol';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';
import type { FrameScheduler } from 'pxs-gen/render-canvas2d';
import { Runtime } from 'pxs-gen/runtime';

export interface UsePxsCharacterOptions {
  bundle: MaybeRefOrGetter<CharacterBundle>;
  action?: MaybeRefOrGetter<string | undefined>;
  scheduler?: MaybeRefOrGetter<FrameScheduler | undefined>;
  onController?: ((controller: CharacterController | null) => void) | Ref<((controller: CharacterController | null) => void) | undefined>;
  onRuntime?: ((runtime: Runtime | null) => void) | Ref<((runtime: Runtime | null) => void) | undefined>;
}

type CallbackOption<T> = ((value: T) => void) | Ref<((value: T) => void) | undefined> | undefined;

function resolveCallback<T>(option: CallbackOption<T>): ((value: T) => void) | undefined {
  if (!option) return undefined;
  return isRef(option) ? option.value : option;
}

export function usePxsCharacter(options: UsePxsCharacterOptions): { canvasRef: Ref<HTMLCanvasElement | null> } {
  const { bundle, action, scheduler, onController, onRuntime } = options;
  const canvasRef = ref<HTMLCanvasElement | null>(null);
  let runtime: Runtime | null = null;
  let controller: CharacterController | null = null;

  function mountController(): void {
    const canvas = canvasRef.value;
    if (!canvas) return;
    const activeBundle = toRaw(toValue(bundle));
    const activeRuntime = new Runtime({ bundle: activeBundle, seed: 0, fixedDtMs: 16 });
    const bank = new LiveCharacterBank(activeBundle, { maxEntries: 1 });
    const context = canvas.getContext('2d');
    const activeController = new CharacterController({
      runtime: activeRuntime,
      bank,
      scheduler: toValue(scheduler),
      onFrame: (_sample, frame) => {
        if (!context || !frame) return;
        if (canvas.width !== frame.width) canvas.width = frame.width;
        if (canvas.height !== frame.height) canvas.height = frame.height;
        drawFrame(context, frame);
      },
    });
    runtime = activeRuntime;
    controller = activeController;
    resolveCallback(onController)?.(activeController);
    resolveCallback(onRuntime)?.(activeRuntime);
    try {
      const initialAction = toValue(action);
      if (initialAction) activeRuntime.request({ kind: 'action', action: initialAction });
      activeController.start();
    } catch (error) {
      unmountController();
      throw error;
    }
  }

  function unmountController(): void {
    controller?.stop();
    controller = null;
    runtime = null;
    resolveCallback(onController)?.(null);
    resolveCallback(onRuntime)?.(null);
  }

  onMounted(mountController);

  watch([() => toValue(bundle), () => toValue(scheduler)], () => {
    unmountController();
    mountController();
  });

  watch(
    () => toValue(action),
    (nextAction) => {
      if (!nextAction || !runtime) return;
      runtime.request({ kind: 'action', action: nextAction });
    },
  );

  onBeforeUnmount(unmountController);

  return { canvasRef };
}
