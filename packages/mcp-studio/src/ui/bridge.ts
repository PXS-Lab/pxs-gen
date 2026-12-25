/**
 * JSON-RPC 2.0 host bridge for PXS Studio MCP App views.
 * Uses window.parent.postMessage and preserves the ui/message user-content contract.
 */

import { isRecord } from './guards.ts';

export const BRIDGE_PROTOCOL_VERSION = '2026-01-26';
export const UI_MESSAGE_METHOD = 'ui/message';
export const HOST_CONTEXT_CHANGED_METHOD = 'ui/notifications/host-context-changed';
export const RESOURCES_EXTENSION = 'com.google.antigravity/resources';

export interface UserMessagePayload {
  role: 'user';
  content: Array<{ type: 'text'; text: string }>;
}

export function buildUserMessagePayload(text: string): UserMessagePayload {
  return { role: 'user', content: [{ type: 'text', text: String(text) }] };
}

export function sanitizeIdentifier(value: unknown, maxLength = 64): string {
  const text = String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > maxLength ? text.slice(0, Math.max(1, maxLength - 3)) + '...' : text;
}

export function canSendChatMessage(hostCapabilities: unknown, displayMode: unknown): boolean {
  if (!isRecord(hostCapabilities)) return false;
  const message = hostCapabilities.message;
  return isRecord(message) && displayMode !== 'global';
}

export function isHostWritableContext(context: unknown): boolean {
  if (!isRecord(context)) return false;
  const ext = context[RESOURCES_EXTENSION];
  return isRecord(ext) && Boolean(ext.write);
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer?: unknown;
}

export interface BridgeWindowLike {
  parent?: { postMessage(message: unknown, targetOrigin?: string): void };
  addEventListener?: (type: string, listener: (event: { data?: unknown }) => void) => void;
  removeEventListener?: (type: string, listener: (event: { data?: unknown }) => void) => void;
}

export interface JsonRpcBridgeOptions {
  window?: BridgeWindowLike | null;
  postMessage?: (message: Record<string, unknown>) => void;
  idPrefix?: string;
  timeoutMs?: number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

type NotificationHandler = (params: Record<string, unknown>) => void;

export class JsonRpcBridge {
  private readonly pending = new Map<string | number, PendingCall>();
  private readonly handlers = new Map<string, Set<NotificationHandler>>();
  private readonly win: BridgeWindowLike | null;
  private readonly postFn?: (message: Record<string, unknown>) => void;
  private readonly idPrefix: string;
  private readonly timeoutMs: number;
  private readonly setTimer: (callback: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private seq = 0;
  private closed = false;
  hostCapabilities: Record<string, unknown> = {};
  hostContext: Record<string, unknown> = {};
  hostWritable = false;

  private readonly onMessageBound: (event: { data?: unknown }) => void;

  constructor(options: JsonRpcBridgeOptions = {}) {
    this.win = options.window !== undefined
      ? options.window
      : (typeof window !== 'undefined' ? (window as unknown as BridgeWindowLike) : null);
    this.postFn = options.postMessage;
    this.idPrefix = options.idPrefix || 'pxs';
    this.timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 15000;
    const globalSetTimeout = typeof setTimeout === 'function' ? setTimeout : undefined;
    const globalClearTimeout = typeof clearTimeout === 'function' ? clearTimeout : undefined;
    this.setTimer = options.setTimer || (globalSetTimeout ? (cb, ms) => globalSetTimeout(cb, ms) : () => undefined);
    const clearNative: (handle: unknown) => void = globalClearTimeout
      ? (handle) => globalClearTimeout(handle as number)
      : () => undefined;
    this.clearTimer = options.clearTimer || clearNative;
    this.onMessageBound = (event) => this.handleIncoming(event && event.data);
    if (this.win && typeof this.win.addEventListener === 'function') {
      this.win.addEventListener('message', this.onMessageBound);
    }
  }

  private post(message: Record<string, unknown>): void {
    if (this.postFn) {
      this.postFn(message);
      return;
    }
    if (this.win?.parent && typeof this.win.parent.postMessage === 'function') {
      this.win.parent.postMessage(message, '*');
    }
  }

  handleIncoming(data: unknown): void {
    if (!isRecord(data) || data.jsonrpc !== '2.0') return;
    const id = typeof data.id === 'string' || typeof data.id === 'number' || data.id === null ? data.id : undefined;
    if (id !== undefined && id !== null && this.pending.has(id)) {
      const entry = this.pending.get(id)!;
      this.pending.delete(id);
      if (entry.timer !== undefined) this.clearTimer(entry.timer);
      if (isRecord(data.error)) entry.reject(new Error(String(data.error.message || 'Host error')));
      else entry.resolve(data.result);
      return;
    }
    if (typeof data.method === 'string' && data.method.length > 0) {
      const params: Record<string, unknown> = isRecord(data.params) ? data.params : {};
      if (data.method === HOST_CONTEXT_CHANGED_METHOD) {
        this.adoptHostContext(params);
      }
      const payload = data.method === HOST_CONTEXT_CHANGED_METHOD ? { ...this.hostContext } : params;
      const set = this.handlers.get(data.method);
      if (set) {
        for (const handler of [...set]) handler(payload);
      }
      const anySet = this.handlers.get('*');
      if (anySet) for (const handler of [...anySet]) handler({ method: data.method, params: payload });
    }
  }

  private adoptHostContext(context: Record<string, unknown>): void {
    this.hostContext = { ...this.hostContext, ...context };
    if (typeof context.theme === 'string' && typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.theme = context.theme;
    }
    this.hostWritable = isHostWritableContext(this.hostContext);
  }

  request<T = unknown>(method: string, params?: unknown, timeoutMs?: number): Promise<T> {
    if (this.closed) return Promise.reject(new Error('Bridge is closed'));
    const id = `${this.idPrefix}-${++this.seq}`;
    return new Promise<T>((resolve, reject) => {
      const timeout = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : this.timeoutMs;
      const timer = this.setTimer(() => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        reject(new Error(`Host request timed out: ${method}`));
      }, timeout);
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      });
      const message: Record<string, unknown> = { jsonrpc: '2.0', id, method };
      if (params !== undefined) message.params = params;
      this.post(message);
    });
  }

  notify(method: string, params?: unknown): void {
    if (this.closed) return;
    const message: Record<string, unknown> = { jsonrpc: '2.0', method };
    if (params !== undefined) message.params = params;
    this.post(message);
  }

  on(method: string, handler: NotificationHandler): () => void {
    let set = this.handlers.get(method);
    if (!set) {
      set = new Set();
      this.handlers.set(method, set);
    }
    set.add(handler);
    return () => {
      set!.delete(handler);
    };
  }

  onHostContextChanged(handler: (context: Record<string, unknown>) => void): () => void {
    return this.on(HOST_CONTEXT_CHANGED_METHOD, (params) => handler(params));
  }

  async initialize(appName: string, version: string, availableDisplayModes?: string[]): Promise<unknown> {
    const raw = await this.request<unknown>('ui/initialize', {
      protocolVersion: BRIDGE_PROTOCOL_VERSION,
      appInfo: { name: appName, version },
      appCapabilities: { availableDisplayModes: availableDisplayModes || ['inline', 'fullscreen', 'pip'] },
    });
    const result = isRecord(raw) ? raw : {};
    if (isRecord(result.hostCapabilities)) this.hostCapabilities = result.hostCapabilities;
    if (isRecord(result.hostContext)) this.adoptHostContext(result.hostContext);
    this.notify('ui/notifications/initialized', {});
    return raw;
  }

  sendMessage(text: string): Promise<unknown> {
    return this.request(UI_MESSAGE_METHOD, buildUserMessagePayload(text));
  }

  sendSizeChanged(width: number, height: number): void {
    this.notify('ui/notifications/size-changed', {
      width: Math.max(1, Math.ceil(width) || 360),
      height: Math.max(1, Math.ceil(height) || 240),
    });
  }

  pendingCount(): number {
    return this.pending.size;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.win && typeof this.win.removeEventListener === 'function') {
      this.win.removeEventListener('message', this.onMessageBound);
    }
    for (const [, entry] of this.pending) {
      if (entry.timer !== undefined) this.clearTimer(entry.timer);
      entry.reject(new Error('Bridge closed'));
    }
    this.pending.clear();
    this.handlers.clear();
  }
}

export function createBridge(options?: JsonRpcBridgeOptions): JsonRpcBridge {
  return new JsonRpcBridge(options);
}
