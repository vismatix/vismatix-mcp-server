import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hostedTools } from '../src/catalog.ts';
import { registerTools } from '../src/server.ts';

class RecordingServer {
  readonly registered: Array<{ name: string; config: Record<string, unknown> }> = [];

  registerTool(name: string, config: Record<string, unknown>): void {
    this.registered.push({ name, config });
  }
}

test('registers all hosted tools with exact names, descriptions, and JSON input schemas', () => {
  const server = new RecordingServer();
  registerTools(server);

  assert.equal(server.registered.length, hostedTools.length);
  for (const expected of hostedTools) {
    const actual = server.registered.find(({ name }) => name === expected.name);
    assert.ok(actual, `missing tool ${expected.name}`);
    assert.equal(actual.config.description, expected.description);
    const inputSchema = actual.config.inputSchema as { '~standard'?: { jsonSchema?: { input?: () => unknown } } };
    assert.deepEqual(inputSchema['~standard']?.jsonSchema?.input?.(), expected.inputSchema, expected.name);
  }
});
