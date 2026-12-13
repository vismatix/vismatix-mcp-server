import { createServer as createHttpServer } from 'node:http';
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { createMcpServer } from './server.js';

export async function startStdioServer(): Promise<void> {
  const server = createMcpServer();
  await server.connect(new StdioServerTransport());
}

export async function startHttpServer(): Promise<void> {
  const host = process.env.VISMATIX_MCP_HOST ?? '127.0.0.1';
  const port = parsePort(process.env.VISMATIX_MCP_PORT ?? '3333');
  if (host !== '127.0.0.1' && host !== '::1') {
    throw new Error('The optional HTTP transport may bind only to a loopback address.');
  }

  const listener = createHttpServer(async (request, response) => {
    const requestPath = requestPathname(request.url, host);
    if (requestPath !== '/mcp') {
      response.writeHead(404).end();
      return;
    }

    const mcpServer = createMcpServer();
    const transport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    response.once('close', () => {
      void transport.close();
      void mcpServer.close();
    });

    try {
      await mcpServer.connect(transport);
      await transport.handleRequest(request, response);
    } catch {
      if (!response.headersSent) {
        response.writeHead(500).end('MCP request failed.');
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(port, host, resolve);
  });
  process.stderr.write(`Vismatix MCP Streamable HTTP listening on http://${host}:${port}/mcp\n`);
}

export function requestPathname(requestUrl: string | undefined, host: string): string {
  const urlHost = host === '::1' ? '[::1]' : host;
  return new URL(requestUrl ?? '/', `http://${urlHost}`).pathname;
}

function parsePort(value: string): number {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('VISMATIX_MCP_PORT must be an integer from 1024 through 65535.');
  }
  return port;
}
