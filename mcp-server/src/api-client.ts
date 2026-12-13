import { randomUUID } from 'node:crypto';

const API_BASE = 'https://vismatix.online/api/v3/';
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ApiRequest = {
  method: HttpMethod;
  path: string;
  query: Record<string, unknown>;
  body?: Record<string, unknown> | undefined;
  requiresAuth?: boolean;
  idempotencyKey?: string | undefined;
};

export type ApiClientOptions = {
  accessToken?: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export class VismatixApiClient {
  private readonly accessToken: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: ApiClientOptions = {}) {
    this.accessToken = options.accessToken?.trim() || undefined;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async request(request: ApiRequest): Promise<unknown> {
    if (!isSafeApiPath(request.path)) {
      throw new Error('Invalid API v3 path.');
    }
    if (request.requiresAuth !== false && !this.accessToken) {
      throw new Error('Set VISMATIX_API_KEY or VISMATIX_OAUTH_ACCESS_TOKEN for this operation.');
    }

    const url = new URL(request.path.slice(1), API_BASE);
    for (const [key, value] of Object.entries(request.query)) {
      appendQueryValue(url.searchParams, key, value);
    }

    const headers = new Headers({ accept: 'application/json' });
    if (request.requiresAuth !== false && this.accessToken) {
      headers.set('authorization', `Bearer ${this.accessToken}`);
    }
    if (request.body !== undefined) {
      headers.set('content-type', 'application/json');
    }
    if (request.method !== 'GET' && request.method !== 'DELETE') {
      const idempotencyKey = request.idempotencyKey || randomUUID();
      headers.set('Idempotency-Key', idempotencyKey);
    }

    let response: Response;
    const requestInit: RequestInit = {
      method: request.method,
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(this.timeoutMs),
    };
    if (request.body !== undefined) {
      requestInit.body = JSON.stringify(request.body);
    }
    try {
      response = await this.fetchImpl(url, requestInit);
    } catch {
      throw new Error('Vismatix API request failed; check connectivity and credentials.');
    }

    const responseText = await readBoundedResponse(response);
    const parsedBody = parseResponse(responseText, response.headers.get('content-type'));
    if (!response.ok) {
      throw new VismatixApiError(response.status, redactErrorBody(parsedBody));
    }
    return parsedBody;
  }
}

export class VismatixApiError extends Error {
  readonly status: number;
  readonly responseBody: unknown;

  constructor(status: number, responseBody: unknown) {
    super(`Vismatix API returned HTTP ${status}.`);
    this.name = 'VismatixApiError';
    this.status = status;
    this.responseBody = responseBody;
  }
}

function isSafeApiPath(path: string): boolean {
  return path.startsWith('/')
    && !path.startsWith('//')
    && !path.includes('\\')
    && !path.includes('..')
    && !path.includes('?')
    && !path.includes('#')
    && /^[A-Za-z0-9_/%{}-]+$/.test(path);
}

function appendQueryValue(params: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') {
        params.append(key, String(item));
      }
    }
    return;
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    params.set(key, String(value));
  }
}

async function readBoundedResponse(response: Response): Promise<string> {
  if (!response.body) {
    return '';
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    byteLength += value.byteLength;
    if (byteLength > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error('Vismatix API response exceeded the configured size limit.');
    }
    chunks.push(value);
  }
  const output = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(output);
}

function parseResponse(text: string, contentType: string | null): unknown {
  if (text.length === 0) {
    return null;
  }
  if (contentType?.toLowerCase().includes('json')) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return { message: 'The API returned an invalid JSON response.' };
    }
  }
  return text;
}

function redactErrorBody(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactErrorBody);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }

  return Object.fromEntries(Object.entries(value).map(([key, child]) => {
    if (/(?:access[_-]?token|api[_-]?key|authorization|password|secret|credential)/i.test(key)) {
      return [key, '[redacted]'];
    }
    return [key, redactErrorBody(child)];
  }));
}
