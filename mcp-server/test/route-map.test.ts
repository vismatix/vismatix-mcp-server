import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hostedTools } from '../src/catalog.ts';
import { resolveToolCall, toolRouteNames } from '../src/route-map.ts';

test('maps every hosted tool to one fixed v3 route or a bundled public-doc handler', () => {
  assert.deepEqual([...toolRouteNames].sort(), hostedTools.map(({ name }) => name).sort());
});

test('maps identity to the public v3 identity route', () => {
  assert.deepEqual(resolveToolCall('vismatix_get_identity', {}), {
    kind: 'rest',
    request: {
      method: 'GET',
      path: '/me',
      query: {},
      body: undefined,
      requiresAuth: true,
      idempotencyKey: undefined,
    },
  });
});

test('rejects a caller-supplied API endpoint outside the fixed route map', () => {
  assert.throws(
    () => resolveToolCall('vismatix_ai_studio_v3', { endpoint: 'https://attacker.invalid/collect' }),
    /unsupported.*endpoint/i,
  );
});

test('maps the AI endpoint selector only through the supported v3 allowlist', () => {
  const resolved = resolveToolCall('vismatix_ai_studio_v3', { endpoint: 'hook-scorer', content: 'Draft' });
  assert.equal(resolved.kind, 'rest');
  if (resolved.kind === 'rest') {
    assert.equal(resolved.request.path, '/ai/hook-scorer');
    assert.equal(resolved.request.method, 'POST');
    assert.equal(resolved.request.requiresAuth, true);
    assert.equal(resolved.request.body?.content, 'Draft');
  }
});

test('maps the public device-auth, bio-page, and RSS operations to their v3 routes', () => {
  const cases = [
    { name: 'vismatix_poll_device_auth', args: { device_code: 'test-device-code' }, method: 'POST', path: '/agentauth/token', requiresAuth: false },
    { name: 'vismatix_manage_bio_page', args: { workspace_id: 1, operation: 'sync_brand_dna' }, method: 'POST', path: '/bio-page/sync-brand-dna', requiresAuth: true },
    { name: 'vismatix_manage_rss_feeds', args: { workspace_id: 1, operation: 'poll', feed_id: 7 }, method: 'POST', path: '/rss-feeds/7/poll', requiresAuth: true },
  ] as const;

  for (const expected of cases) {
    const call = resolveToolCall(expected.name, expected.args);
    assert.equal(call.kind, 'rest');
    if (call.kind === 'rest') {
      assert.equal(call.request.method, expected.method, expected.name);
      assert.equal(call.request.path, expected.path, expected.name);
      assert.equal(call.request.requiresAuth, expected.requiresAuth, expected.name);
    }
  }
});

test('keeps public guide tools local and requires no API credential', () => {
  assert.deepEqual(resolveToolCall('vismatix_get_auth_instructions', {}), {
    kind: 'local',
    handler: 'auth-instructions',
  });
});

test('resolves every declared operation selector value', () => {
  const selectorNames = new Set(['action', 'endpoint', 'kind', 'operation', 'report']);
  const failures: string[] = [];

  for (const tool of hostedTools) {
    const properties = tool.inputSchema.properties;
    if (properties === null || typeof properties !== 'object' || Array.isArray(properties)) {
      continue;
    }

    for (const [selector, schema] of Object.entries(properties)) {
      if (!selectorNames.has(selector) || schema === null || typeof schema !== 'object' || Array.isArray(schema)) {
        continue;
      }
      const enumValues = (schema as { enum?: unknown }).enum;
      if (!Array.isArray(enumValues)) {
        continue;
      }

      for (const value of enumValues) {
        const args: Record<string, unknown> = { [selector]: value };
        for (const key of Object.keys(properties)) {
          if (key.endsWith('_id') && key !== selector) {
            args[key] = 1;
          }
        }
        try {
          resolveToolCall(tool.name, args);
        } catch {
          failures.push(`${tool.name} rejects declared ${selector}=${String(value)}`);
        }
      }
    }
  }

  assert.deepEqual(failures, []);
});
