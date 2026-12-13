---
name: vismatix
description: Use when an agent needs to connect to Vismatix, inspect public API v3 contracts, use the hosted or local MCP server, or prepare safe workspace, post, matrix, Inbox, and analytics workflows.
---

# Vismatix integration skill

Use this skill to choose the right Vismatix connection, ground API calls in the published contract, and keep mutations within the user's authorized workspace and intent.

## Choose a connection

- For the simplest setup, use the hosted MCP endpoint at `https://vismatix.online/mcp` and complete the hosted OAuth flow.
- For a local open integration, build and run [`mcp-server/`](../../mcp-server/README.md). Provide `VISMATIX_API_KEY` or `VISMATIX_OAUTH_ACCESS_TOKEN` through the process environment or a client secret store.
- For direct REST work, use the public API v3 base URL `https://vismatix.online/api/v3` and the public spec in [`specs/openapi.json`](../../specs/openapi.json).
- For workflow automation, use the credential-free n8n templates in [`n8n/`](../../n8n/README.md).

## Before using workspace tools

1. Identify the credential scope with `GET /me` when it is not already known. A project-scoped key stays pinned to its project; do not try to widen that scope.
2. Confirm the active workspace, intended destination, and the user's requested outcome before a write.
3. Read the relevant workspace and post data before changing it. Keep every operation within the authenticated workspace and the API's granted abilities.
4. Create drafts for content/planning requests. Schedule only when requested. Publishing, external replies, financial changes, and destructive operations require clear authorization for that exact action.
5. Use an idempotency key for supported mutations and do not retry a possibly completed external action with a new key.
6. Report only what the latest API response confirms. A draft is not scheduled; a queued publish is not a confirmed delivery.

## MCP tool catalog

The checked-in MCP snapshot has 84 tools. It mirrors hosted tool names, descriptions, and JSON input schemas; it does not grant additional access. The local MCP adapter routes only through its fixed public REST v3 allowlist and rejects caller-selected URL/host values.

Read [`references/api-v3.md`](references/api-v3.md) for authentication and request boundaries. Read [`references/workflows.md`](references/workflows.md) for safe, draft-first sequences. For exact parameters, prefer the OpenAPI contract or the connected server's live `tools/list` response.
