import { ID_RE, RENDER_STYLES } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';
import { RuntimeError } from './index.ts';
import type { Intent, RuntimeEvent, RuntimeSnapshot } from './index.ts';

export interface RuntimePlugin {
  id: string;
  vocabulary?: { slots?: readonly string[]; actions?: readonly string[]; styles?: readonly string[] };
  onEvent?(context: PluginContext, event: RuntimeEvent): void;
  onTick?(context: PluginContext, tick: Readonly<{ tick: number; simTimeMs: number }>): void;
}

export interface PluginContext {
  request(intent: Intent): void;
  random(): number;
  snapshot(): RuntimeSnapshot;
}

export interface PluginRegistry {
  register(plugin: RuntimePlugin): void;
  has(id: string): boolean;
  list(): readonly RuntimePlugin[];
}

const VOCAB_KINDS = ['slots', 'actions', 'styles'] as const;

export function createPluginRegistry(bundle: CharacterBundle): PluginRegistry {
  const plugins: RuntimePlugin[] = [];
  const ids = new Set<string>();
  const custom: Record<(typeof VOCAB_KINDS)[number], Set<string>> = {
    slots: new Set(),
    actions: new Set(),
    styles: new Set(),
  };
  const styleIds = new Set(RENDER_STYLES.map((style) => style.id));

  const clashesWithBundle = (kind: (typeof VOCAB_KINDS)[number], name: string): boolean => {
    if (kind === 'slots') return Object.hasOwn(bundle.rig.slots, name);
    if (kind === 'actions') {
      return (
        Object.hasOwn(bundle.actions, name) ||
        (bundle.actionMap !== undefined && Object.hasOwn(bundle.actionMap, name)) ||
        Object.values(bundle.parts).some(
          (part) => part.actionOverrides !== undefined && Object.hasOwn(part.actionOverrides, name),
        )
      );
    }
    return styleIds.has(name);
  };

  return {
    register(plugin: RuntimePlugin): void {
      if (typeof plugin.id !== 'string' || !ID_RE.test(plugin.id)) {
        throw new RuntimeError('PLUGIN_VOCAB', `plugin id "${String(plugin.id)}" is not a valid identifier`);
      }
      if (ids.has(plugin.id)) {
        throw new RuntimeError('PLUGIN_DUPLICATE', `plugin "${plugin.id}" is already registered`);
      }
      const vocabulary = plugin.vocabulary ?? {};
      for (const kind of VOCAB_KINDS) {
        const names = vocabulary[kind];
        if (names === undefined) continue;
        if (!Array.isArray(names)) {
          throw new RuntimeError('PLUGIN_VOCAB', `${kind} vocabulary must be an array of identifiers`);
        }
        for (const name of names) {
          if (typeof name !== 'string' || !ID_RE.test(name)) {
            throw new RuntimeError('PLUGIN_VOCAB', `${kind} vocabulary entry "${String(name)}" is not a valid identifier`);
          }
          if (custom[kind].has(name) || clashesWithBundle(kind, name)) {
            throw new RuntimeError('PLUGIN_VOCAB', `${kind} vocabulary entry "${name}" clashes with an existing vocabulary`);
          }
        }
      }
      ids.add(plugin.id);
      for (const kind of VOCAB_KINDS) {
        for (const name of vocabulary[kind] ?? []) custom[kind].add(name);
      }
      plugins.push(plugin);
    },
    has(id: string): boolean {
      return ids.has(id);
    },
    list(): readonly RuntimePlugin[] {
      return [...plugins];
    },
  };
}
