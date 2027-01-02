# Changelog

All notable changes to `joycemeyer-fa.github.io` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

<!-- AUTO-CHANGELOG-ABOVE -->
## [Commits] - 2027-01-02

- `3dc3307` – Merge pull request #385 from joycemeyer-fa/docs/votd-scraping-and-cron-update
- `cae1067` – docs: document VOTD HTML hero scraping fallback and updated cron schedule
- `f84303c` – Merge pull request #384 from joycemeyer-fa/feat/votd-html-hero-scraping
- `bd4fe39` – Add link-independent HTML hero scraping fallback for Bible.com VOTD
- `98bc8fa` – Merge pull request #383 from joycemeyer-fa/fix/votd-chapter-link-fallback
- `a1e1149` – Fix VOTD HTML/Markdown verse link extraction and add 2027-01-02 entry

## [Commits] - 2027-01-01

- `cd8139d` – Merge pull request #382 from joycemeyer-fa/docs/live-search-and-filterkit-rules
- `3a4c398` – docs: document scoped live search, footer wrapping, and drpApi scope rules
- `b3a490b` – Merge pull request #381 from joycemeyer-fa/fix/live-search-footer-wrap
- `325bf7a` – Prevent live-search footer count from splitting across lines
- `eec36ef` – Merge pull request #380 from joycemeyer-fa/fix/fa-bible-section-drpapi
- `aa461c3` – Fix swapped drpApi.resolveCompareRange and drpApi.formatShortRange calls in Bible/Section filters
- `385752d` – Merge pull request #379 from joycemeyer-fa/fix/search-live-filter-scope
- `2aacf15` – Fix live search dropdown filter scope, stray drpApi call, and viewJYear reference
- `aa45f9e` – Merge pull request #378 from joycemeyer-fa/fix/live-search-and-search-drp-years
- `d024812` – fix: replace stale syncSectionMinJYear in section filter and destructure undatedMatched item in search.js
- `1d17cfa` – Merge pull request #377 from joycemeyer-fa/docs/sync-filterkit-and-automation
- `485ceff` – docs: document filterKit.js, scoped DRP years, and SHA-pinned workflows
- `7953823` – Merge pull request #376 from joycemeyer-fa/feat/shared-filter-kit-component
- `eab829b` – feat: extract reusable filterKit.js component library and refactor section filter
- `a84e7ea` – Merge pull request #375 from joycemeyer-fa/fix/bible-and-search-drp-scoped-years
- `a61ebd5` – fix: scope /bible/ and /search/ date picker Jalali years and calendar dots to active filters
- `7dcb637` – Merge pull request #374 from joycemeyer-fa/fix/section-drp-scoped-years-and-dots
- `85fc2eb` – fix: scope section date picker Jalali years and calendar dots to active filters
- `4f8b95a` – Merge pull request #373 from joycemeyer-fa/fix/section-drp-custom-selects-and-years
- `6852d69` – fix: initialize custom selects and full Jalali year range in section date picker
- `d75dd09` – Merge pull request #372 from joycemeyer-fa/fix/section-filter-dropdowns-and-reset
- `355eb9c` – fix: fix section category reset and add section select icons
- `680efe6` – Merge pull request #366 from joycemeyer-fa/ci/pin-github-actions-sha
- `b772a29` – ci: pin GitHub Actions to verified commit SHAs and add Dependabot
- `af89c20` – Merge pull request #365 from joycemeyer-fa/fix/audit-search-drp-tz-and-worker
- `599bf87` – fix: preserve book filter, remove duplicate DRP compare handler, align FA timezone, clean up worker errors
- `4e038b7` – Merge pull request #364 from joycemeyer-fa/docs/sync-test-counts-and-rules-index
- `8bec7f0` – docs: update test counts and .agent rules index in README and TESTING
- `413bde6` – Merge pull request #363 from joycemeyer-fa/docs/update-ui-animation-docs
- `5441408` – docs: document Lordicon-style icon-only button animations and portal UI polish
- `8cc2606` – Merge pull request #362 from joycemeyer-fa/feat/lordicon-icon-only-animations
- `22b1f25` – Use Lordicon-style icon-only button animations without button box effects
- `5764983` – Merge pull request #361 from joycemeyer-fa/fix/copy-btn-hover-jump-and-card-dropdown-zindex
- `e83cc45` – Prevent .code-copy-btn position jump on hover and lift .prose-card/.card with open dropdowns
- `cecd2ed` – Merge pull request #360 from joycemeyer-fa/fix/api-label-copy-tooltip-uniform-buttons
- `6773856` – Rename API v1 tab/breadcrumb to API, shorten Copy tooltip, fix .code-tab tooltip z-index, and unify button press animation
- `80fca2b` – Merge pull request #359 from joycemeyer-fa/feat/tab-and-panel-animations
- `b7ee1a6` – Add smooth tab press, icon micro-animations, and below-tab panel entrance transitions
- `be798ae` – Merge pull request #358 from joycemeyer-fa/feat/button-icons-and-micro-animations
- `2e3853b` – Add fitting icons to all buttons and tailored per-icon micro-animations
- `6101fe2` – Merge pull request #357 from joycemeyer-fa/docs/update-design-system-and-ui-rules
- `5fc8991` – Update DESIGN_SYSTEM.md and theme-and-ui-animations.md for Reading Mode and UI animations
- `71fb67a` – Merge pull request #356 from joycemeyer-fa/feat/universal-button-press-animation
- `bcf0eb9` – Add tactile button press and hover animations for Desktop, Tablet, and Mobile
- `ebe8106` – Merge pull request #355 from joycemeyer-fa/fix/reset-button-default-sort-and-clear
- `7ff9e26` – Hide reset button when search input is cleared and default sort is active
- `f6e836e` – Merge pull request #354 from joycemeyer-fa/fix/bible-hide-empty-testament-headings
- `4dba2a3` – Hide empty Testament headings when filtering Bible books on /bible/
- `8e2a161` – Merge pull request #353 from joycemeyer-fa/fix/auto-close-sibling-dropdowns
- `789fc16` – Auto-close sibling dropdowns and popovers when opening another
- `238faa7` – Merge pull request #352 from joycemeyer-fa/fix/section-filter-fulltext-and-live-count
- `49dd7be` – Fix section filter full-text matching (dNorm) and live dropdown result counts
- `75b579c` – Merge pull request #351 from joycemeyer-fa/feat/unify-smooth-theme-easing
- `ecccac8` – Unify all UI animations with theme-toggle easing and spring micro-interactions
- `e1c691c` – Merge pull request #350 from joycemeyer-fa/fix/smooth-filter-and-reset-animations
- `162dba9` – Improve exact-height filter collapse animation and reset button transitions
- `093ea83` – Merge pull request #349 from joycemeyer-fa/fix/filter-animations-dropdown-zindex
- `b6fdca0` – Fix dropdown stacking over cards, animate filter/reset buttons, sync VOTD ROM.12.2
- `d015135` – Merge pull request #348 from joycemeyer-fa/feat/reading-mode-theme
- `721edc4` – Add Reading Mode (pure black #000000) theme, rules, and docs
- `5647a49` – Merge pull request #347 from joycemeyer-fa/feat/cookie-theme-animations
- `a8b5a29` – Add bottom-to-top cookie banner animation and circular wave theme toggle
- `56ea3b7` – chore(audit): update quarterly LanguageTool cache [skip ci]
- `f83c401` – Merge pull request #346 from joycemeyer-fa/feat/smooth-ui-animations
- `7ce0635` – Add centralized smooth open/close UI animations for modals, popovers, dropdowns, filter panels, and drawer
- `67571d3` – Merge pull request #345 from joycemeyer-fa/docs/readme-book-dropdown-empty-state
- `6b1c35d` – Document Bible book dropdowns, empty-book states, and placeholder sync in README
- `a12cb6d` – Merge pull request #344 from joycemeyer-fa/feat/bible-filter-placeholder-sync
- `bea2a36` – Sync /bible/ search placeholder book names with selected translation
- `35b59c4` – Merge pull request #343 from joycemeyer-fa/fix/empty-bible-books-and-search-type
- `29c009a` – Disable empty Bible books across sections/bible and keep book picker visible on /search/ without Bible type
- `0ca41d0` – Merge pull request #342 from joycemeyer-fa/feat/section-book-picker-devotionals-posts
- `a9ad4f6` – Enable Bible book dropdown on /devotionals/ and /posts/ like /videos/
- `51913d0` – Merge pull request #341 from joycemeyer-fa/fix/videos-remove-bible-type-keep-books
- `fb02cd8` – Remove Bible from /videos/ type dropdown while keeping Bible books dropdown visible
- `20d092e` – Merge pull request #340 from joycemeyer-fa/docs/sync-readme-bible-spec
- `4c48a5d` – Update README and BIBLE_AND_COPYRIGHT.md for PCB default and VOTD parser
- `6a1e64a` – Merge pull request #339 from joycemeyer-fa/docs/strengthen-votd-agent-rules
- `1e977f4` – Strengthen .agent rules for Bible.com VOTD parsing and regression tests
- `99a3812` – Merge pull request #338 from joycemeyer-fa/fix/biblecom-primary-votd-parser
- `3a66593` – Parse primary Bible.com VOTD hero link first (fix ISA.43.18-19)
- `c9ff08d` – Merge pull request #337 from joycemeyer-fa/fix/center-tooltips-overflow
- `f946496` – Center all tooltips and allow popover overflow for edge buttons
- `7b94a76` – Merge pull request #336 from joycemeyer-fa/docs/agent-bible-votd-tooltip-rules
- `e3d5af4` – Add .agent rules for PCB default, VOTD integrity, and tooltip alignment
- `41943fc` – Merge pull request #335 from joycemeyer-fa/fix/tooltips-votd-default-pcb
- `6e42539` – Fix tooltip clipping, daily verse date/cache logic, and set PCB default
- `3c54cce` – Merge pull request #333 from joycemeyer-fa/fix/book-tr-btn-center
- `f9582d1` – Center text inside .book-tr-btn translation pills
- `1c17409` – Merge pull request #331 from joycemeyer-fa/fix/book-popover-translation-click
- `d2e908b` – Fix translation pill clicks inside book popovers (capture phase)
- `81fc676` – Merge pull request #329 from joycemeyer-fa/feat/book-popover-translation-switcher
- `b9b3f9c` – Add translation selector pills inside book popovers and sync bible-books.json aliases
- `bcecf30` – Merge pull request #327 from joycemeyer-fa/feat/bible-translation-book-names
- `250924a` – Update /bible/ book names dynamically per selected Bible.com translation

## [Commits] - 2026-12-31

- `a734b45` – Merge pull request #325 from joycemeyer-fa/docs/update-section-filters-readme
- `48fbab7` – Document collapsible section filters and faceted Bible picker in README.md
- `b98e81b` – Merge pull request #323 from joycemeyer-fa/fix/fa-psalm-mazamir
- `ce88d51` – Use مزامیر (matching bible.com/fa) for PSA citations and autocorrect
- `67a7c5c` – Merge pull request #321 from joycemeyer-fa/fix/bible-psalm-citation-autocorrect
- `848479e` – Use singular مزمور for PSA citations and autocorrect
- `bba2dda` – Merge pull request #319 from joycemeyer-fa/feat/faceted-bible-book-availability
- `66c8326` – Dynamically disable empty Bible books and chapters based on active filters
- `3796701` – Merge pull request #317 from joycemeyer-fa/fix/fa-section-rtl-jalali-date
- `f27a16b` – Right-align section date picker in RTL and use Jalali calendar
- `d7d7c31` – Merge pull request #315 from joycemeyer-fa/fix/sync-all-live-search-filters
- `58aa58c` – Sync live-search dropdown with active filters on /search/ and /bible/&lt;usfm&gt;/
- `284d26a` – Merge pull request #313 from joycemeyer-fa/fix/section-live-search-count
- `9fbedad` – Sync section live-search dropdown count and items with active filters
- `45cbb47` – Merge pull request #311 from joycemeyer-fa/feat/section-date-compare
- `f902446` – Add comparison mode to section date range picker
- `0280db7` – Merge pull request #309 from joycemeyer-fa/feat/section-bible-live-search
- `5dbf049` – Align section filter button right, add Bible book picker and scoped live search
- `5181043` – Merge pull request #307 from joycemeyer-fa/fix/section-filter-date-popover
- `21bb046` – Fix section filter date picker alignment and hidden count badge
- `f7beea3` – Merge pull request #305 from joycemeyer-fa/feat/section-collapsible-filters
- `e8663ff` – Add collapsible section filters on /devotionals/, /videos/, and /posts/
- `ea21c4a` – Merge pull request #303 from joycemeyer-fa/feat/bible-pagination
- `9f6b2bf` – feat(bible): add 12-per-page pagination to /bible/&lt;usfm&gt;/ matching /videos/
- `6ac9f86` – Merge pull request #301 from joycemeyer-fa/fix/search-shorts-and-cards
- `f590e90` – fix(search): classify #shorts as short only and align /search/ cards with /bible/&lt;usfm&gt;/
- `fa9d357` – Merge pull request #299 from joycemeyer-fa/fix/bible-search-count-and-stay
- `4cb0c62` – fix(bible): include ai_summary in search-index and keep /bible/&lt;usfm&gt;/ live-search footer on page
- `fe5064a` – Merge pull request #297 from joycemeyer-fa/docs/sync-agent-docs
- `267da9f` – docs: sync SECURITY_AND_PRIVACY, AUTOMATION, and DESIGN_SYSTEM with latest changes
- `7533105` – Merge pull request #296 from joycemeyer-fa/feat/dynamic-theme-tooltip
- `09fb1f3` – feat(ui): show dynamic light/dark mode tooltip on theme toggle
- `bbf9eb9` – Merge pull request #294 from joycemeyer-fa/fix/center-all-tooltips
- `feb0795` – fix(css): center all desktop tooltips on their trigger elements
- `0e5c4bd` – Merge pull request #292 from joycemeyer-fa/feat/modal-intro-subtitle
- `93bad85` – feat(ui): move intro text into developer modal subtitle
- `da76d37` – Merge pull request #290 from joycemeyer-fa/feat/modal-subtitle
- `ddf3c34` – feat(ui): add API & MCP & DOC subtitle to developer modal header
- `aa666ce` – Merge pull request #288 from joycemeyer-fa/feat/developer-modal-copy
- `d4ee1c8` – feat(ui): update developer modal title, intro, and card copy
- `53d8c80` – Merge pull request #286 from joycemeyer-fa/feat/portal-labels-and-modal-layout
- `ef93e73` – feat(ui): update developer footer labels and make modal cards full-width
- `77200c1` – Merge pull request #284 from joycemeyer-fa/fix/security-and-code-quality
- `8165f92` – fix: harden security, validation, and workflow reliability
- `8014762` – Merge pull request #282 from joycemeyer-fa/fix/center-tag-badges
- `c73d13e` – fix(css): optically center Persian digits in .book-chapter-badge and .book-group-count
- `065afe6` – Merge pull request #281 from joycemeyer-fa/fix/bible-card-search-parity
- `2eb23bc` – fix(bible): align /bible/&lt;usfm&gt;/ data-search index and query normalization with live search
- `249394a` – Merge pull request #280 from joycemeyer-fa/fix/fa-bible-books-cors-and-docker
- `77bc96d` – fix: render FA Bible book names in /bible/&lt;usfm&gt;/, pin LanguageTool digest, restrict MCP CORS
- `eab6695` – Merge pull request #279 from joycemeyer-fa/fix/security-audit-and-docs-sync
- `00a849f` – fix: harden MCP validation/enum parity, sanitize jq dates, and sync *.md docs
- `8f1cd13` – Merge pull request #278 from joycemeyer-fa/docs/sync-agent-specs-and-design
- `9313a4c` – Sync SECURITY_AND_PRIVACY.md and DESIGN_SYSTEM.md with latest CSP and UI updates
- `4499f3f` – Merge pull request #276 from joycemeyer-fa/docs/back-to-top-smooth-rule
- `f48510c` – Include smooth Back-to-Top button scroll in .agent rule
- `a42ffbb` – Merge pull request #274 from joycemeyer-fa/docs/smooth-progress-bar-rule
- `d3b3e37` – Include smooth reading progress bar transition in .agent rule
- `499173c` – Merge pull request #272 from joycemeyer-fa/docs/smooth-scroll-rule
- `5265c6c` – Add smooth in-page anchor scrolling and progress sync rule to .agent
- `cb0857b` – Merge pull request #270 from joycemeyer-fa/fix/smooth-anchor-scroll-and-progress
- `9957992` – Enable smooth anchor scrolling on click and sync reading progress on Docs filter
- `a229d81` – Merge pull request #268 from joycemeyer-fa/fix/docs-search-tag-spacing
- `886c6e0` – Add spacing between Docs search input and count badge
- `c903dde` – Merge pull request #266 from joycemeyer-fa/feat/library-plugzap-icons-everywhere
- `6c414aa` – Use library icon for Docs, plugZap for API everywhere, and widen Docs sidebar
- `fa56741` – Merge pull request #264 from joycemeyer-fa/feat/docs-sidebar-circular-icons-subtitles
- `32dfff7` – Use circular icon badges and 2-line title/subtitle layout in Docs sidebar
- `41a8134` – Merge pull request #262 from joycemeyer-fa/feat/portal-braces-plugzap-and-docs-icons
- `7127f39` – Use braces for API/Docs dropdowns, plugZap for API v1 tab, and match Docs sidebar icons
- `1312de7` – Merge pull request #260 from joycemeyer-fa/feat/docs-lucide-sidebar-icons
- `c6a8ed9` – Use Lucide-style chapter icons in Docs sidebar
- `4aff00f` – Merge pull request #258 from joycemeyer-fa/feat/docs-sidebar-icons-and-count-tag
- `9e45fd6` – Use bible icon for daily.json, add Docs sidebar icons, and style search count as tag
- `06ac02b` – Merge pull request #256 from joycemeyer-fa/fix/mobile-codeblock-scroll-and-daily-verse-icon
- `587e567` – Improve mobile/tablet codeblock inner scroll, update rules, and use bible icon for daily verse
- `028b089` – Merge pull request #254 from joycemeyer-fa/feat/api-docs-dropdown-option-icons
- `afd8ee2` – Add per-option icons to API endpoint and Docs example dropdowns
- `7cec49b` – Merge pull request #252 from joycemeyer-fa/fix/csp-codeblock-scroll-and-api-dropdown-icons
- `27d1c43` – Harden CSP style-src, add codeblock inner scroll, and add API/Docs dropdown icons
- `b772d64` – Merge pull request #250 from joycemeyer-fa/fix/security-and-error-handling
- `1f679a2` – Harden MCP date validation, previewServer error handling, URL sanitization, and JAR checksum
- `a6062dd` – Merge pull request #248 from joycemeyer-fa/fix/chapter-button-hidden-css
- `aafa09d` – Ensure hidden chapter buttons respect [hidden] display:none
- `d6ee264` – Merge pull request #246 from joycemeyer-fa/docs/inner-scroll-and-tooltip-rules
- `50d9d28` – Add inner scroll, modal, cookie toast, and tooltip rules to .agent
- `ceb0b73` – Merge pull request #244 from joycemeyer-fa/fix/tooltip-font-and-bible-live-search
- `d80b5db` – Ensure tooltip font consistency and scope Bible live search to current book
- `86fd875` – Merge pull request #242 from joycemeyer-fa/docs/cls-prevention-rule
- `b7c245b` – Add CLS and scroll stability rule to .agent/rules
- `b6a9164` – Merge pull request #240 from joycemeyer-fa/fix/layout-shift-stability
- `748c715` – Prevent layout shifts on load and update design/performance docs
- `07692df` – Merge pull request #238 from joycemeyer-fa/fix/tooltip-downward-position
- `8ddd087` – Open close and copy button tooltips downward to avoid container clipping
- `fc78676` – Merge pull request #236 from joycemeyer-fa/feat/icon-button-desktop-tooltips
- `0eb498a` – Add desktop-only CSS tooltips to header, modal, back-to-top, and popover close buttons
- `4a1d861` – Merge pull request #234 from joycemeyer-fa/fix/mobile-tablet-filter-buttons-inline
- `d12d14e` – Keep Search and Reset buttons side-by-side on mobile and tablet
- `61a9a22` – Merge pull request #232 from joycemeyer-fa/feat/desktop-only-css-tooltips
- `3f14c85` – Use desktop-only CSS tooltips across all title elements
- `fb80f8b` – Merge pull request #230 from joycemeyer-fa/feat/reset-icon-tooltip
- `80685ba` – Add styled hover/focus tooltip to icon-only reset buttons
- `9c0b054` – Merge pull request #228 from joycemeyer-fa/docs/no-asset-version-query-rule
- `0d6b4b0` – Document rule against ?v= cache-busting query strings on static assets
- `eb5a5bf` – Merge pull request #226 from joycemeyer-fa/feat/live-search-gray-clear-and-icon-reset
- `f35874d` – Add live search dropdown on Bible pages, gray search cancel icon, and icon-only reset button
- `b528efc` – Merge pull request #224 from joycemeyer-fa/fix/remove-asset-version-query
- `9f6eec6` – Remove ?v= cache-busting query strings from CSS and JS asset URLs
- `641cc7c` – Merge pull request #222 from joycemeyer-fa/feat/mobile-two-col-books-and-sticky-headings
- `f4b9ac9` – Use 2-column mobile grid for Bible books and restore sticky OT/NT headings
- `188ff77` – Merge pull request #220 from joycemeyer-fa/fix/css-cache-bust-and-heading-overlap
- `043979a` – Bump styles.css cache version and fix sticky heading overlap in book popover
- `1f3263c` – Merge pull request #218 from joycemeyer-fa/fix/mobile-popover-modal-scroll
- `5e26dbe` – Improve mobile modal layout and inner scrolling for date and book popovers
- `20c479f` – Merge pull request #216 from joycemeyer-fa/feat/bible-compare-mode
- `59b50c9` – Add compare mode and compare banner to Bible book date range picker
- `dd60407` – Merge pull request #214 from joycemeyer-fa/feat/bible-chapter-grid-popover
- `ce3196b` – Use chapter tile grid in right pane of Bible book popover
- `b13ef59` – Merge pull request #212 from joycemeyer-fa/feat/bible-two-col-verse-popover
- `d80c928` – Use two-column book-popover layout for Bible verse picker with inactive other books
- `7e873d3` – Merge pull request #210 from joycemeyer-fa/feat/search-drp-and-title-sort
- `de8b4ea` – Use shared date range picker on Bible pages and add Title A-Z/Z-A sort
- `e626628` – Merge pull request #208 from joycemeyer-fa/fix/btn-css-brace-syntax
- `b80f353` – Fix stray closing brace inside .btn CSS rule
- `0637edc` – Merge pull request #206 from joycemeyer-fa/feat/bible-book-search-parity
- `f00eb64` – Align Bible book filter UI and controls with global search
- `59ee8dc` – Merge pull request #204 from joycemeyer-fa/fix/search-custom-select-sync-on-load
- `82b1711` – fix(search): sync custom-select triggers and icons on page load with URL params
- `e1ecdea` – Merge pull request #202 from joycemeyer-fa/feat/bible-book-topic-filter-and-search-style
- `a422c17` – feat(bible): add topic filter and match /search/ filter bar style on /bible/&lt;book&gt;/
- `ce4bff2` – Merge pull request #200 from joycemeyer-fa/feat/lucide-list-filter-and-sort-icons
- `d5c1612` – feat(ui): use Lucide list-filter for Relevance and arrow-down-wide-narrow for general sort
- `8bcf17f` – Merge pull request #198 from joycemeyer-fa/feat/relevance-arrow-up-down-icon
- `684d27d` – feat(ui): use arrow-up-down icon for Relevance sort option
- `a5317c5` – Merge pull request #196 from joycemeyer-fa/feat/shorts-and-relevance-icons
- `3e6b5ee` – feat(ui): use YouTube Shorts and target Relevance icons in dropdowns
- `fc7a379` – Merge pull request #194 from joycemeyer-fa/fix/custom-select-trigger-icon-sync
- `abca2af` – fix(ui): sync .select-icon-wrap trigger icon with selected option
- `839e259` – Merge pull request #192 from joycemeyer-fa/feat/category-and-sort-option-icons
- `8c586a1` – feat(ui): use /categories/ icons for topic options and distinct sort icons
- `ca20387` – Merge pull request #190 from joycemeyer-fa/feat/custom-select-option-icons
- `8f4bac5` – feat(ui): add contextual icons to custom-select dropdown options
- `47fd2d7` – Merge pull request #188 from joycemeyer-fa/fix/custom-select-icon-padding
- `268c1e1` – fix(css): apply icon padding and flex sizing to .custom-select-trigger
- `5dc9085` – Merge pull request #186 from joycemeyer-fa/fix/select-icon-padding-and-bible-layout
- `42d7e03` – fix(search,bible): fix select icon padding and match /search/ layout on /bible/
- `f59a5a6` – Merge pull request #184 from joycemeyer-fa/feat/filter-icons-and-verse-popover
- `fa05020` – feat(search,bible): add filter icons, dropdown spacing, and searchable verse popover
- `3dfefba` – Merge pull request #182 from joycemeyer-fa/style/book-popover-ot-nt-headers
- `bcd4c17` – style(search): redesign OT/NT group headers as sticky accent pills
- `cf81176` – Merge pull request #180 from joycemeyer-fa/feat/book-popover-ot-nt-divider
- `798af8f` – feat(search): separate Old Testament (39) and New Testament (27) with divider line
- `ae8aef2` – Merge pull request #178 from joycemeyer-fa/feat/book-chapter-count-badges
- `304226b` – feat(search): show content count badges on Bible chapter buttons
- `7083e68` – Merge pull request #176 from joycemeyer-fa/fix/book-popover-two-column-chapters
- `7894a84` – fix(search): two-column Bible book + chapter popover with top search bar
- `142fea1` – Merge pull request #174 from joycemeyer-fa/feat/search-bible-book-popover
- `259e776` – feat(search): move Bible book picker next to date picker with searchable popover
- `a494ab8` – Merge pull request #172 from joycemeyer-fa/fix/search-type-bible-linked-content
- `f9d89a3` – fix(search): filter verse-linked content when type=bible is selected
- `af01ce7` – Merge pull request #170 from joycemeyer-fa/feat/search-type-bible
- `1d8b9ac` – feat(search): include Bible books as searchable type (bible) on /search/
- `6b8b59e` – Merge pull request #168 from joycemeyer-fa/feat/search-bible-book-filter-and-input-fix
- `77e969f` – feat(search,bible): add Bible book filter to /search/ and fix /bible/ filter input styling
- `e2bc0c4` – Merge pull request #166 from joycemeyer-fa/feat/bible-book-verse-filter
- `9fd477b` – feat(bible): add verse, type, keyword filter and sort bar to /bible/&lt;book&gt;/ pages
- `2307b04` – Merge pull request #164 from joycemeyer-fa/fix/fa-ltr-copyright-notices
- `9a2e089` – fix(fa): align English Bible copyright notices LTR on /copyright/ and Bible modal
- `aea28fd` – Merge pull request #162 from joycemeyer-fa/fix/badge-centering
- `4059a27` – fix(css): center .badge and .badge-accent text vertically and horizontally
- `40695b2` – Merge pull request #160 from joycemeyer-fa/fix/fa-bible-ref-farsi-words
- `396f88c` – fix(fa): format dailySelector Bible references as فصل/آیه instead of colon

## [Commits] - 2026-12-30

- `bb7589a` – Merge pull request #158 from joycemeyer-fa/fix/hero-video-button-no-count
- `9cc26e8` – ui: remove video count from hero Watch Videos button
- `7008f68` – Merge pull request #156 from joycemeyer-fa/fix/verify-docs-max-buffer
- `90fd41c` – fix(ci): raise execFileAsync maxBuffer to 32MB for large search-index output
- `5a89abf` – Merge pull request #154 from joycemeyer-fa/fix/swift-tuple-return
- `f464bb1` – fix(ci): return (Data, Int) from Linux Swift syncFetch instead of URLResponse()
- `c20c399` – Merge pull request #152 from joycemeyer-fa/fix/swift-sendable-box
- `ac12566` – fix(ci): use Sendable SyncBox and global URLSession replacement for Linux Swift 6
- `b07fa3d` – Merge pull request #150 from joycemeyer-fa/fix/verify-docs-swift-dart
- `7349e62` – fix(ci): use FoundationNetworking dataTask on Linux Swift, close Dart HttpClient, and sync FA content in verify-docs-examples
- `b010db4` – Merge pull request #148 from joycemeyer-fa/fix/verify-docs-linux-swift
- `3bf3bbc` – fix(ci): fix Swift Linux runner and FA build step in verify-docs-examples
- `098bfe8` – Merge pull request #146 from joycemeyer-fa/fix/csp-script-src-strict
- `d9179ff` – security(csp): remove unsafe-inline from script-src using theme-init.js
- `e7d2a80` – Merge pull request #144 from joycemeyer-fa/fix/full-audit-and-docs-sync
- `15d3054` – fix: resolve code/security audit findings and sync *.md docs
- `3e7b1b1` – Merge pull request #142 from joycemeyer-fa/feat/lang-name-badge
- `4ba6d27` – feat(ui): display language name pill badge above code explorer blocks
- `873c043` – Merge pull request #140 from joycemeyer-fa/docs/sync-devicon-and-ci-docs
- `1d61e30` – docs: document Devicon language icons, icon-only copy buttons, and ubuntu-24.04 CI runner
- `69dbfce` – Merge pull request #138 from joycemeyer-fa/feat/devicon-lang-tabs
- `f3453b4` – feat(ui): use official flat Devicon SVGs for programming language tabs
- `014914b` – Merge pull request #136 from joycemeyer-fa/fix/ci-verify-docs-ubuntu-24
- `82184ee` – ci: pin ubuntu-24.04 for verify-docs-examples (setup-swift compatibility)
- `692b223` – Merge pull request #134 from joycemeyer-fa/feat/icon-only-copy-buttons
- `81b9717` – feat(ui): place icon-only copy button inside code blocks
- `d749485` – Merge pull request #132 from joycemeyer-fa/feat/icon-only-lang-tabs
- `90e62c9` – feat(ui): switch language tabs to compact icon-only buttons with tooltips
- `992c42b` – Merge pull request #130 from joycemeyer-fa/feat/flat-lang-tab-icons
- `2e2fc5a` – feat(ui): add flat monochrome SVG logos to the 14 language tabs
- `d0f0db5` – Merge pull request #128 from joycemeyer-fa/docs/sync-design-system-portal-ui
- `cc5b6d9` – docs: document unified developer portal and custom-select date picker in DESIGN_SYSTEM
- `8a6d836` – Merge pull request #126 from joycemeyer-fa/style/custom-drp-select-dropdowns
- `1523f45` – style: use custom-select dropdowns for month and year in Date Range Picker
- `fb1147a` – Merge pull request #124 from joycemeyer-fa/style/full-width-portal-cards
- `9da4b6a` – style: render developer portal cards full-width on /api/, /mcp/, and /docs/
- `c5a9b9e` – Merge pull request #122 from joycemeyer-fa/style/docs-search-font-and-portal-cards
- `2d34813` – style: inherit font-family on docs search input and replace dense notice boxes with cards on /api/ and /mcp/
- `95798b1` – Merge pull request #120 from joycemeyer-fa/fix/full-audit-code-security-docs
- `e276ab2` – fix: resolve full code/security audit findings and sync all markdown docs
- `74ab510` – Merge pull request #118 from joycemeyer-fa/feat/unified-developer-portal
- `f222e96` – feat: unify /api/, /mcp/, and /docs/ developer portal with sidebar search, TOC, breadcrumbs, and exact MCP specs
- `5be7d3d` – Merge pull request #116 from joycemeyer-fa/docs/sync-automation-testing-real-langs
- `fa9f55c` – docs: document test:docs-real and verify-docs-examples.yml in AUTOMATION.md and TESTING.md
- `3871eff` – Merge pull request #114 from joycemeyer-fa/ci/verify-docs-examples-real-languages
- `65e25ac` – ci: add real-language docs verification runner and GitHub Actions workflow
- `e19cd0f` – Merge pull request #112 from joycemeyer-fa/docs/clarify-date-limit-offset-pages
- `7d8a2fa` – docs: clarify date, limit, and offset on /api/, /mcp/, and /docs/ and expand /docs/ reference
- `6bf1fcf` – Merge pull request #110 from joycemeyer-fa/docs/sync-api-mcp-testing-specs
- `af9da36` – docs: sync PUBLIC_API, MCP_INTEGRATION, and TESTING specs with latest filters and tests
- `defb601` – Merge pull request #108 from joycemeyer-fa/fix/docs-examples-real-language-tests
- `c3a91c6` – fix(fa): fix search-index.items, batch dailyBibleVerses, and binary QR PNG in docsExamples
- `61e3298` – Merge pull request #106 from joycemeyer-fa/fix/api-keep-clean-url
- `6275a07` – fix(fa): keep browser URL clean on /api/ when changing endpoint or filters
- `fc36d4d` – Merge pull request #104 from joycemeyer-fa/style/api-single-row-actions
- `b17c17c` – style(fa): keep /api/ filters and action buttons on one row on desktop
- `9e4c5fc` – Merge pull request #102 from joycemeyer-fa/style/api-controls-36px-inline-labels
- `ec3ead9` – style(fa): match 36px height across /api/ controls and embed Limit/Offset labels
- `1c6f58f` – Merge pull request #100 from joycemeyer-fa/style/api-console-two-row-actions
- `7929b79` – style(fa): place /api/ action buttons on second row alongside filters
- `92197ec` – Merge pull request #98 from joycemeyer-fa/fix/scope-api-filters-by-endpoint
- `6c2ea48` – fix(fa): scope /api/ date and limit/offset filters to supporting endpoints, update docs & MCP
- `77cfd86` – Merge pull request #96 from joycemeyer-fa/fix/jq-slice-stepper-limit-500
- `81f64e7` – fix(fa): fix jq slice on object endpoints, add stepper arrows, raise limit to 1-500, update docs
- `bab38d5` – Merge pull request #94 from joycemeyer-fa/style/api-number-inputs
- `87635dd` – style(fa): hide native number spinners and polish focus ring on /api/ inputs
- `94640d1` – Merge pull request #92 from joycemeyer-fa/feat/rest-search-url-and-14-lang-docs
- `48a90d0` – feat(fa): add GET /api/v1/search URL query endpoint, filtered cURL/URL in explorer, and 14-lang date/limit docs
- `1953e73` – Merge pull request #90 from joycemeyer-fa/feat/api-custom-date-picker
- `4515755` – feat(fa): use custom Jalali Date Range Picker UI on /api/ instead of native date inputs
- `f9e8a17` – Merge pull request #88 from joycemeyer-fa/feat/drp-top-right-and-close-btn
- `fa13282` – feat(fa): move date picker to top-right bar and add popover close button
- `b928554` – Merge pull request #86 from joycemeyer-fa/feat/api-mcp-limits-and-date-docs
- `edbe76a` – feat(fa): add min/max limits (1-100) and offset to MCP/API, dateRange in meta.json, and update /docs/
- `a923f17` – Merge pull request #84 from joycemeyer-fa/fix/drp-popover-clear-ui
- `8b4b809` – fix(fa): keep date picker open while selecting range, add clear button, align trigger UI
- `569a8f7` – docs(fa): document Date Range Picker in README and MCP search_content params
- `b91c8d8` – Merge pull request #82 from joycemeyer-fa/fix/compare-banner-hidden
- `41670db` – fix(fa): hide .search-compare-banner when [hidden] is set
- `d349afd` – Merge pull request #80 from joycemeyer-fa/feat/mcp-search-date-range
- `b984265` – feat(fa): add date range, preset, and compare mode to MCP search_content
- `256216e` – Merge pull request #78 from joycemeyer-fa/feat/search-date-range-picker
- `1cfefd9` – feat(fa): add Jalali Date Range Picker with Quick Select and Compare Mode to /search/
- `fe80885` – Merge pull request #76 from joycemeyer-fa/style/no-justify-headings
- `9e02263` – style(fa): keep headings start-aligned inside .text-justify
- `adad3bd` – Merge pull request #74 from joycemeyer-fa/fix/fa-strip-ezafe-hamza
- `ede9cd9` – fix(fa): strip all \u0654 and normalize \u06C0 (ۀ -&gt; ه)
- `5c6fd51` – Merge pull request #72 from joycemeyer-fa/fix/fa-atiyeh-ezafe
- `cbe5d06` – fix(fa): normalize عطیهٔ/عطیۀ to عطیه
- `740b18d` – Merge pull request #70 from joycemeyer-fa/fix/fa-tatweel-separator
- `70564c6` – fix(fa): normalize standalone tatweel separator (ـ) to hyphen (-)
- `3997dab` – Merge pull request #68 from joycemeyer-fa/style/justify-card-excerpt
- `8bfdf27` – style(fa): justify .card-excerpt text
- `c7c5118` – Merge pull request #66 from joycemeyer-fa/docs/votd-automation-update
- `d7169b0` – docs(fa): update AUTOMATION.md for VOTD no-future-fallback
- `f66e7a8` – Merge pull request #64 from joycemeyer-fa/fix/votd-no-future-fallback
- `9a63b84` – fix(fa): stop pre-calculating future VOTD and fix 2026-12-19 to ISA.7.14
- `8eac156` – Merge pull request #62 from joycemeyer-fa/docs/agent-lt-updates
- `c8b52a1` – docs(fa): document Bible-book LT protection, dash spacing, and audit log
- `114869d` – Merge pull request #60 from joycemeyer-fa/chore/lt-ignore-bible-names
- `290dd13` – chore(fa): add biblical name سیلاس to LT ignore list
- `4816f97` – Merge pull request #58 from joycemeyer-fa/feat/lt-bible-ignore-and-audit-log
- `5a86ed8` – feat(fa): auto-protect Bible books in LanguageTool and log candidates
- `f303c2c` – Merge pull request #56 from joycemeyer-fa/fix/lt-bodytext-and-dash-spacing
- `6e420ff` – fix(fa): fix bodyText/bodyHtml const reassignment and dash spacing
- `45b826a` – chore(audit): update quarterly LanguageTool cache [skip ci]
- `0e97ac0` – Merge pull request #54 from joycemeyer-fa/docs/languagetool-audit-badge
- `d2e6622` – docs(fa): add LanguageTool Audit badge to README.md
- `e595d26` – Merge pull request #52 from joycemeyer-fa/fix/security-and-code-audit
- `9700c71` – fix(security): harden workflows, MCP tools, modal URLs, and sync
- `dd5c9fa` – Merge pull request #50 from joycemeyer-fa/docs/languagetool-attribution
- `d94ba2c` – docs(fa): add LanguageTool GitHub attribution to /copyright/ and *.md docs
- `5edded5` – Merge pull request #48 from joycemeyer-fa/feat/quarterly-languagetool-docker
- `237c6f7` – feat(fa): add quarterly self-hosted LanguageTool Docker audit workflow
- `c15704f` – Merge pull request #46 from joycemeyer-fa/fix/languagetool-manual-opt-in
- `7389619` – fix(fa): gate LanguageTool behind ENABLE_LANGUATOOL_CHECK=1 and update README Key Features
- `707faa4` – Merge pull request #44 from joycemeyer-fa/fix/fa-languagetool-ignore-and-docs
- `9592644` – fix(fa): remove بیاندیشیم/بیاندازم from languagetool-ignore and document rate limits
- `32632bd` – docs: document autocorrect-words.json, languageToolChecker, and 19/19 tests
- `50c792e` – Merge pull request #42 from joycemeyer-fa/feat/languagetool-new-content-check
- `533deeb` – feat(fa): add safe LanguageTool check for new content
- `44ac9ba` – Merge pull request #40 from joycemeyer-fa/fix/fa-soal-autocorrect
- `2b11445` – fix(fa): unify سوال/سوالات/سوالی to سؤال/سؤالات/سؤالی
- `d00ef2c` – Merge pull request #38 from joycemeyer-fa/feat/autocorrect-words-json
- `a415389` – feat(fa): load whole-word autocorrect fixes from config/autocorrect-words.json
- `892a60e` – Merge pull request #36 from joycemeyer-fa/fix/fa-bi-andish-autocorrect
- `ef2ee83` – fix(fa): separate joined بی+اندیش/انداز/افزا/افت verb forms

## [Commits] - 2026-12-29

- `1cca486` – docs: document daily_highlights_history.json and 16/16 tests
- `63f8695` – Merge pull request #34 from joycemeyer-fa/feat/daily-highlights-history
- `e916623` – feat: persist daily_highlights_history.json for Daily Inspiration stability
- `6da6a6a` – test(fa): add همه‌جانبه autocorrect assertion in pipeline.test.mjs
- `604577d` – fix(fa): normalize all reversed ASCII Bible citations to Persian digits in autoCorrectPersianText
- `82ed46f` – fix(bible): support Persian فصل/آیه syntax, تیموتاوس alias, and thin spaces
- `97a2dde` – docs: update README and TESTING.md for JoyceMeyerAPI and 13/13 tests
- `5f3ad05` – fix(sync): apply Persian auto-correction to AI video summaries
- `14d4511` – fix(bible): parse Persian multi-verse comma lists (e.g. یوحنا ۱۷:۱۱، ۱۴-۱۶)
- `cb60fa9` – feat: render Persian AI video summaries from JoyceMeyerAPI
- `4a903e2` – docs: add English JSDoc comment for loadVideoEnrichmentMap
- `f5d6134` – Merge pull request #32 from joycemeyer-fa/feat/video-enrichment-sync
- `e58350e` – feat: integrate JoyceMeyerAPI Bible references (no AI summary)
- `2e3183f` – Merge pull request #30 from joycemeyer-fa/docs/update-votd-cron-md
- `0e73924` – docs: document 5-tier VOTD sync and morning cron schedule
- `684d5fc` – Merge pull request #29 from joycemeyer-fa/fix/mobile-back-to-top-sticky-hover
- `78811e8` – fix(mobile): prevent sticky hover/focus on back-to-top button
- `0a920ec` – Merge pull request #27 from joycemeyer-fa/fix/votd-morning-cron-and-de-fallback
- `ba6da25` – fix(votd): add morning cron checks and bible.com/de fallback

## [Commits] - 2026-12-28

- `2bb3b12` – Merge pull request #25 from joycemeyer-fa/docs/update-mcp-zod-badge
- `442a086` – docs(mcp): update Zod badge to 4.6.7
- `75c8835` – Merge pull request #24 from joycemeyer-fa/fix/security-and-code-hardening
- `0fe8570` – security: harden URL sanitization, MCP auth/error handling, previewServer, and zod
- `0825512` – Merge pull request #22 from joycemeyer-fa/fix/fa-remaining-autocorrect
- `36fae46` – fix(i18n): normalize خویشتنداری‌ست and catch remaining میدهد in FA
- `bd73e83` – Merge pull request #20 from joycemeyer-fa/fix/fa-autocorrect-verb-stems
- `685faf1` – fix(i18n): add missing Persian می+verb stems and superlative ترین ZWNJ rules
- `2e3f485` – Merge pull request #18 from joycemeyer-fa/docs/add-locale-autocorrect-rule
- `e8f5b2d` – docs(agent): add FA-specific content locale and autocorrect rules
- `5679f67` – Merge pull request #17 from joycemeyer-fa/fix/fa-autocorrect-bild1
- `796c9f5` – fix(i18n): fix Persian spacing, ZWNJ for می+verb and participle+ایم, بزرگ‌ترین, نه‌گانه, and Romans refs
- `3ec60cc` – Merge pull request #15 from joycemeyer-fa/fix/fa-autocorrect-audit
- `d9e4046` – fix(i18n): expand Persian autocorrect rules and normalize resources
- `627913b` – Merge pull request #13 from joycemeyer-fa/feat/css-text-justify
- `df18aee` – feat(ui): add reusable .text-justify class for prose and daily spotlight
- `1f8cef5` – Merge pull request #11 from joycemeyer-fa/chore/fa-sync-resources
- `be39050` – Merge pull request #10 from joycemeyer-fa/fix/fa-autocorrect-bi-andaz
- `155c3f5` – fix(i18n): autocorrect بیانداز* to بی انداز* in FA
- `f8cab07` – Merge pull request #9 from joycemeyer-fa/docs/update-votd-and-sync-docs
- `68710ad` – docs: update VOTD 4-tier peer fallback and 404 docs
- `03cad7b` – Merge pull request #8 from joycemeyer-fa/fix/votd-date-and-peer-sync
- `d982bb5` – fix(votd): reject stale Bible.com dates, add peer fallback, and sync 2026-12-28 VOTD

## [Commits] - 2026-12-27

- `9986c5b` – Merge pull request #7 from joycemeyer-fa/fix/responsive-404
- `9792034` – fix(ui): make 404 page responsive across mobile, tablet, and desktop
- `0ec52f4` – Merge pull request #6 from joycemeyer-fa/docs/update-tap-highlight-md
- `27c2aad` – docs(.agent): document tap-highlight removal and deduplicated source buttons
- `72e9fc7` – Merge pull request #5 from joycemeyer-fa/fix/mobile-tap-highlight
- `b5acd19` – style(mobile): disable rectangular webkit tap highlight on buttons and links
- `92bd632` – Merge pull request #4 from joycemeyer-fa/fix/dedupe-source-buttons
- `555b66b` – fix(ui): deduplicate source action button when devotional and external URLs match
- `e9cd879` – Merge pull request #3 from joycemeyer-fa/docs/update-agent-md
- `b12f1ae` – docs(.agent): document CI db:migrate step and mobile pagination rule
- `4bcc44a` – Merge pull request #2 from joycemeyer-fa/fix/ci-db-migrate
- `6ddfb2d` – fix(ci): run db:migrate before build in pull_request CI
- `b9a4ffe` – Merge pull request #1 from joycemeyer-fa/fix/mobile-pagination-wrap
- `807a932` – fix(mobile): keep pagination buttons in one row on mobile
- `76027d7` – docs(.agent): add English Desktop/Tablet/Mobile responsive CSS rules
- `e69c035` – style(tablet): widen toast max-width and compact padding for landscape tablets
- `5b06963` – style(pagination): inherit font-family and pointer cursor on .page-link buttons
- `d94b230` – feat(search): match static pagination with sliding window and prev/next buttons
- `e4784a0` – docs(.agent): document 3-tier VOTD scraping, 00:00 fallback parity, and MCP timezone
- `7ad6c84` – fix(votd): prefer date near Verse of the Day in full HTML parsing
- `fb2e3ca` – docs: document 3-tier Bible.com scraping, shared 00:00 fallback, and MCP timezone
- `5d250ed` – fix(mcp): use Asia/Tehran date instead of UTC in get_daily_verse_and_inspiration
- `2be50eb` – feat(votd): add full HTML web-scraping layer before markdown fallback
- `94048fb` – fix(votd): bypass Jina cache, verify Bible.com date, and unify fallback pool across FA/DE/EN
- `e45e58b` – style(mobile,tablet): refine toast text size and safe-area bottom spacing

## [Commits] - 2026-12-26

- `21cb406` – style(tablet): adapt toast notification text and spacing for tablet viewports
- `7ca2b68` – fix(mobile): scope display:contents to .share-actions-row so Official Channels stays horizontal
- `de698c4` – style(shortlink): increase shortlink URL font-size for better readability
- `4f98427` – style(mobile): enlarge and evenly span share buttons full-width
- `a39424f` – fix(mobile): reset min-height so copy and share buttons are exact circles
- `8deddcc` – fix(mobile): move share @media(max-width:640px) after base rules so all 9 buttons stay in one row
- `3015238` – style(mobile): make copy and share buttons icon-only beside social icons
- `0be3a5a` – style(tablet): keep share actions and social icons in single row on iPad mini
- `31d2df1` – style(share): place social icons beside action buttons on desktop
- `244d5ec` – style(ui): shrink shortlink URL font-size and keep card action buttons single-line
- `92c61ec` – style(share): use stacked Share & ShortLink card layout across all viewports
- `b866d39` – style(share): split ShortLink and Share into two separate cards
- `dda83af` – chore(ui): shorten official channels label to کانال‌های رسمی
- `4b15339` – style(share): restore 2.35rem/0.5rem icon sizing and only compact below 420px
- `50db38f` – style(mobile,tablet): keep share icons single-row, full-width source buttons, normalize em-dash
- `a723e71` – style(tablet): stack hero action buttons vertically like mobile
- `33d9b9a` – style(mobile): keep shortlink URL on one line and reduce tag font size globally
- `2a8c17e` – feat(search): make category tags clickable links to /categories/&lt;slug&gt;/
- `c622d49` – style(video): render yellow series badge on dedicated row below category tags
- `e5c4ff2` – style(search): place search input full-width above filter dropdowns on desktop
- `3dcc1b2` – style(ui): stack tablet card/verse buttons, place yellow series tag below categories, tighten dropdown font
- `07b5ef7` – style(cards): place category badge-neutral consistently on second row in card-meta
- `4722054` – fix: replace em-dash (—) with hyphen (-) in UI and Persian auto-correction
- `c90a5e7` – fix(api): unify initial Loading... text and sync custom select on quick endpoint click
- `4b5be4e` – style(search): move category tag to card-meta and make View button full-width
- `df44eaf` – feat(ui): style all select dropdowns with themed custom select and inner scroll
- `12c09ed` – style(search): move live-search scrollbar into inner wrapper like modals
- `8c277bc` – style(mobile): widen mobile drawer to 352px and tighten live-search meta
- `6641772` – docs: sync Directory Structure in ARCHITECTURE.md with actual files
- `0d6fda4` – style(mobile): prevent badge/date wrapping inside live-search dropdown
- `61b62bb` – ci: add 7-day automatic workflow run cleanup and update retention/docs
- `a9db374` – style(mobile): stack .card-actions and .verse-actions full-width with equal height
- `49aafda` – docs: include mcp/ in ARCHITECTURE.md directory layout
- `d868d15` – docs: remove duplicate bullet points below README documentation table
- `1af9c1c` – docs: polish README and mcp/README layout, tables, and quick navigation
- `c86e37a` – docs: update TESTING.md and DEPLOYMENT.md for MCP cloud hosting and 4/4 tests
- `bc22afe` – docs: link mcp/README.md and MCP_INTEGRATION.md in README
- `b5864cc` – fix(mcp): use stateless StreamableHTTP in httpHandler and test initialize flow
- `49854aa` – docs(mcp): add cloud platform table with official URLs to mcp/README
- `a22a454` – feat(mcp): add Cloudflare Workers WebStandard adapter, wrangler.toml, and docs
- `52a95eb` – docs: add Vercel and Cloud PaaS badges to README and mcp/README
- `64a1194` – feat(mcp): add Vercel serverless handler and PaaS HTTP deployment support
- `e80d452` – chore(resources): omit subtitles from resource cards
- `02378a2` – chore(resources): replace repeated boilerplate subtitles with clean badges
- `612a631` – fix(ui,mobile): span full width for single-button .card-actions and prevent button text overflow
- `cfbedfe` – docs(testing): document Persian auto-correction test coverage in TESTING.md
- `d530b16` – fix(i18n): normalize به واسطهٔ/ۀ to به واسطه in Persian auto-correction
- `66e0d99` – fix(i18n): add Persian auto-correction for shifted spaces and Jesus/self-confidence forms
- `23203c1` – feat(seo): add noindex, nofollow to 404.html and document in SEO spec
- `310fab4` – feat(seo): refine FA meta description and label hero badge as independent archive

## [Commits] - 2026-12-25

- `a452886` – fix(ui,mobile): polish .cookie-toast spacing and font-size on mobile
- `7f4e37c` – fix(ui,cookie): isolate cookie-banner scroll inside .cookie-banner-inner
- `8be4ca8` – docs(agent): update TASKS, PUBLIC_API, and TESTING for Phase 15 (/docs/, 9 MCP tools, mobile polish)
- `e31e146` – fix(api): standardize initial #api-status-badge to Ready
- `62316a6` – fix(api): standardize statusBadge Connection error to English
- `7ca46c8` – fix(api,mobile): icon-only quick-test button on mobile and Loading... status
- `aa73dc9` – fix(ui,mobile): hide modal-footer caption text on mobile
- `db1d05d` – fix(ui,modal): restore mobile modal-body touch scrolling and polish modal-footer layout
- `f7ed42b` – fix(ui): contain modal and cookie-banner scroll within viewport across desktop/tablet/mobile
- `32314af` – fix(ui): enforce 2-col grid and equal button widths across cards, verse, and share bar
- `811c6bb` – fix(ui,mobile): polish .badge-accent and .card-meta .badge wrapping
- `2f99b3a` – fix(ui): equalize paired button widths in cards, verse box, and share bar
- `1f19d3c` – ui(docs): simplify Swift, Kotlin, Dart, and C# language labels
- `3343862` – fix(ui,mobile): pin YouTube iframe to full 16:9 .yt-embed-box on mobile/tablet
- `958dd36` – fix(mobile): bust CSS/JS cache, prevent li/code overflow, isolate modal title bdi
- `533ec2c` – fix(ui,mobile): remove duplicate JSON copy btn, move code copy btn, fix mobile/RTL polish
- `99dfc44` – feat(docs,mcp): match QR PNG parameters to site style (512x512, qzone=2, #0b1324)
- `6473472` – feat(ui,docs): use layers icon for API & MCP & DOC pill and sync *.md docs
- `7b5ad38` – feat(ui): use official T3 Code SVG icon from pingdotgg/t3code
- `6f6d0ff` – feat(ui): use official OpenCode SVG icon
- `ad6ee75` – feat(ui): use Windows icon for Windows PowerShell block on /mcp/
- `89d1460` – feat(mcp,docs): add OpenCode and T3 Code icons and MCP configurations
- `42a283c` – fix(ui): unify .btn/.btn-sm heights and keep hero buttons aligned
- `6d4f839` – fix(ui): restore original .cards-grid sizing on content/home/listing pages
- `67cb8c9` – docs: format REST JSON API quickstart with URL bar and endpoint cards
- `d353a98` – feat(ui): add dedicated MCP plug icon across footer, /api/, and /docs/
- `8c1d206` – docs(api,docs,mcp): use clean bullet lists in all feature cards
- `3a7ccc9` – docs(mcp): improve OS compatibility cards and add PowerShell code block
- `63da0e1` – feat(mcp,docs): add get_archive_stats, list_categories_and_filter, and get_share_and_qr_links tools
- `d42d7c3` – docs(mcp): add macOS, Linux, and Windows setup notes on /mcp/
- `594ef56` – feat(docs,api,mcp): add English comment headers to Batch and Quickstart bash blocks
- `268c5a2` – feat(docs): add English comment header to multi-endpoint cURL examples
- `debe007` – fix(docs): actually return mapped cases with English comment headers
- `fd36a80` – feat(docs,mcp): add English comments to 14-language examples and upgrade /mcp/ page
- `69683be` – style(docs,api): make card grids full-width and wrap AI sample prompt in notice-box
- `6399253` – fix(docs): strip bash comments on copy and use English comments in code blocks
- `3b88edf` – fix(syntax): highlight unquoted URLs cleanly and add client Best Practices cards
- `c36bbeb` – docs: add ready-to-copy MCP client setup configs on /docs/
- `322c320` – feat(docs,api): add 14-language Batch & Parallel reference table to /api/ and /docs/
- `371d7d0` – feat(api): upgrade Batch & Parallel section on /api/ to match /docs/ cards and code block
- `ea2daf6` – feat(docs): redesign /docs/ with quick-nav, cards, schema tables, and code blocks
- `0cbfc46` – fix(ui): keep Docs modal badge on a single line
- `03c0f2f` – feat(footer): add /docs/ link under Legal & Info
- `ba5b82e` – docs: add data schemas, caching, status codes, MCP tools, and test commands to /docs/
- `d0a7191` – feat(ui,docs): update footer pill to API & MCP & DOC and improve Docs tags for 14 languages
- `656d68d` – feat(docs,api): add multi-item and batch request examples across 14 languages
- `06582a0` – feat(docs): include all share channels in share code examples
- `137a742` – fix(css): scope fixed 460px height to #api-response-output only
- `f094d78` – test(docs): validate all 14 languages across all 8 API scenarios
- `e9da731` – fix(api): prevent layout shift and scroll jump in API live tester
- `f6e83d3` – docs: keep Developer Notes exclusively on /docs/
- `cec68e3` – docs/test: add Share scenario, fix QR cURL, and add docsExamples unit tests
- `ee3d1ad` – docs/api: match case dropdown to .filter-bar select and bust app.js cache
- `051ba40` – docs/api: add ShortLinks, Resources, and QR scenarios across all 14 languages
- `cca9995` – docs/api: add 4 selectable API scenarios across all 14 languages
- `962e745` – docs: fix FA bible/books.json jq example
- `6ec4c11` – api/docs: add multi-endpoint cURL examples and copy cURL without comments
- `e031c44` – api/docs: fix C++ RTL tab label and add VS Code JSON highlighting + 14-lang explorer to /api/
- `73f0088` – docs: fix daily.json fields, RTL code-tabs dir=ltr, and cache-bust CSS/JS
- `0313080` – docs: add VS Code syntax highlighting and 14-language code explorer (Web/Mobile/Desktop)
- `306f413` – docs: add /docs/ page for API v1 & MCP usage and examples
- `14e5bf6` – docs: update .agent/ docs for standalone mcp/ folder
- `7ac82fb` – docs: remove sibling repo badges from README and fix CSS icon
- `832099e` – docs: expand tech/language badges and remove status badge
- `b7fc086` – docs: add for-the-badge Shields.io badges to README and mcp/README
- `0f25cb2` – ci/mcp: add mcp/CHANGELOG.md auto-update workflow and MCP CI tests
- `1bfc105` – mcp: add standalone per-project mcp/ server, developer notes, and README
- `3a8a59c` – docs: update TASKS.md Phase 14 UI details
- `dc8e3a6` – ui: remove redundant footer buttons from API & MCP modal
- `aefe91c` – icons: render Antigravity SVG in currentColor to match other icons
- `d701e3b` – ui: add API & MCP selector modal in footer and multi-icon MCP config header
- `fa3c318` – api/mcp: use official Antigravity SVG and add inline JSON copy button with toast
- `0bc3ccb` – ui: use contextual toast icons and MCP config copy message
- `2e14816` – mcp: label manifest button as MCP Manifest JSON
- `54a2cff` – icons: sharpen Antigravity arch SVG path
- `9a6d7d3` – api/mcp: add MCP button on /api/ and scope search_content description to FA
- `b3c5c0e` – mcp: use original brand SVG icons for AI platform cards
- `fa02d24` – style(mcp): upgrade /mcp/ page with platform icon cards, .api-console blocks, and copy buttons
- `72b9bd2` – docs(mcp): mark MCP integration implemented in PLAN, PUBLIC_API, and MCP_INTEGRATION
- `f7a2f2c` – feat(mcp): add static /mcp/ setup hub and /mcp/manifest.json
- `aeec183` – docs(mcp): add MCP_INTEGRATION.md plan and Phase 14 tasks
- `3a0fdc8` – docs(tasks): document parenthesis and punctuation normalization
- `060aafb` – fix(text): normalize parentheses, guillemets, and punctuation spacing
- `5a051c8` – docs: document QR code, VOTD history, staggered cron, and content cleanup
- `fee3618` – feat(votd): persist daily Bible.com verses in data/archive/votd_history.json
- `6a40b59` – fix(votd): remove custom User-Agent header on r.jina.ai to avoid Cloudflare 403
- `b369e22` – fix(ui,votd): wrap RTL URLs in bdi, stagger VOTD cron with retry, and use live EN books count

## [Commits] - 2026-12-24

- `88e1885` – fix(qr): render PNG directly on canvas to avoid CSP blob block
- `aaab442` – fix(share): move icon-only QR button next to email and cache-bust app.js
- `ffe3fb6` – feat(share): add offline SVG QR code button, modal, and PNG download to share bar
- `cdade6f` – fix(videos): replace repeated/short YouTube descriptions with contextual summaries
- `d234508` – docs(deployment): remove incorrect amirargani.github.io URL from FA DEPLOYMENT.md
- `f5c9db7` – docs(agent): update test counts, page counts, and resource routes
- `edc999f` – docs(automation): document full r.jina.ai Bible.com VOTD fallback URL
- `cb410fa` – docs: update cron schedule (15 0,6,12,18 * * *) and Bible.com VOTD fallback
- `4702c4c` – fix(votd): add Jina reader fallback for Bible.com 403 and shift cron to 00:15/06:15 UTC

## [Commits] - 2026-12-23

- `7d3d499` – docs(agent): document /ebooks/ PDF fix and /audio/ mic icon
- `84aceac` – fix(ui): give /audio/ a distinct mic icon separate from /audiobooks/
- `fa20be0` – fix(resources): fix FA PDF URLs, DE podcast/ratgeber links, and EN 404 resource links
- `f4b0061` – docs(agent): document short_links table, Google verification, and 48x48 favicon in DATABASE.md & SEO_AND_PERFORMANCE.md
- `0b1048a` – docs(architecture): document playlist-aware categorizer, series chips, and chapter-only Bible parsing
- `8ef87b5` – docs(agent): record SEO favicon, chapter-only Bible parser, and playlist tagging updates
- `3ba3d22` – feat(tags): improve multi-tag consistency via playlistTitle, deduplicated scoring, and series chips
- `b90bf0f` – fix(bible): extract chapter-only Bible references across videos, devotionals, and posts
- `6e64d06` – feat(seo): add root /favicon.ico and 48x48 PNG icon for Google Search Console
- `b576648` – chore(seo): replace Google Search Console verification file for new owner account
- `6b28c5f` – chore(seo): add Google Search Console verification file
- `5ca5396` – docs: update scheduled sync cron to 30 1,7,13,19 * * *
- `59459a3` – fix(sync,ui): shift cron to :30 UTC after Bible.com rollover and prevent horizontal overflow

## [Commits] - 2026-12-22

- `96cdff5` – fix(sync): bypass Bible.com CDN cache on VOTD fetch and shift cron to 01:10/07:10/13:10/19:10 UTC

## [Commits] - 2026-12-21

- `bab6453` – docs: document full devotional text sync and YouTube boilerplate cleanup
- `2c555c3` – ci(sync): persist farsi_devotionals_cache.json on scheduled sync
- `2e94c53` – feat(sync): fetch and cache full Farsi devotional texts from tv.joycemeyer.org
- `f4ec60d` – feat(ui): strip YouTube social boilerplate from Farsi video text and render official channels share-bar card
- `da63492` – chore(ui): remove duplicate official channels card on Farsi video pages
- `a2d5c63` – style(ui): add official channels share-bar card on Farsi video pages
- `07ced4a` – style(ui): render official channel and inline source links as icon-only circular buttons
- `355bb98` – chore(share): remove Instagram button from share bar
- `0836379` – fix(og): move meta refresh inside noscript so WhatsApp/social crawlers render preview
- `88ab762` – fix(og): optimize preview image under 300KB and add image dimensions/refresh delay for WhatsApp
- `8876c0d` – feat(share): add Instagram icon button to social share bar
- `712b864` – style(share): switch social share buttons to icon-only circles
- `2f62215` – fix(changelog): escape HTML angle brackets in commit subjects
- `48ce2a6` – feat: add automatic ShortLinks (/s/&lt;code&gt;/), Open Graph/Twitter Cards, and social share bar
- `23c1bff` – feat(i18n): add automatic Persian orthography normalization and tests
- `3cb3529` – fix(i18n): replace به‌روز with بروز across Persian UI and config
- `de75acf` – feat(changelog): add English Auto-Sync entries to CHANGELOG.md
- `cf89c96` – docs(agent): document 6h cron, rebase autostash, daily filter, and progress bar fix
- `76d726a` – ci: use git pull --rebase --autostash and stage farsi_resources.json
- `21710bc` – fix(ui): snap reading progress bar to 100% at bottom across all viewports
- `2ba2c8e` – fix(build): exclude future-dated devotionals from Featured Devotional
- `a2df602` – ci(sync): switch scheduled sync to every 6 hours and bypass daily JSON cache

<!-- AUTO-SYNC-START -->
## [Auto-Sync 2027-01-02] - 2027-01-02

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1704** HTML pages, **763** search index entries).
- Content snapshot: **170** devotionals, **62** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2027-01-02`.

## [Auto-Sync 2027-01-01] - 2027-01-01

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1702** HTML pages, **762** search index entries).
- Content snapshot: **169** devotionals, **62** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2027-01-01`.

## [Auto-Sync 2026-12-31] - 2026-12-31

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1697** HTML pages, **760** search index entries).
- Content snapshot: **168** devotionals, **61** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-31`.

## [Auto-Sync 2026-12-30] - 2026-12-30

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1693** HTML pages, **758** search index entries).
- Content snapshot: **166** devotionals, **61** community posts, **531** videos & Shorts (**410** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-30`.

## [Auto-Sync 2026-12-29] - 2026-12-29

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1689** HTML pages, **756** search index entries).
- Content snapshot: **165** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-29`.

## [Auto-Sync 2026-12-28] - 2026-12-28

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1687** HTML pages, **755** search index entries).
- Content snapshot: **164** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-28`.

## [Auto-Sync 2026-12-27] - 2026-12-27

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1685** HTML pages, **754** search index entries).
- Content snapshot: **163** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-27`.

## [Auto-Sync 2026-12-26] - 2026-12-26

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1683** HTML pages, **753** search index entries).
- Content snapshot: **162** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-26`.

## [Auto-Sync 2026-12-25] - 2026-12-25

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1681** HTML pages, **752** search index entries).
- Content snapshot: **161** devotionals, **61** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-25`.

## [Auto-Sync 2026-12-24] - 2026-12-24

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1674** HTML pages, **750** search index entries).
- Content snapshot: **160** devotionals, **60** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-24`.

## [Auto-Sync 2026-12-23] - 2026-12-23

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1670** HTML pages, **748** search index entries).
- Content snapshot: **159** devotionals, **59** community posts, **530** videos & Shorts (**409** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-23`.

## [Auto-Sync 2026-12-22] - 2026-12-22

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1665** HTML pages, **746** search index entries).
- Content snapshot: **158** devotionals, **59** community posts, **529** videos & Shorts (**408** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-22`.

## [Auto-Sync 2026-12-21] - 2026-12-21

### Automatically Updated (`github-actions[bot]`)
- Static site rebuilt (**1663** HTML pages, **745** search index entries).
- Content snapshot: **157** devotionals, **59** community posts, **529** videos & Shorts (**408** videos + **121** Shorts).
- `README.md` snapshot metrics and cached resources updated to `2026-12-21`.
<!-- AUTO-SYNC-END -->

## [1.0.0] - 2026-12-20

### Added
- **Documentation Suite (`.agent/` & `README.md`):** Added comprehensive English `README.md` with automated snapshot metrics (`scripts/ops/updateReadme.mjs`) and technical `.agent/` documentation across `.agent/architecture/` (`ARCHITECTURE.md`, `DATABASE.md`, `DESIGN_SYSTEM.md`), `.agent/specs/` (`BIBLE_AND_COPYRIGHT.md`, `PUBLIC_API.md`, `SECURITY_AND_PRIVACY.md`, `SEO_AND_PERFORMANCE.md`), `.agent/ops/` (`AUTOMATION.md`, `TESTING.md`, `DEPLOYMENT.md`), `PLAN.md`, and `TASKS.md`.
- **Repository Standards:** Added `CHANGELOG.md`, `.gitattributes`, `.gitignore`, and `LICENSE` aligned with `amirargani/JoyceMeyer`.
- **Build-Time SQLite & FTS5 (`db/`):** Implemented 16-table normalized SQLite schema (`001_initial.sql`) with idempotent migrations, foreign keys, `content_fts`, and parameterized queries using Node.js native `node:sqlite`.
- **Automated Persian Content Sync (`scripts/sync/`):** Built source adapter (`sourceAdapter.mjs`) for `amirargani/JoyceMeyer` (`posts_archive.json`, `videos_archive.json`, `playlists_archive.json`), automated `tv.joycemeyer.org/farsi/` resource sync (`farsiResourcesSync.mjs` for `/audiobooks/`, `/ebooks/`, `/audio/`, `/airing-schedule/`), Persian Unicode/ZWNJ normalizer (`persianNormalizer.mjs`), Persian Bible reference extractor (`bibleParser.mjs`), weighted 9-category auto-categorizer, and 7-day rolling Daily Inspiration + official Bible.com Verse of the Day sync (`dailySelector.mjs`, `Europe/Berlin`).
- **Persian RTL Static Site Generator (`scripts/build/` & `public/`):** Generated **899** static RTL HTML pages (Landing with Hero Grid & KPI tiles, Devotionals, Posts, Videos, Resources, `/audiobooks/`, `/ebooks/`, `/audio/`, `/airing-schedule/`, Categories, 66 Bible books with live book filter and chapter links, Search, About Joyce Meyer, Legal/Copyright/Cookies, `404.html`, `sitemap.xml`, `robots.txt`, `.nojekyll`) with Light/Dark Mode, self-hosted `Vazirmatn-Variable.woff2` (`font-src 'self'`), inline SVG icon library (`icons.mjs`), accessible Modal System, Persian Cookie Consent Banner with RTL toggle switches and glassmorphic Toast, Two-Click YouTube privacy wall, Joyce Meyer portrait favicons/avatar, and dynamic `[data-live-stat]` counters.
- **Footer Language Switcher:** Added compact 3-column language switcher pills (`FA`, `EN`, `DE`) in `scripts/build/templates.mjs` and `public/assets/css/styles.css` linking between `joycemeyer-fa.github.io`, `joycemeyer-en.github.io`, and `joycemeyer-de.github.io`.
- **Drawer Live-Search Dropdown:** Enabled live-search autocomplete dropdown inside the mobile and tablet navigation drawer.
- **Public Read-Only Static JSON API (`v1.0.0`):** Added 11 versioned static JSON endpoints (`/api/v1/meta.json`, `daily.json`, `devotionals.json`, `posts.json`, `videos.json`, `categories.json`, `bible/translations.json`, `bible/books.json`, `resources.json`, `search-index.json`, `openapi.json`) and interactive Live API Explorer at `/api/`.
- **GitHub Actions CI/CD & Testing (`.github/workflows/`, `tests/`, `scripts/dev/`):** Added `sync-and-deploy.yml`, `ci.yml`, `auto-changelog.yml`, `scripts/ops/updateChangelog.mjs` (`npm run changelog`), `scripts/ops/updateReadme.mjs` (`npm run readme`), native `node:test` verification suite (`5/5` passing), and local preview server (`npm run preview`).

### Changed
- **Domain Standardization & Root Hosting:** Standardized site domain and references to `joycemeyer-fa.github.io` across all UI pages, footer, API metadata (`/api/v1/meta.json`, `/api/v1/openapi.json`), SQLite schema header, and documentation, with root `siteUrl` (`https://joycemeyer-fa.github.io`) and empty `basePath` in `config/site.json` and `.github/workflows/sync-and-deploy.yml`.
- **Responsive Header & Navigation Breakpoints:** Standardized header container width to `1400px`, equalized primary navigation link sizing, set tablet header switch to `1280px`, and raised inline desktop search breakpoint to `1500px`.
- **CI/CD Concurrency & Permissions:** Moved GitHub Actions concurrency to the job level and added `contents: write` in `.github/workflows/sync-and-deploy.yml` so the latest commit always builds, deploys, and persists `README.md` snapshot updates.

### Fixed
- **Mobile Modal & Cookie Banner Scrolling:** Fixed mobile modal and cookie banner scroll behavior using `dvh` viewport units and `touch-action: pan-y`.
- **Header Live-Search Dropdown Positioning:** Fixed desktop header `.live-search-dropdown` alignment so results stay anchored cleanly beneath the search bar.
- **Mobile & Safari Search Input Appearance:** Matched mobile and tablet search bar styling with desktop header search across Safari and Chrome.

### Updated
- **SQLite Migration & Linguist Config:** Updated `db/migrations/001_initial.sql` header comment for `joycemeyer-fa.github.io` and configured `.gitattributes` to mark `*.sql` migrations as detectable SQL in GitHub Linguist.
- **Deployment & Documentation (`.agent/` & `README.md`):** Documented GitHub `CONTENT_REPO_TOKEN` Fine-Grained PAT, `joycemeyer-fa` organization transfer, GitHub Pages (`Source: GitHub Actions`) setup, and updated `.agent/architecture/DESIGN_SYSTEM.md`, `.agent/ops/AUTOMATION.md`, and `.agent/TASKS.md`.

### Improved
- **Unified Custom Scrollbars:** Applied consistent custom thin scrollbars with rounded-corner track inset (`margin-block: 8px`, `scrollbar-gutter: stable`) and smooth touch scrolling (`touch-action: pan-y`) across `.live-search-dropdown`, `.mobile-drawer`, `.modal-body`, and `.cookie-banner`.

### Removed
- **Native Search Button Background:** Removed native browser button background artifacts on the mobile search submit button.

### Security
- **Zero-Tracking & Strict CSP Controls:** Enforced self-hosted fonts (`font-src 'self'`), XSS sanitization, parameterized SQLite queries, SHA-256 content deduplication, Bible publisher copyright gating (`NMV`, `PCB`, `TPV`), and Two-Click YouTube privacy wall (`youtube-nocookie.com` loaded only after consent).
