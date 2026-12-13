# n8n templates

Importable starter workflows for the public Vismatix REST API v3. The included templates are deliberately credential-free; they refer to a named n8n Header Auth credential instead of embedding a key.

## Setup

1. Import a JSON workflow from [`templates/`](templates/).
2. In n8n, create a Header Auth credential named `Vismatix API` with header `Authorization` and value `Bearer <your Vismatix API key>`.
3. Assign that credential to the HTTP Request nodes, save, then review each workflow before enabling it.
4. Keep credentials in n8n's credential store. Do not put keys in node parameters, workflow exports, Git, prompts, or chat messages.

Templates use only `https://vismatix.online/api/v3`. The read-only examples inspect identity, projects, and Matrix data. The optional draft example writes a draft post only; it does not schedule or publish. API scopes, project boundaries, plan requirements, and idempotency rules still apply.

These JSON files are portable workflow examples, not a claim that every n8n version has been tested. Review node versions and credentials after importing into your installed n8n release. The API contract is available in [`../specs/openapi.json`](../specs/openapi.json).
