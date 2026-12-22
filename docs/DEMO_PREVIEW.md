# BizPilot AI demo preview

The public preview is intentionally isolated from the live API and identity provider. It uses fictional sample data in the browser only.

## Local preview

```bash
corepack enable
pnpm install
pnpm --filter @bizpilot/web dev
```

Open `http://localhost:5173/?demo=1`.

## Deployment preview

- GitHub Pages workflow: `.github/workflows/deploy-preview.yml`
- Vercel build settings: `vercel.json`
- Build-time flag: `VITE_DEMO_MODE=1`
- GitHub Pages base path: `VITE_BASE_PATH=/bizPilot_ai/`

The demo is not connected to PostgreSQL, the REST API, or MCP. Adding customers, leads, documents and payments changes only the current browser session. Reloading the page restores the sample records.

The real authenticated dashboard remains available when demo mode is disabled and the OIDC provider and API deployment have been configured.
