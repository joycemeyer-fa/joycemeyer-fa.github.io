# Deployment & Local Preview Guide (`DEPLOYMENT.md`)

## 1. Local Testing (Before Git / GitHub Pages)
```bash
# 1. Apply SQLite migrations, sync from ../JoyceMeyer, and build dist/
npm run build:all

# 2. Run automated unit, security, and build tests
npm test

# 3. Start local static preview server on http://127.0.0.1:4173
npm run preview
```

## 2. GitHub Pages Production Setup (`joycemeyer-fa.github.io`)
1. **Repository Settings → Pages → Source:** Select **GitHub Actions**.
2. **Repository Secrets (`Settings → Secrets and variables → Actions`):**
   - Add `CONTENT_REPO_TOKEN`: Fine-Grained Personal Access Token with **read-only `Contents`** access to `amirargani/JoyceMeyer`.
3. **Repository Variables (optional, `Settings → Secrets and variables → Actions → Variables`):**
   - `SITE_URL`: `https://joycemeyer-fa.github.io` (default).
   - `BASE_PATH`: `""` for root organization site (default).

## 3. Automated Workflow & Rollback Safety
- `.github/workflows/sync-and-deploy.yml` runs on schedule (`10 0,1,4,5,6,7,12,18,20,23 * * *` — across Tehran/Berlin/UTC midnight & morning rollover plus `12:10` and `18:10 UTC`), `repository_dispatch` (`content-updated`), `workflow_dispatch`, and `push` to `main`.
- If upstream checkout, sync, build, or `npm test` fails, the `deploy` job is skipped automatically so the live GitHub Pages site remains untouched.
- Every successful build archives `data/joycemeyer.sqlite` as a 7-day GitHub Actions artifact.

## 4. Standalone MCP Server Deployment (`mcp/`)
The standalone `mcp/` package (`joycemeyer-fa-mcp`) can be deployed independently from GitHub Pages:
- **Vercel:** Set Root Directory to `mcp` (`mcp/api/mcp.mjs` + `mcp/vercel.json` expose `/mcp` and `/health`).
- **Cloudflare Workers:** Deploy from `mcp/` with `npx wrangler deploy` (`mcp/src/transports/worker.mjs` + `mcp/wrangler.toml`).
- **Node.js / Container PaaS (Fly.io, Render, Railway, Koyeb, Northflank, DigitalOcean App Platform, Heroku, Zeabur, Back4App Containers):** Set Root Directory to `mcp` and run `npm run start:http` (`mcp/Procfile`, binds `0.0.0.0:$PORT`).
- Full details and platform links: [`mcp/README.md`](../../mcp/README.md).
