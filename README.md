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

A dated editorial desk with four sections: On the radar, Investigations, Lab notes and Archive. The first signal covers Discord Phoenix and GPUI: [SIG-001](https://bugnarokdev.github.io/explore/signals/001-discord-phoenix/). Official and attributed sources are linked, and early access is distinguished from general release. No independent Discord performance measurements are claimed.

The homepage is the editorial desk, not a long collection of full dossiers. The original investigation content has moved unchanged in substance to dedicated pages. Legacy home fragments `#experiments`, `#experiment-001`, `#experiment-002` and `#inside-zed-title` resolve to the Investigations tab and its entries. Without JavaScript, the cards remain directly accessible. Navigation and filters are progressively enhanced with a small local script. Without JavaScript, all editorial panels remain visible and navigable; filter controls are hidden. Keyboard support follows the tab pattern (Left/Right, Home/End, Enter/Space). Signals have stable standalone URLs.

## Structure

- `index.html`: focused home with hero, THE RADAR, operating principles and footer.
- `assets/site.css`: shared static styles for home and investigation pages.
- `investigations/001-internet-border-office/index.html`, `investigations/002-inside-zed/index.html`: complete standalone dossier pages.
- `assets/radar.css`, `assets/radar.js`: responsive, accessible editorial navigation; no runtime dependencies.
- `signals/001-discord-phoenix/index.html`: independently linkable, sourced first signal.
- `tests/check_radar.py`: Chromium interaction and no-JavaScript regression checks.
- `assets/chibi.webp`: small cropped portrait from the author's original Chibi Bugnarok reference sheet.
- `sitemap.xml`: canonical URLs of the landing, signals and investigations.

## Principles

- Satire is identified as such. Sources and dates remain accessible.
- No analytics scripts, registration, cookies, external runtime dependencies or forced interaction.
- No live DNS probes or fabricated statistics.
- Add future experiments only when they exist. No artificial publishing schedule.

## Deployment

Enable GitHub Pages from `main`, root folder (`/`). Intended URL: https://bugnarokdev.github.io/explore/
