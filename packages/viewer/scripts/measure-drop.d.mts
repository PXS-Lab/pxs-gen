import type { ChildProcess } from 'node:child_process';

import type { ViewerServer, ViewerServerOptions } from '../src/index.ts';

export interface MeasurementBrowser {
  child: ChildProcess;
  profileDir: string;
  endpoint: Promise<string>;
  executable: string;
}

export interface MeasurementCdp {
  send(method: string, params?: Record<string, unknown>): Promise<unknown>;
  once(method: string, timeoutMs?: number): Promise<unknown>;
  on(method: string, listener: (params: Record<string, unknown>) => void): () => void;
  close(): void;
}

export interface MeasurementSession {
  server: ViewerServer;
  cdp: MeasurementCdp;
}

export function withMeasurementSession<T>(
  options: {
    distDir: string;
    createServer?: (options: ViewerServerOptions) => Promise<ViewerServer>;
    launchBrowser?: () => MeasurementBrowser;
    findPage?: (wsUrl: string) => Promise<{ webSocketDebuggerUrl: string }>;
    connect?: (wsUrl: string) => Promise<MeasurementCdp>;
  },
  run: (session: MeasurementSession) => Promise<T> | T,
): Promise<T>;
