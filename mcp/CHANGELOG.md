# MCP Changelog

> Automatically updated from Git commits touching `mcp/` via `.github/workflows/auto-changelog.yml`.

## 2027-01-01

- fix: preserve book filter, remove duplicate DRP compare handler, align FA timezone, clean up worker errors (`599bf87`)

## 2026-12-31

- fix: harden security, validation, and workflow reliability (`8165f92`)
- fix: render FA Bible book names in /bible/<usfm>/, pin LanguageTool digest, restrict MCP CORS (`77bc96d`)
- fix: harden MCP validation/enum parity, sanitize jq dates, and sync *.md docs (`00a849f`)
- Harden MCP date validation, previewServer error handling, URL sanitization, and JAR checksum (`1f679a2`)

## 2026-12-30

- fix: resolve code/security audit findings and sync *.md docs (`15d3054`)
- fix: resolve full code/security audit findings and sync all markdown docs (`e276ab2`)
- fix(fa): scope /api/ date and limit/offset filters to supporting endpoints, update docs & MCP (`6c2ea48`)
- fix(fa): fix jq slice on object endpoints, add stepper arrows, raise limit to 1-500, update docs (`81f64e7`)
- feat(fa): add GET /api/v1/search URL query endpoint, filtered cURL/URL in explorer, and 14-lang date/limit docs (`48a90d0`)
- feat(fa): add min/max limits (1-100) and offset to MCP/API, dateRange in meta.json, and update /docs/ (`edbe76a`)
- docs(fa): document Date Range Picker in README and MCP search_content params (`569a8f7`)
- feat(fa): add date range, preset, and compare mode to MCP search_content (`b984265`)
- fix(security): harden workflows, MCP tools, modal URLs, and sync (`9700c71`)

## 2026-12-28

- docs(mcp): update Zod badge to 4.6.7 (`442a086`)
- security: harden URL sanitization, MCP auth/error handling, previewServer, and zod (`0fe8570`)

## 2026-12-27

- docs: document 3-tier Bible.com scraping, shared 00:00 fallback, and MCP timezone (`fb2e3ca`)
- fix(mcp): use Asia/Tehran date instead of UTC in get_daily_verse_and_inspiration (`5d250ed`)

## 2026-12-26

- docs: polish README and mcp/README layout, tables, and quick navigation (`1af9c1c`)
- fix(mcp): use stateless StreamableHTTP in httpHandler and test initialize flow (`b5864cc`)
- docs(mcp): add cloud platform table with official URLs to mcp/README (`49854aa`)
- feat(mcp): add Cloudflare Workers WebStandard adapter, wrangler.toml, and docs (`a22a454`)
- docs: add Vercel and Cloud PaaS badges to README and mcp/README (`52a95eb`)
- feat(mcp): add Vercel serverless handler and PaaS HTTP deployment support (`64a1194`)

## 2026-12-25

- feat(docs,mcp): match QR PNG parameters to site style (512x512, qzone=2, #0b1324) (`99dfc44`)
- feat(ui,docs): use layers icon for API & MCP & DOC pill and sync *.md docs (`6473472`)
- feat(mcp,docs): add get_archive_stats, list_categories_and_filter, and get_share_and_qr_links tools (`63da0e1`)
- docs: expand tech/language badges and remove status badge (`832099e`)
- docs: add for-the-badge Shields.io badges to README and mcp/README (`b7fc086`)
- ci/mcp: add mcp/CHANGELOG.md auto-update workflow and MCP CI tests (`0f25cb2`)
- mcp: add standalone per-project mcp/ server, developer notes, and README (`1bfc105`)
