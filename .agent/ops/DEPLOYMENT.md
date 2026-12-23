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
   - `SITE_URL`: `https://joycemeyer-fa.github.io` (default) or `https://amirargani.github.io/joycemeyer-fa.github.io` for a project site.
   - `BASE_PATH`: `""` for root user/org site (default) or `"/joycemeyer-fa.github.io"` for a project site.

## 3. Automated Workflow & Rollback Safety
- `.github/workflows/sync-and-deploy.yml` runs on schedule every 6 hours (`30 1,7,13,19 * * *`), `repository_dispatch` (`content-updated`), `workflow_dispatch`, and `push` to `main`.
- If upstream checkout, sync, build, or `npm test` fails, the `deploy` job is skipped automatically so the live GitHub Pages site remains untouched.
- Every successful build archives `data/joycemeyer.sqlite` as a 30-day GitHub Actions artifact.
