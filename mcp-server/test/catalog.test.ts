import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hostedTools } from '../src/catalog.ts';

test('loads the exact 84-tool public MCP catalog with unique names', () => {
  assert.equal(hostedTools.length, 84);
  assert.equal(new Set(hostedTools.map(({ name }) => name)).size, 84);
  assert.equal(hostedTools[0]?.name, 'vismatix_get_identity');
  assert.equal(hostedTools.at(-1)?.name, 'compare_competitor_cadence');
  assert.ok(hostedTools.every((tool) => tool.description.length > 0));
  assert.ok(hostedTools.every((tool) => tool.inputSchema.type === 'object'));
});

test('preserves empty schema properties exactly as published', () => {
  const tool = hostedTools.find(({ name }) => name === 'vismatix_get_identity');
  assert.ok(tool);
  assert.deepEqual(tool.inputSchema.properties, []);
});
