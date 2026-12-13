import { startHttpServer, startStdioServer } from './transports.js';

async function main(): Promise<void> {
  if (process.env.VISMATIX_MCP_TRANSPORT === 'http') {
    await startHttpServer();
    return;
  }
  await startStdioServer();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Server startup failed.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
