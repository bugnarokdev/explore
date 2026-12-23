# EXPLORE.

**Serious research. Unserious interfaces.**

Independent web experiments, made in Bugnarok by [@BugNaR0k](https://x.com/BugNaR0k). English-first, sober by default, open to future experiments.

[Visit EXPLORE](https://bugnarokdev.github.io/explore/)

## Experiment 001 / Internet Border Office

[Open dossier 001](https://bugnarokdev.github.io/explore/investigations/001-internet-border-office/)

Two editorial angles on the same documentary investigation. The original French X article is linked; the English angle currently links to the English documentary edition until its X article URL is supplied. The six original editions remain independent and unchanged.

## Experiment 002 / Inside Zed

[Open dossier 002](https://bugnarokdev.github.io/explore/investigations/002-inside-zed/)

An independent, bilingual longitudinal study of Zed's Rust engine. Compares the November source revision with Zed v1.32.0: 33 scenarios on each revision, 66 successful test executions and 198,800 individual timings across eleven workload configurations. Eight alternating measurement pairs were run on a single virtualized host. The results do not establish equivalence or a general speedup; graphical GPUI experiments remain open.

- [Second edition](https://bugnarokdev.github.io/inside-zed/measurements.html#second-edition)
- [Full study](https://bugnarokdev.github.io/inside-zed/)
- [Independent research repository and reproduction protocol](https://github.com/bugnarokdev/inside-zed)
- [Raw measurement run](https://github.com/bugnarokdev/inside-zed/actions/runs/48940374780)

The historical Inside Zed pages and Experiment 001 remain unchanged and independently accessible.

## THE RADAR / Signals

A dated editorial desk with four sections: On the radar, Investigations, Lab notes and Archive. The Radar currently features [SIG-001 / Discord Phoenix](https://bugnarokdev.github.io/explore/signals/001-discord-phoenix/), [SIG-002 / When AI agents lose the plot](https://bugnarokdev.github.io/explore/signals/002-agents-play-games/) and [SIG-003 / BLOOD: first contact](https://bugnarokdev.github.io/explore/signals/003-blood-first-bench/). SIG-001 examines Discord's Rust + GPUI rollout without EXPLORE performance benchmarks. SIG-002 analyzes Tracebit's AWS agent deception experiment, with third-party results explicitly attributed and no independent replication claims. SIG-003 connects the author's launch post with BLOOD's language design and an archived first benchmark on shared hardware; author claims, independent measurements and future dedicated-machine work remain distinct.

SIG-003 cites pinned source snapshots, recalculates CPU ratios from raw timings and records the independent benchmark repository's restricted access at publication. The original supplied X screenshot is preserved unchanged under `assets/evidence/`. It does not claim that the current replay script reproduces the complete archive, and it excludes compilation timings whose success was not established. No new BLOOD benchmark campaign was run for this edition. The language, performance and WebAssembly topics, search, source library, graph, RSS, archive, Markdown export and share card are generated from the same catalog record.

The homepage is the editorial desk, not a long collection of full dossiers. The original investigation content has moved unchanged in substance to dedicated pages. Legacy home fragments `#experiments`, `#experiment-001`, `#experiment-002` and `#inside-zed-title` resolve to the Investigations tab and its entries. Without JavaScript, the cards remain directly accessible. Navigation and filters are progressively enhanced with a small local script. Without JavaScript, all editorial panels remain visible and navigable; filter controls are hidden. Keyboard support follows the tab pattern (Left/Right, Home/End, Enter/Space). Signals have stable standalone URLs.

## Editorial foundation / Lot 04

The catalog in `_editorial/catalog.json` holds publication IDs, paths, topic membership, relationships, source records and explicitly maintained revision histories. Publication dates identify the original research edition or signal; the RSS publication date is the first recorded editorial revision in EXPLORE, not a reconstructed timestamp of the earlier external research.

- Signals are written in a deliberately small Markdown subset (paragraphs, H2/H3, emphasis, links, lists, fenced code, simple pipe tables). Tables require outer pipes and consistent column counts; use `\|` for a literal pipe inside a cell. Source references use `[1](#source-1)` and the numbered source records in the catalog. Raw HTML is escaped.
- The two existing illustrated investigation pages keep their authored HTML templates, diagrams, tables and evidence links. They use the same metadata, topics, revisions and sharing system. They are not presented as newly measured or rewritten investigations.
- The homepage cards, filters and archive, topic index and individual topic pages, RSS, sitemap and publication-specific 1200 × 630 PNG cards are generated from the catalog. The two Lab notes cards remain explicitly authored in the home template.
- The share graphics are offline-generated retro bitmap designs, without external fonts, images or web services. They are served as real PNG files. Preview rendering on third-party social networks depends on their crawlers and caches.

### Publish or revise

1. Edit the appropriate Markdown source or trusted HTML template under `_editorial/content/`.
2. Add or update the catalog record; append a dated revision with a meaningful note when changing a published article. Keep its ID and URL stable. Add topics and related IDs only when supported by the content.
3. Run the following commands with Node.js 22 and Python 3.12:

```sh
node _editorial/build.mjs
node _editorial/build.mjs --check
node --test tests/check_editorial.mjs
python tests/check_editorial.py
```

Commit the sources and all changed generated outputs together. The check command rejects drift. If removing a generated publication or topic, explicitly remove its obsolete files and update the generated manifest as part of the reviewed change; never silently delete a public URL. Chromium regression tests run in CI with the existing Playwright setup.

The site remains static. GitHub Pages serves the committed generated files; no Node process, database, external package or CI write token is needed in production. Keep the existing Pages configuration.

[Topics](https://bugnarokdev.github.io/explore/topics/) · [RSS feed](https://bugnarokdev.github.io/explore/feed.xml)

## Knowledge & Experience / Lot 05

The knowledge index is derived from the same public catalog. Search filters all publication, topic and source records locally, including publication body text. Every publication links directly to its focused graph view (`network/?focus=SIG-002`), scoped search (`search/?q=SIG-002&kind=publication`) and its primary source record. The Network header entry and its latest-signal default make new research discoverable. The source library deduplicates exact URLs and preserves publication-specific context. It indexes the documents linked by EXPLORE, not every reference inside the independently hosted studies, and does not attest that external URLs are still reachable or that their claims are true.

The network displays a selected node and its direct neighbors. Edges have three distinct meanings: topic membership, explicit editorial relation, and linked source. SIG-002 shares the Performance measurement topic with INV-002, not a claimed engineering dependency or identical benchmark; no unsupported editorial relationship is added. An accessible text list remains available without JavaScript. The JSON graph is downloadable. Chronological navigation and Markdown text editions are generated for each publication; illustrated dossiers link to their original graphics and full research. The static 404 uses the project-root path so it works for nested missing URLs; it is excluded from the sitemap.

No backend, framework, telemetry, browser storage or external assets were added. Local JS and HTML size guards are regression budgets, not measured page-load or Lighthouse scores. The complete public release still requires visual review on physical devices, a live deployment check and social crawler verification.

## Structure

- `index.html`: focused home with hero, THE RADAR, operating principles and footer.
- `assets/site.css`: shared static styles for home and investigation pages.
- `investigations/001-internet-border-office/index.html`, `investigations/002-inside-zed/index.html`: complete standalone dossier pages.
- `assets/radar.css`, `assets/radar.js`: responsive, accessible editorial navigation; no runtime dependencies.
- `signals/001-discord-phoenix/index.html`: independently linkable, sourced first signal.
- `_editorial/core.mjs`, `_editorial/build.mjs`: dependency-free deterministic generator and drift-check CLI.
- `_editorial/generated.json`: generated-file manifest.
- `assets/editorial.css`, `assets/share/`: editorial components and generated PNG cards.
- `topics/`, `feed.xml`: generated knowledge index and RSS.
- `tests/check_editorial.mjs`, `tests/check_editorial.py`: generator validation, HTML/XML consistency and binary PNG verification.
- `tests/check_radar.py`: Chromium interaction and no-JavaScript regression checks.
- `assets/chibi.webp`: 192 × 192 WebP portrait optimized from the author's supplied HD Chibi Bugnarok artwork; original proportions and transparency retained.
- `sitemap.xml`: canonical URLs of the landing, signals and investigations.

## Principles

- Satire is identified as such. Sources and dates remain accessible.
- No analytics scripts, registration, cookies, external runtime dependencies or forced interaction.
- No live DNS probes or fabricated statistics.
- Add future experiments only when they exist. No artificial publishing schedule.

## Deployment

Enable GitHub Pages from `main`, root folder (`/`). The committed `.nojekyll` marker serves generated files as-is, including downloadable Markdown. All source material in this public repository is public; do not put credentials, private notes or unpublished work in the deployment tree. Intended URL: https://bugnarokdev.github.io/explore/
