# Vismatix Open-Core Integrations

Public, source-available integrations for connecting developer tools and automation platforms to Vismatix. This repository contains a standalone TypeScript MCP adapter, API specifications, client setup packs, an installable Vismatix skill, and n8n workflow templates. It does **not** contain the hosted Vismatix application or its private backend.

[Website](https://vismatix.online) · [Developer docs](https://vismatix.online/docs/developer/agents) · [API v3](https://vismatix.online/api/v3/openapi.json) · [Hosted MCP](https://vismatix.online/mcp) · [Security policy](SECURITY.md)

## What is included

| Path | Purpose |
| --- | --- |
| [`mcp-server/`](mcp-server/) | Standalone TypeScript MCP server using the official MCP TypeScript SDK. Supports local stdio and optional loopback-only Streamable HTTP. |
| [`specs/openapi.json`](specs/openapi.json) | Public OpenAPI 3.1 contract snapshot from the hosted REST API v3. |
| [`mcp-server/src/data/hosted-tool-catalog.json`](mcp-server/src/data/hosted-tool-catalog.json) | Public `tools/list` contract snapshot: 84 hosted tool names, descriptions, and JSON input schemas. |
| [`agent-packs/`](agent-packs/) | Client-specific setup sources and generated downloadable bundles. |
| [`chatgpt-plugin/`](chatgpt-plugin/) | Portable source/config package with clear platform compatibility notes; not an OpenAI-endorsed product or a legacy Plugin Store package. |
| [`skills/vismatix/`](skills/vismatix/) | Universal agent skill and concise public API/safety references. |
| [`n8n/`](n8n/) | Importable, credential-free workflow templates and setup notes. |
| [`sdk/`](sdk/) and [`examples/`](examples/) | Public API SDKs and client examples. |

## Run the standalone MCP server

Requirements: Node.js 22.6 or newer and npm.

```bash
cd mcp-server
npm ci
npm run build
npm test
```

Configure **one** credential in your environment:

```bash
export VISMATIX_API_KEY="<your Vismatix API key>"
```

Or provide an OAuth bearer access token:

```bash
export VISMATIX_OAUTH_ACCESS_TOKEN="<your OAuth access token>"
```

Then start the stdio server with `npm start` (from `mcp-server/`). The executable never reads `.env` files, prints credentials, or accepts a caller-selected API host. REST calls are restricted to `https://vismatix.online/api/v3`; API authorization and workspace permissions remain enforced by Vismatix.

The local server registers the 84-tool hosted catalog. Its generated contract tests compare the registered names, descriptions, and schemas with the public catalog snapshot. Tools that correspond to REST operations use a finite route map; inputs cannot override the destination host or select an arbitrary URL. Public guide tools use the bundled public documents. The client also offers an optional local Streamable HTTP transport; see [`mcp-server/README.md`](mcp-server/README.md) for bind-address and authentication guidance.

The snapshot is a point-in-time contract, not a promise that the hosted catalog will never change. Refresh it from the public endpoint only after reviewing the diff and the corresponding public OpenAPI update.

## Hosted MCP and agent packs

For most users, the hosted MCP endpoint is simpler: <https://vismatix.online/mcp>. Hosted authentication and consent are managed by Vismatix. Local MCP is intended for teams that want to inspect or run the open integration adapter themselves.

Downloadable client bundles are built from the public source folders with `npm run packs:build` (from `mcp-server/`). Setup instructions distinguish remote hosted MCP from local stdio and never embed user credentials. See [`agent-packs/README.md`](agent-packs/README.md).

## API v3 and n8n

The adapter forwards only to allowlisted public REST API v3 routes. For direct API integrations, start with [`specs/openapi.json`](specs/openapi.json) or [`examples/api-v3-quickstart.sh`](examples/api-v3-quickstart.sh). For n8n, import a template from [`n8n/templates/`](n8n/templates/) and create a local Header Auth credential in n8n; the exported JSON contains no API key.

Read-only templates are the default. Review every workflow and the Vismatix confirmation rules before enabling a mutation. A draft-creation workflow creates drafts only; it does not schedule or publish.

## Open-core and licensing boundary

The MIT license in this repository applies to the source files and documentation that are actually included here. It does not grant rights to the hosted Vismatix Studio, private application/backend code, Vismatix trademarks, customer data, or any service not distributed in this repository. API use remains subject to Vismatix terms and the permissions of the credential used.

## Contributing and security

Contributions should use only public API contracts and should not include credentials, customer data, proprietary backend code, or server-only implementation details. Report security issues privately using the process in [`SECURITY.md`](SECURITY.md); do not publish working exploit details or personal data in an issue.
