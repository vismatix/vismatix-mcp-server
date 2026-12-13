# Vismatix MCP Server

A standalone TypeScript MCP server that mirrors the hosted Vismatix tool catalog and forwards supported operations to the public REST API v3. It uses the official Model Context Protocol TypeScript SDK; no Laravel or hosted application code is included.

## Requirements and installation

- Node.js 22.6+
- npm
- A Vismatix API key or OAuth access token for authenticated workspace operations

```bash
npm ci
npm run build
npm test
```

Set one credential in the process environment:

```bash
export VISMATIX_API_KEY="<your Vismatix API key>"
```

Alternatively, set `VISMATIX_OAUTH_ACCESS_TOKEN` to a valid OAuth bearer access token. The server sends either value only in the HTTPS Authorization header. It does not read `.env` files, print the credential, or persist it.

## Stdio

Start the server with `npm start`, or invoke `node dist/cli.js` from this directory. The process reads MCP messages from stdin and writes protocol messages to stdout. Diagnostics go to stderr.

A client can launch it as a local stdio server. Use the actual absolute path to this package in the client's configuration and provide credentials through the client's secret/environment mechanism, not in a checked-in JSON file.

## Optional local Streamable HTTP

```bash
VISMATIX_MCP_TRANSPORT=http npm start
```

The HTTP listener binds to `127.0.0.1` by default, serves `/mcp`, and uses a stateless Streamable HTTP transport. Configure `VISMATIX_MCP_HOST` only as `127.0.0.1` or `::1`; non-loopback bind values are rejected. `VISMATIX_MCP_PORT` defaults to `3333` and must be a valid unprivileged TCP port. The local listener is not an internet-facing deployment target and does not implement a separate authentication layer; protect it with local OS access controls and keep it bound to loopback.

## Routing and safety

- The API origin is fixed to `https://vismatix.online/api/v3`.
- Tool names are mapped through an exhaustive, reviewed route table. Caller data cannot set the host, scheme, or request path.
- Each tool's input is validated against the checked-in hosted JSON Schema before its handler runs.
- Redirects are rejected so bearer credentials cannot be forwarded to another origin.
- Requests have a finite timeout and response-size limit; secrets are never written to logs.
- Mutations use the tool's `idempotency_key` when provided; generated request IDs are used otherwise.
- Public documentation tools use bundled public reference files and make no outbound request.
- The API remains authoritative for authentication, permissions, plan entitlements, tenant isolation, and mutation results.

The hosted catalog snapshot is stored in `src/data/hosted-tool-catalog.json`. The tests verify 84 unique tool names, exact descriptions and schemas at the MCP wire boundary, and that every tool has either a local public-document handler or an allowlisted REST route. To review an update, compare `tools/list` from `https://vismatix.online/mcp/public` and the public OpenAPI document before changing the snapshot or route table.

## License

This package is published under the repository's MIT license. The hosted Vismatix application and backend are not included.
