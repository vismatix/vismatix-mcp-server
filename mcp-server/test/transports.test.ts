import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestPathname } from '../src/transports.ts';

test('parses request paths when the HTTP transport uses IPv6 loopback', () => {
  assert.equal(requestPathname('/mcp?method=tools/list', '::1'), '/mcp');
});
