import { fromJsonSchema, McpServer } from '@modelcontextprotocol/server';
import type { JsonSchema } from './catalog.js';
import { hostedTools } from './catalog.js';
import { VismatixApiClient } from './api-client.js';
import { resolveToolCall } from './route-map.js';
import { runLocalTool } from './local-tools.js';

export type ToolResult = {
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
};

type ToolExecutor = (name: string, args: Record<string, unknown>) => Promise<ToolResult>;
type Registrar = Pick<McpServer, 'registerTool'>;

export function registerTools(server: Registrar, executor: ToolExecutor = createToolExecutor()): void {
  for (const tool of hostedTools) {
    server.registerTool(tool.name, {
      description: tool.description,
      inputSchema: validatedSchema(tool.inputSchema),
    }, async (args) => executor(tool.name, asArgs(args)));
  }
}

export function createMcpServer(): McpServer {
  const server = new McpServer({ name: 'vismatix-open-core', version: '1.0.0' });
  registerTools(server, createToolExecutor());
  return server;
}

export function createToolExecutor(apiClient = createApiClient()): ToolExecutor {
  return async (name, args) => {
    try {
      const call = resolveToolCall(name, args);
      const result = call.kind === 'local'
        ? runLocalTool(call.handler, args)
        : await apiClient.request(call.request);
      return { content: [{ type: 'text', text: toText(result) }] };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The tool call failed.';
      return { content: [{ type: 'text', text: message }], isError: true };
    }
  };
}

export function resolveAccessToken(environment: NodeJS.ProcessEnv = process.env): string | undefined {
  const apiKey = environment.VISMATIX_API_KEY?.trim();
  const oauthToken = environment.VISMATIX_OAUTH_ACCESS_TOKEN?.trim();
  if (apiKey && oauthToken) {
    throw new Error('Set only one of VISMATIX_API_KEY or VISMATIX_OAUTH_ACCESS_TOKEN.');
  }
  return apiKey || oauthToken || undefined;
}

function createApiClient(): VismatixApiClient {
  const accessToken = resolveAccessToken();
  return new VismatixApiClient(accessToken === undefined ? {} : { accessToken });
}

function validatedSchema(schema: JsonSchema): ReturnType<typeof fromJsonSchema> {
  const normalized = normalizeEmptyProperties(schema) as Parameters<typeof fromJsonSchema>[0];
  const standardSchema = fromJsonSchema(normalized);
  const standard = standardSchema['~standard'];
  const originalSchema = schema as Record<string, unknown>;

  return {
    ...standardSchema,
    '~standard': {
      ...standard,
      jsonSchema: {
        ...standard.jsonSchema,
        input: () => originalSchema,
        output: () => originalSchema,
      },
    },
  };
}

function normalizeEmptyProperties(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalizeEmptyProperties);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }

  return Object.fromEntries(Object.entries(value).map(([key, child]) => [
    key,
    key === 'properties' && Array.isArray(child) && child.length === 0
      ? {}
      : normalizeEmptyProperties(child),
  ]));
}

function asArgs(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

function toText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return 'The tool returned data that could not be formatted.';
  }
}
