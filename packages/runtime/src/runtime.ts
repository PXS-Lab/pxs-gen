import {
  canonicalHash,
  canonicalStringify,
  resolveActionId,
  resolveActionTimeline,
  sampleActionElapsed,
  sampleClipState,
  validateBundle,
} from '@pxs-gen/protocol';
import type { ActionSpec, ActionTimeline, CharacterBundle, DirectionId } from '@pxs-gen/protocol';
import { RuntimeError } from './index.ts';
import type {
  AdvanceResult,
  Intent,
  PluginContext,
  PluginRegistry,
  RuntimeEvent,
  RuntimeOptions,
  RuntimePlugin,
  RuntimeSample,
  RuntimeSnapshot,
  StepResult,
  Transition,
} from './index.ts';
import { createFixedStepClock } from './clock.ts';
import type { FixedStepClock } from './clock.ts';
import { createRng } from './rng.ts';
import type { Rng } from './rng.ts';
import { assertEquip, assertFacing, assertRouteAcyclic, assertUnequip } from './slots.ts';
import { createPluginRegistry } from './plugins.ts';
import { canInterrupt, comboTarget, crossedEvents, startEvents } from './actions.ts';
import { createEventLog } from './events.ts';
import type { EventLog } from './events.ts';

interface ActionInstance {
  instance: number;
  timeline: ActionTimeline;
  elapsedMs: number;
  phase: 'active' | 'resting';
  endEmitted: boolean;
}

interface QueuedIntent {
  intent: Intent;
  key: string;
}

type Rejected = { intent: Intent; reason: 'INTERRUPT_DENIED' | 'UNKNOWN_ACTION' };

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function invalidActionConfig(bundle: CharacterBundle): string | null {
  for (const [actionId, action] of Object.entries(bundle.actions)) {
    const base = `actions.${actionId}`;
    if (!isFiniteNumber(action.priority)) return `${base}.priority must be a finite number`;
    if (typeof action.loop !== 'boolean') return `${base}.loop must be a boolean`;
    for (const field of ['durationMs', 'maxDurationMs'] as const) {
      const value: unknown = action[field];
      if (value !== undefined && (!isFiniteNumber(value) || value < 0)) {
        return `${base}.${field} must be a non-negative finite number`;
      }
    }
    if (action.events !== undefined) {
      if (!Array.isArray(action.events)) return `${base}.events must be an array`;
      for (const [index, event] of action.events.entries()) {
        if (typeof event !== 'object' || event === null || !isFiniteNumber(event.atMs)) {
          return `${base}.events.${index}.atMs must be a finite number`;
        }
      }
    }
    if (action.combo !== undefined) {
      const combo: unknown = action.combo;
      if (typeof combo !== 'object' || combo === null) return `${base}.combo must be an object`;
      const record = combo as Record<string, unknown>;
      for (const field of ['windowStartMs', 'windowEndMs'] as const) {
        if (!isFiniteNumber(record[field]) || (record[field] as number) < 0) {
          return `${base}.combo.${field} must be a non-negative finite number`;
        }
      }
      if ((record.windowStartMs as number) >= (record.windowEndMs as number)) {
        return `${base}.combo.windowStartMs must be less than windowEndMs`;
      }
      if (!Array.isArray(record.branches)) return `${base}.combo.branches must be an array`;
      for (const [index, branch] of record.branches.entries()) {
        const branchRecord =
          typeof branch === 'object' && branch !== null ? (branch as Record<string, unknown>) : undefined;
        if (
          !branchRecord ||
          typeof branchRecord.inputTag !== 'string' ||
          typeof branchRecord.nextActionId !== 'string'
        ) {
          return `${base}.combo.branches.${index} must have string inputTag and nextActionId`;
        }
      }
    }
    for (const field of ['canInterrupt', 'interruptibleBy'] as const) {
      const value: unknown = action[field];
      if (value === undefined || typeof value === 'boolean') continue;
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return `${base}.${field} must be a boolean or object`;
      }
      const record = value as Record<string, unknown>;
      const tagsField = field === 'canInterrupt' ? 'targetTags' : 'tags';
      const tags = record[tagsField];
      if (tags !== undefined && (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string'))) {
        return `${base}.${field}.${tagsField} must be an array of strings`;
      }
      const flagField = field === 'canInterrupt' ? 'lowerPriorityOnly' : 'higherPriorityOnly';
      if (record[flagField] !== undefined && typeof record[flagField] !== 'boolean') {
        return `${base}.${field}.${flagField} must be a boolean`;
      }
      if (field === 'interruptibleBy') {
        const afterMs = record.afterMs;
        if (afterMs !== undefined && (!isFiniteNumber(afterMs) || afterMs < 0)) {
          return `${base}.${field}.afterMs must be a non-negative finite number`;
        }
      }
    }
  }
  return null;
}

export class Runtime {
  private readonly bundle: CharacterBundle;
  private readonly fixedDtMs: number;
  private readonly clock: FixedStepClock;
  private readonly rng: Rng;
  private readonly registry: PluginRegistry;
  private readonly defaultActionId: string | undefined;
  private readonly log: EventLog;
  private readonly context: PluginContext;
  private readonly queue: QueuedIntent[] = [];
  private effectiveBundle: CharacterBundle;
  private tick = 0;
  private instanceCounter = 0;
  private current: ActionInstance | null = null;
  private facingDirection: DirectionId | null = null;
  private inTick = false;
  private tickEvents: RuntimeEvent[] = [];
  private customTargets = new Map<number, string>();

  constructor(options: RuntimeOptions) {
    const validation = validateBundle(options.bundle);
    if (!validation.ok) {
      const first = validation.issues.find((issue) => issue.severity === 'error');
      throw new RuntimeError('BUNDLE_INVALID', first ? `${first.code} at ${first.path}: ${first.message}` : 'bundle is invalid');
    }
    const invalid = invalidActionConfig(options.bundle);
    if (invalid) throw new RuntimeError('BUNDLE_INVALID', invalid);
    assertRouteAcyclic(options.bundle);
    this.bundle = options.bundle;
    this.clock = createFixedStepClock(options.fixedDtMs, options.maxSubsteps ?? 8);
    this.fixedDtMs = this.clock.fixedDtMs;
    this.registry = createPluginRegistry(options.bundle);
    for (const plugin of options.plugins ?? []) this.registry.register(plugin);
    this.effectiveBundle = { ...options.bundle, equipment: { ...options.bundle.equipment } };
    this.defaultActionId = options.defaultActionId;
    if (this.defaultActionId !== undefined && !resolveActionId(this.effectiveBundle, this.defaultActionId) && !this.pluginForAction(this.defaultActionId)) {
      throw new RuntimeError('UNKNOWN_ACTION', `default action "${this.defaultActionId}" does not resolve`);
    }
    this.log = createEventLog();
    this.rng = createRng(options.seed, () => this.inTick);
    this.context = {
      request: (intent: Intent) => this.request(intent),
      random: () => this.rng.random(),
      snapshot: () => this.snapshot(),
    };
  }

  get plugins(): PluginRegistry {
    return this.registry;
  }

  get facing(): DirectionId | null {
    return this.facingDirection;
  }

  request(intent: Intent): void {
    const raw: unknown = intent;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new RuntimeError('INTENT_SHAPE', 'intent must be an object');
    }
    switch (intent.kind) {
      case 'action': {
        const { action, inputTag, restart } = intent;
        if (typeof action !== 'string' || action.length === 0) throw new RuntimeError('INTENT_SHAPE', 'action intent needs an action id');
        if (inputTag !== undefined && typeof inputTag !== 'string') throw new RuntimeError('INTENT_SHAPE', 'inputTag must be a string');
        if (restart !== undefined && typeof restart !== 'boolean') throw new RuntimeError('INTENT_SHAPE', 'restart must be a boolean');
        if (!this.pluginForAction(action) && !this.actionResolvableWithPendingEquipment(action)) {
          throw new RuntimeError('UNKNOWN_ACTION', `action "${action}" does not resolve`);
        }
        const normalized: Intent = { kind: 'action', action };
        if (inputTag !== undefined) normalized.inputTag = inputTag;
        if (restart !== undefined) normalized.restart = restart;
        this.enqueue(normalized);
        return;
      }
      case 'equip': {
        const { slot, part } = intent;
        if (typeof slot !== 'string' || typeof part !== 'string') throw new RuntimeError('INTENT_SHAPE', 'equip intent needs slot and part');
        assertEquip(this.bundle, slot, part);
        this.enqueue({ kind: 'equip', slot, part });
        return;
      }
      case 'unequip': {
        const { slot } = intent;
        if (typeof slot !== 'string') throw new RuntimeError('INTENT_SHAPE', 'unequip intent needs a slot');
        assertUnequip(this.bundle, slot);
        this.enqueue({ kind: 'unequip', slot });
        return;
      }
      case 'facing': {
        const { direction } = intent;
        if (typeof direction !== 'string') throw new RuntimeError('INTENT_SHAPE', 'facing intent needs a direction');
        assertFacing(this.bundle, direction as DirectionId);
        this.enqueue({ kind: 'facing', direction });
        return;
      }
      default:
        throw new RuntimeError('INTENT_SHAPE', 'unknown intent kind');
    }
  }

  equip(slot: string, part: string): void {
    this.request({ kind: 'equip', slot, part });
  }

  unequip(slot: string): void {
    this.request({ kind: 'unequip', slot });
  }

  setFacing(direction: DirectionId): void {
    this.request({ kind: 'facing', direction });
  }

  step(fixedDtMs: number): StepResult {
    if (fixedDtMs !== this.fixedDtMs) {
      throw new RuntimeError('FIXED_DT', `step() expects fixedDtMs ${this.fixedDtMs}`);
    }
    this.tick += 1;
    const tick = this.tick;
    const simTimeMs = tick * this.fixedDtMs;
    const batch = this.queue.splice(0, this.queue.length).map((entry) => entry.intent);
    const transitions: Transition[] = [];
    const rejected: Rejected[] = [];
    this.tickEvents = [];
    this.customTargets = new Map();
    this.inTick = true;
    try {
      for (const intent of batch) this.applyIntent(intent, undefined, transitions, rejected);

      const cur = this.current;
      if (cur && cur.phase === 'active') {
        const prev = cur.elapsedMs;
        cur.elapsedMs = prev + this.fixedDtMs;
        for (const event of crossedEvents(cur.timeline, prev, cur.elapsedMs)) {
          this.emit({
            tick,
            simTimeMs,
            source: 'authored',
            type: event.type,
            actionId: cur.timeline.actionId,
            instance: cur.instance,
            elapsedMs: event.atMs,
            eventId: event.eventId,
            ...(event.payload !== undefined ? { payload: event.payload } : {}),
          });
        }
        if (cur.elapsedMs >= cur.timeline.endMs) {
          this.emit({
            tick,
            simTimeMs,
            source: 'runtime',
            type: 'action_end',
            actionId: cur.timeline.actionId,
            instance: cur.instance,
            elapsedMs: cur.timeline.endMs,
          });
          cur.elapsedMs = cur.timeline.endMs;
          cur.phase = 'resting';
          cur.endEmitted = true;
          if (this.defaultActionId !== undefined) {
            this.applyActionIntent({ kind: 'action', action: this.defaultActionId }, 'default', transitions, rejected);
          }
        }
      }

      const plugins = this.registry.list();
      for (const plugin of plugins) plugin.onTick?.(this.context, { tick, simTimeMs });
      for (const event of this.tickEvents) {
        const targetPlugin = this.customTargets.get(event.ordinal);
        for (const plugin of plugins) {
          if (targetPlugin !== undefined && plugin.id !== targetPlugin) continue;
          plugin.onEvent?.(this.context, event);
        }
      }
    } finally {
      this.inTick = false;
      this.tickEvents = [];
      this.customTargets = new Map();
    }
    return { tick, transitions, rejected };
  }

  advance(deltaMs: number): AdvanceResult {
    return this.clock.advance(deltaMs, () => {
      this.step(this.fixedDtMs);
    });
  }

  sample(): RuntimeSample | null {
    const cur = this.current;
    if (!cur) return null;
    const timeline = cur.timeline;
    const sampleElapsedMs = cur.phase === 'resting' ? timeline.endMs : sampleActionElapsed(timeline, cur.elapsedMs);
    const clip = sampleClipState(this.effectiveBundle, timeline.actionId, sampleElapsedMs, this.facingDirection ?? undefined);
    return {
      actionId: timeline.actionId,
      instance: cur.instance,
      elapsedMs: cur.elapsedMs,
      sampleElapsedMs,
      phase: cur.phase,
      clip,
    };
  }

  snapshot(): RuntimeSnapshot {
    const action = this.current
      ? {
          actionId: this.current.timeline.actionId,
          instance: this.current.instance,
          elapsedMs: this.current.elapsedMs,
          phase: this.current.phase,
        }
      : null;
    const equipment = { ...this.effectiveBundle.equipment };
    const lastEventOrdinal = this.log.lastOrdinal;
    const rngState = this.rng.state;
    const pendingIntents = this.queue.length;
    const timeline = this.current ? this.current.timeline : null;
    const stateHash = canonicalHash({
      tick: this.tick,
      simTimeMs: this.tick * this.fixedDtMs,
      lastEventOrdinal,
      action,
      timeline,
      equipment,
      facing: this.facingDirection,
      rngState,
      pendingIntents,
      pending: this.queue.map((entry) => entry.key),
    });
    return {
      tick: this.tick,
      simTimeMs: this.tick * this.fixedDtMs,
      stateHash,
      eventHash: this.log.eventHash,
      lastEventOrdinal,
      action,
      equipment,
      facing: this.facingDirection,
      rngState,
      pendingIntents,
    };
  }

  drainEvents(): RuntimeEvent[] {
    return this.log.drain();
  }

  random(): number {
    return this.rng.random();
  }

  private enqueue(intent: Intent): void {
    const key = canonicalStringify(intent);
    const last = this.queue[this.queue.length - 1];
    if (last !== undefined && last.key === key) return;
    const existing = this.queue.findIndex((entry) => entry.key === key);
    if (existing !== -1) this.queue.splice(existing, 1);
    this.queue.push({ intent, key });
  }

  private pluginForAction(actionId: string): RuntimePlugin | undefined {
    return this.registry.list().find((plugin) => plugin.vocabulary?.actions?.includes(actionId));
  }

  /**
   * A queued equip/unequip can change which action routes exist before this
   * intent is applied. Accept the id if it resolves now or at any projection
   * through the pending equipment mutations; routes that disappear before
   * apply are reported as step-time UNKNOWN_ACTION rejections.
   */
  private actionResolvableWithPendingEquipment(actionId: string): boolean {
    if (resolveActionId(this.effectiveBundle, actionId)) return true;
    const equipment = { ...this.effectiveBundle.equipment };
    for (const entry of this.queue) {
      const intent = entry.intent;
      if (intent.kind === 'equip') equipment[intent.slot] = intent.part;
      else if (intent.kind === 'unequip') delete equipment[intent.slot];
      else continue;
      if (resolveActionId({ ...this.effectiveBundle, equipment: { ...equipment } }, actionId)) return true;
    }
    return false;
  }

  private actionSpec(actionId: string): ActionSpec | undefined {
    return Object.hasOwn(this.bundle.actions, actionId) ? this.bundle.actions[actionId] : undefined;
  }

  private emit(record: Omit<RuntimeEvent, 'ordinal'>): RuntimeEvent {
    const event = this.log.emit(record);
    this.tickEvents.push(event);
    return event;
  }

  private applyIntent(
    intent: Intent,
    cause: 'default' | undefined,
    transitions: Transition[],
    rejected: Rejected[],
  ): void {
    if (intent.kind === 'equip') {
      this.effectiveBundle = {
        ...this.effectiveBundle,
        equipment: { ...this.effectiveBundle.equipment, [intent.slot]: intent.part },
      };
      return;
    }
    if (intent.kind === 'unequip') {
      const equipment = { ...this.effectiveBundle.equipment };
      delete equipment[intent.slot];
      this.effectiveBundle = { ...this.effectiveBundle, equipment };
      return;
    }
    if (intent.kind === 'facing') {
      this.facingDirection = intent.direction;
      return;
    }
    this.applyActionIntent(intent, cause, transitions, rejected);
  }

  private applyActionIntent(
    intent: { kind: 'action'; action: string; inputTag?: string; restart?: boolean },
    causeOverride: 'default' | undefined,
    transitions: Transition[],
    rejected: Rejected[],
  ): void {
    const resolved = resolveActionId(this.effectiveBundle, intent.action);
    if (!resolved) {
      const owner = this.pluginForAction(intent.action);
      if (owner) {
        const cur = this.current;
        const event = this.emit({
          tick: this.tick,
          simTimeMs: this.tick * this.fixedDtMs,
          source: 'runtime',
          type: 'custom_action',
          actionId: intent.action,
          instance: cur?.instance ?? 0,
          elapsedMs: cur?.elapsedMs ?? 0,
        });
        this.customTargets.set(event.ordinal, owner.id);
        return;
      }
      rejected.push({ intent, reason: 'UNKNOWN_ACTION' });
      return;
    }
    const actionId = resolved.actionId;
    const cur = this.current;
    const same = cur !== null && cur.timeline.actionId === actionId;
    if (cur && cur.phase === 'active') {
      const target = comboTarget(this.actionSpec(cur.timeline.actionId), cur.elapsedMs, intent.inputTag);
      if (target !== null) {
        const targetSpec = this.actionSpec(target);
        if (targetSpec) {
          this.transition(targetSpec, 'combo', transitions);
          return;
        }
      }
    }
    if (same && cur?.phase === 'active' && intent.restart !== true && causeOverride !== 'default') return;
    const nextSpec = this.actionSpec(actionId);
    if (!nextSpec) {
      rejected.push({ intent, reason: 'UNKNOWN_ACTION' });
      return;
    }

    const curSpec = cur ? this.actionSpec(cur.timeline.actionId) : undefined;
    if (cur && !curSpec) return;
    const interruptState = cur && curSpec ? { spec: curSpec, elapsedMs: cur.elapsedMs, resting: cur.phase === 'resting' } : null;
    const allowed = canInterrupt(interruptState, nextSpec);
    if (!allowed) {
      rejected.push({ intent, reason: 'INTERRUPT_DENIED' });
      return;
    }
    const cause: Transition['cause'] = causeOverride ?? (same && intent.restart === true ? 'restart' : 'request');
    this.transition(nextSpec, cause, transitions);
  }

  private transition(next: ActionSpec, cause: Transition['cause'], transitions: Transition[]): void {
    const prev = this.current;
    if (prev) {
      if (prev.phase === 'active') {
        this.emit({
          tick: this.tick,
          simTimeMs: this.tick * this.fixedDtMs,
          source: 'runtime',
          type: 'action_interrupted',
          actionId: prev.timeline.actionId,
          instance: prev.instance,
          elapsedMs: prev.elapsedMs,
        });
      } else if (!prev.endEmitted) {
        this.emit({
          tick: this.tick,
          simTimeMs: this.tick * this.fixedDtMs,
          source: 'runtime',
          type: 'action_end',
          actionId: prev.timeline.actionId,
          instance: prev.instance,
          elapsedMs: prev.timeline.endMs,
        });
        prev.endEmitted = true;
      }
    }
    this.instanceCounter += 1;
    const timeline = resolveActionTimeline(this.effectiveBundle, next.id, this.facingDirection ?? undefined);
    const instance: ActionInstance = {
      instance: this.instanceCounter,
      timeline,
      elapsedMs: 0,
      phase: 'active',
      endEmitted: false,
    };
    this.current = instance;
    this.emit({
      tick: this.tick,
      simTimeMs: this.tick * this.fixedDtMs,
      source: 'runtime',
      type: 'action_start',
      actionId: timeline.actionId,
      instance: instance.instance,
      elapsedMs: 0,
    });
    for (const event of startEvents(next)) {
      this.emit({
        tick: this.tick,
        simTimeMs: this.tick * this.fixedDtMs,
        source: 'authored',
        type: event.type,
        actionId: timeline.actionId,
        instance: instance.instance,
        elapsedMs: 0,
        eventId: event.id,
        ...(event.payload !== undefined ? { payload: event.payload } : {}),
      });
    }
    transitions.push({
      from: prev ? prev.timeline.actionId : null,
      to: timeline.actionId,
      instance: instance.instance,
      cause,
    });
  }
}
