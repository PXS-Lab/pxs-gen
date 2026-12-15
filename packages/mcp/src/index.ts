import { startServer } from './server.ts';

export { startServer, handleMessage } from './server.ts';
export { TOOLS, callTool } from './tools.ts';
export type { JsonRpcResponse } from './server.ts';

await startServer();
