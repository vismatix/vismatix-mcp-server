# Vismatix API v3 reference

## Base URL and authentication

The public REST API v3 base URL is `https://vismatix.online/api/v3`. Use either an API key in `Authorization: Bearer …` or a Vismatix OAuth access token in the same bearer header. Store credentials in a secure local credential manager or process environment. Never include a live key in a workflow export, repository, prompt, screenshot, or log.

Use the public OpenAPI contract at [`../../../specs/openapi.json`](../../../specs/openapi.json) for exact operation parameters and response shapes. The hosted MCP endpoint is `https://vismatix.online/mcp`; the public pre-login discovery endpoint is `https://vismatix.online/mcp/public`.

The hosted API v3 also exposes routes not listed in the OpenAPI snapshot: `POST /agentauth/device`, `POST /agentauth/token`, `GET|POST /rss-feeds`, `POST /rss-feeds/{id}/poll`, `DELETE /rss-feeds/{id}`, and `GET|PUT /bio-page` (with `POST /bio-page/sync-brand-dna`). All paths are relative to `/api/v3`; the RSS feed routes are plan-gated.

## Scope and mutation rules

- Start with `GET /me` if token scope is unknown.
- Project-scoped credentials are restricted to their authorized project. Do not infer access from a workspace ID supplied in the request.
- Let API authorization, plan and scope checks decide whether an operation is available. Do not treat available wallet balance as permission to use a feature.
- Respect API rate-limit responses and `Retry-After`. For a mutation response that may have been lost, retry only with the same idempotency key where the operation supports it.
- Confirm before publishing, sending an outbound Inbox reply, changing account/financial state, or deleting data. Do not equate an accepted or queued request with completed delivery.
- Hoxi image generation is for still images only. The API rejects video generation.

## Local MCP adapter boundary

The local MCP server forwards supported tools only to fixed `https://vismatix.online/api/v3` routes. It does not accept a URL, origin, or arbitrary route from tool arguments. It rejects HTTP redirects and does not log authorization values. A tool without a direct API operation is served from bundled public documentation rather than forwarded to another host or private service.
