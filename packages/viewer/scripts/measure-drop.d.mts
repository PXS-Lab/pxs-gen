import type { ChildProcess } from 'node:child_process';

import type { ViewerServer, ViewerServerOptions } from '../src/index.ts';

export interface MeasurementBrowser {
  child: ChildProcess;
  profileDir: string;
  endpoint: Promise<string>;
  executable: string;
}

export function withMeasurementSession<T>(
  options: {
    distDir: string;
    createServer?: (options: ViewerServerOptions) => Promise<ViewerServer>;
    launchBrowser?: () => MeasurementBrowser;
    findPage?: (wsUrl: string) => Promise<{ webSocketDebuggerUrl: string }>;
    connect?: (wsUrl: string) => Promise<{ close(): void }>;
  },
  run: (session: { server: ViewerServer; cdp: { close(): void } }) => Promise<T> | T,
): Promise<T>;
