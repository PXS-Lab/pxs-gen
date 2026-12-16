import { isRef, onBeforeUnmount, onMounted, ref, toRaw, toValue, watch } from 'vue';
import type { MaybeRefOrGetter, Ref } from 'vue';
import { compileV2Character } from 'pxs-gen/pixel';
import type { V2Character } from 'pxs-gen/pixel';
import type { V2Bundle } from 'pxs-gen/protocol';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';
import type { FrameScheduler } from 'pxs-gen/render-canvas2d';

export interface UsePxsCharacterOptions {
  bundle: MaybeRefOrGetter<V2Bundle>;
  action?: MaybeRefOrGetter<string | undefined>;
  scheduler?: MaybeRefOrGetter<FrameScheduler | undefined>;
  onController?: ((controller: CharacterController | null) => void) | Ref<((controller: CharacterController | null) => void) | undefined>;
  onCharacter?: ((character: V2Character | null) => void) | Ref<((character: V2Character | null) => void) | undefined>;
}

type CallbackOption<T> = ((value: T) => void) | Ref<((value: T) => void) | undefined> | undefined;

function resolveCallback<T>(option: CallbackOption<T>): ((value: T) => void) | undefined {
  if (!option) return undefined;
  return isRef(option) ? option.value : option;
}

export function usePxsCharacter(options: UsePxsCharacterOptions): { canvasRef: Ref<HTMLCanvasElement | null> } {
  const { bundle, action, scheduler, onController, onCharacter } = options;
  const canvasRef = ref<HTMLCanvasElement | null>(null);
  let character: V2Character | null = null;
  let controller: CharacterController | null = null;

  function mountController(): void {
    const canvas = canvasRef.value;
    if (!canvas) return;
    const activeBundle = toRaw(toValue(bundle));
    const activeCharacter = compileV2Character(activeBundle);
    const context = canvas.getContext('2d');
    const activeController = new CharacterController({
      character: activeCharacter,
      scheduler: toValue(scheduler),
      onFrame: (_sample, frame) => {
        if (!frame) return;
        if (canvas.width !== frame.width) canvas.width = frame.width;
        if (canvas.height !== frame.height) canvas.height = frame.height;
        if (context) drawFrame(context, frame);
      },
    });
    character = activeCharacter;
    controller = activeController;
    resolveCallback(onController)?.(activeController);
    resolveCallback(onCharacter)?.(activeCharacter);
    try {
      const initialAction = toValue(action);
      if (initialAction) activeController.setAction(initialAction);
      activeController.start();
    } catch (error) {
      unmountController();
      throw error;
    }
  }

  function unmountController(): void {
    controller?.stop();
    controller = null;
    character = null;
    resolveCallback(onController)?.(null);
    resolveCallback(onCharacter)?.(null);
  }

  onMounted(mountController);

  watch([() => toValue(bundle), () => toValue(scheduler)], () => {
    unmountController();
    mountController();
  });

  watch(
    () => toValue(action),
    (nextAction) => {
      if (!nextAction || !controller) return;
      controller.setAction(nextAction);
    },
  );

  onBeforeUnmount(unmountController);

  return { canvasRef };
}
