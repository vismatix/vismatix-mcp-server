# Vismatix Agent Packs

Client setup sources and reproducible ZIP bundles. The pack files contain public Vismatix reference material and client configuration examples only; credentials are supplied by the user at runtime and are never included in an archive.

## Included clients

- Claude Code
- Codex CLI
- Cursor
- Windsurf
- VS Code Copilot
- Gemini CLI
- ChatGPT-compatible portable MCP package

Client-specific connection examples are maintained in `examples/` and use the hosted Streamable HTTP MCP endpoint; the local stdio server is configured separately. Configuration formats are not interchangeable. ChatGPT's setup is explicitly described as a portable package; availability of custom MCP connections and ZIP imports depends on the user's workspace and product settings.

## Build the bundles

From `mcp-server/`, run:

```bash
npm run packs:build
```

The command uses the system `zip` utility and writes `universal-agent-pack.zip` and `chatgpt-plugin.zip` under `agent-packs/downloads/`. Their source files are `universal-agent-pack/` and `chatgpt-plugin/`; client-specific connection examples are maintained in `examples/`. Inspect generated archives before sharing them; no runtime credentials or `.env` files are part of the inputs.
