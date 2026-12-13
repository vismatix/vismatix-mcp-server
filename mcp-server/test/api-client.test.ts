import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VismatixApiClient } from '../src/api-client.ts';

test('sends authenticated requests only to the fixed public API v3 origin', async () => {
  let requestedUrl = '';
  let requestInit: RequestInit | undefined;
  const client = new VismatixApiClient({
    accessToken: 'test-bearer-token',
    fetchImpl: async (input, init) => {
      requestedUrl = String(input);
      requestInit = init;
      return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
    },
  });

  await client.request({ method: 'GET', path: '/me', query: {} });

  assert.equal(requestedUrl, 'https://vismatix.online/api/v3/me');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), 'Bearer test-bearer-token');
  assert.equal(requestInit?.redirect, 'error');
});

test('rejects non-v3 paths before making an HTTP request', async () => {
  let fetchCalled = false;
  const client = new VismatixApiClient({
    accessToken: 'test-bearer-token',
    fetchImpl: async () => {
      fetchCalled = true;
      return new Response('{}');
    },
  });

  await assert.rejects(client.request({ method: 'GET', path: '//attacker.invalid/me', query: {} }), /invalid API v3 path/i);
  assert.equal(fetchCalled, false);
});

test('rejects redirects instead of forwarding authorization to another origin', async () => {
  const client = new VismatixApiClient({
    accessToken: 'test-bearer-token',
    fetchImpl: async (_input, init) => {
      assert.equal(init?.redirect, 'error');
      throw new TypeError('redirect blocked');
    },
  });

  await assert.rejects(client.request({ method: 'GET', path: '/me', query: {} }), /request failed/i);
});

test('does not disclose the bearer credential in request errors', async () => {
  const secret = 'test-secret-that-must-not-appear';
  const client = new VismatixApiClient({
    accessToken: secret,
    fetchImpl: async () => {
      throw new Error(`request failed using ${secret}`);
    },
  });

  await assert.rejects(client.request({ method: 'GET', path: '/me', query: {} }), (error: Error) => {
    assert.doesNotMatch(error.message, new RegExp(secret));
    return true;
  });
});
