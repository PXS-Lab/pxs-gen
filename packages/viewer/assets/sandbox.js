import { BehaviorTreeRunner } from 'pxs-gen/runtime';

export function layoutTree(tree) {
  const nodes = [];
  const visit = (node, depth, parentId) => {
    nodes.push({ id: node.id, type: node.type, depth, parentId });
    for (const child of node.children ?? []) visit(child, depth + 1, node.id);
    if (node.child) visit(node.child, depth + 1, node.id);
  };
  visit(tree.root, 0, null);
  return nodes;
}

export function createSandboxDriver({ runtime, tree, seed, fixedDtMs }) {
  const runner = new BehaviorTreeRunner({ runtime, tree, seed, fixedDtMs });
  const sensors = {};
  const pulses = new Map();

  function setSensor(key, value) {
    sensors[key] = value;
    pulses.delete(key);
  }

  function pulse(key, ticks) {
    if (ticks <= 0) {
      pulses.delete(key);
      delete sensors[key];
      return;
    }
    sensors[key] = 1;
    pulses.set(key, ticks);
  }

  function tick() {
    for (const [key, remaining] of pulses) {
      if (remaining <= 0) {
        pulses.delete(key);
        delete sensors[key];
      }
    }
    const previous = runner.snapshot();
    const tickNumber = previous.tick + 1;
    const output = runner.tick({
      tick: tickNumber,
      simTimeMs: tickNumber * fixedDtMs,
      sensors: { ...sensors },
    });
    for (const [key, remaining] of pulses) {
      if (remaining <= 1) {
        pulses.delete(key);
        delete sensors[key];
      } else {
        pulses.set(key, remaining - 1);
      }
    }
    return {
      activeNodeIds: output.activeNodeIds,
      blackboard: runner.blackboard.snapshot(),
      status: output.status,
      lastTrace: output.trace,
      runner: runner.snapshot(),
    };
  }

  return { setSensor, pulse, tick };
}
