BLOOD caught our attention with a systems-language proposition: ownership without explicit lifetime annotations, typed effects, an integrated verification library, native interfaces and WebAssembly. Our first X post recorded that proposition and its pre-alpha caveats. This article follows it with a closer reading of the project and the first measurements archived in our independent benchmark repository. [1](#source-1) [13](#source-13)

**The first run is mixed, and useful:** the Blood regex program finishes close to our Rust program and behind ripgrep; the Blood NDJSON program leads the four implementations measured; the combined WASM module is **23.3% smaller after gzip** than its Rust counterpart. These are observations from **shared, non-dedicated hardware**, tied to particular programs and inputs. [8](#source-8) [9](#source-9) [10](#source-10)

## From the launch post to the source.

The starting point is our 23 December 2026 post about Kit Langton's BLOOD announcement. The supplied screenshot is preserved as an editorial source. It records what prompted the investigation; it is not evidence that every performance claim in the launch has been independently verified. [13](#source-13)

There is already a useful update to that post: **the official website links to a separate public benchmark repository**. Our initial wording about a missing CPU harness link is therefore not the current state of the sources we can consult. The upstream benchmark README also documents shared-cloud conditions, noisy measurements and cases where Blood loses. Those qualifications belong beside the headline numbers. [6](#source-6) [16](#source-16)

This edition keeps three records separate: the project's design and published claims, our archived first benchmark under **Blood 0.0.19**, and the questions left for a later dedicated-machine run. No new benchmark campaign was run while preparing this article.

## What makes the language interesting.

BLOOD is a systems language whose compiler is described as self-hosting. It targets native code and WebAssembly. The documented native platforms include macOS 15+ on Apple Silicon and Linux on x86-64 and arm64; Windows x86-64 support is experimental. The repository bundles the compiler, tooling and a broad library collection. [1](#source-1)

Its ownership model aims to make resource management explicit without requiring lifetime-parameter annotations. A borrowed `view` still has a lifetime: it must not outlive the storage it refers to, and the compiler tracks where it came from. **Removing the annotation does not remove the underlying constraint.** This is an ergonomics proposal worth examining in real programs. [2](#source-2)

Typed effects make another part of a program's requirements visible. `needs { ... }` names required services, `fails { ... }` names possible error types, and `provide { ... }` supplies implementations. A test can substitute a clock or filesystem implementation. The project describes service calls as resolved at compile time. The interesting question is how much hidden setup this removes from everyday testing and maintenance. [1](#source-1) [3](#source-3)

Compile-time generation uses Blood functions through `@derive`, with applications including JSON serialization, CLI definitions and HTTP APIs. Native UI is GPU rendered; the documentation distinguishes the native `ui` package from browser-oriented `ui.web`. These features make the project broader than a compiler benchmark: it is proposing a fairly integrated way to build applications. Our first run did not measure UI responsiveness or desktop resource use. [1](#source-1)

## Verification needs a precise scope.

The `verify` library includes model exploration, property testing, differential testing and reduction of failing cases. A model checker examines the states reachable in **the model supplied by the developer**. That is valuable, but the result is only as relevant as the model and the properties it represents. [4](#source-4)

The library explicitly distinguishes `Proved`, `Bounded`, `Sampled`, `Violated` and `Unknown`. Completing an exhaustive exploration, stopping at a resource limit and finding no failure in random samples are different outcomes. A built-in checker does not automatically prove an application correct. [4](#source-4)

The current implementation also has an explicit maturity boundary. BLOOD describes itself as **early pre-alpha**, warns of breaking changes before 1.0, and says its ownership checker still accepts some unsafe programs. Its security policy identifies cryptography and TLS as unaudited and unsuitable for production use. The FFI permission is not a sandbox. These are the project's own limitations, relayed here without a security audit. [1](#source-1) [5](#source-5)

## The first independent run.

The benchmark archive records a run on **23 December 2026** in a shared Linux container. Its environment file and report identify the following setup. Memory figures come from the report's cgroup observation; visible host memory is not the container's usable allowance. [7](#source-7) [15](#source-15)

| Recorded component | Environment |
| --- | --- |
| OS and architecture | Debian 13, Linux 6.18.62, x86-64 |
| Exposed CPU | Intel Xeon Platinum 8581C, 5 vCPUs, shared host |
| Memory | 5.9 GiB visible; about 4 GB usable under the reported cgroup limit |
| Blood compiler | 0.0.19, build `#5e13f0cd`, store `#c0ae8ad1` |
| Rust and Cargo | 1.100.1 |
| CPU comparison tools | ripgrep 14.1.1, jq 1.7, C++ / simdjson 3.12.3-1 |
| Measurement tools | hyperfine 1.19.0; Node 22.24.0 and Bun 1.4.0 for WASM |

The two CPU tests use deterministic generated inputs. The archived parity record reports **22,090 identical output lines for regex** and **55,363 for NDJSON** across their respective candidates. That checks the outputs on these fixtures; it does not establish equivalence for every possible input. The CPU JSON files each contain **10 timings per candidate**, all with zero exit codes; the recorded protocol specifies three warmups and redirects output to `/dev/null`. [7](#source-7) [8](#source-8) [9](#source-9) [10](#source-10) [11](#source-11)

The CPU programs were written for this independent experiment. They are **not the project's official `bgrep` and `bjq` executables**. The report records memory-limit failures when trying the larger upstream setup. Consequently, this run does not directly reproduce or invalidate the site's headline CPU comparisons. [7](#source-7)

## Regex: ripgrep leads this test.

The task searches approximately **50 MiB of generated logs** for `ERROR .*(timeout|refused)`. The numbers below are recalculated from the archived hyperfine JSON. Lower elapsed time is better. [7](#source-7) [8](#source-8)

| Measured program | Median, ms | Mean, ms | Standard deviation, ms |
| --- | ---: | ---: | ---: |
| ripgrep | **24.22** | 24.39 | 0.63 |
| Blood / `pkg/regex` | 52.05 | 54.13 | 6.62 |
| Rust / `regex` | 53.06 | 53.38 | 1.45 |

The Blood program takes about **2.15 times ripgrep's elapsed time** here. Blood and the Rust program have nearby medians, separated by roughly one millisecond. With this small shared-host sample and Blood's larger variation, that gap does not establish a reliable advantage between the two programs. [8](#source-8)

Input handling is part of the result. The report documents a copied file read in the Blood program and memory mapping in the Rust regex program. Blood also records substantially more system CPU time. The table measures the whole execution path, including input and output choices, rather than an isolated comparison of regex engines. [7](#source-7) [8](#source-8)

## NDJSON: Blood leads these implementations.

This task processes approximately **15 MiB of newline-delimited JSON**, keeps events with `status >= 400`, and emits the `id`, `path` and `ms` fields. The archived outputs agree on the supplied data. [7](#source-7) [10](#source-10)

| Measured program | Median, ms | Mean, ms | Standard deviation, ms |
| --- | ---: | ---: | ---: |
| Blood / `std.json` and derived type | **22.86** | 23.26 | 0.82 |
| C++ / simdjson | 25.85 | 25.96 | 0.74 |
| Rust / `serde_json` | 40.79 | 41.06 | 0.79 |
| jq | 304.44 | 304.88 | 9.46 |

Dividing each competitor's median by Blood's gives elapsed-time ratios of approximately **1.13 for simdjson, 1.78 for the Rust program and 13.32 for jq**. The 1.13 figure is calculated from the raw values, correcting the report's rounded 1.12 figure. This is a useful result for this filtering task. [9](#source-9)

It also needs an implementation-level reading. jq interprets a general-purpose filter while the other candidates are compiled programs for the task. Buffering, allocation and output construction differ. In particular, the Rust JSON source uses **`BufReader` and line splitting**, although the report labels it as memory mapped. We follow the source code on that point. These timings do not isolate parser speed or establish that a language is intrinsically faster. [7](#source-7) [14](#source-14)

## WebAssembly: a smaller module in this build.

The WASM part independently executes the project's existing comparison suite. Its test design is therefore upstream's; the execution and archived results belong to the independent run. The recorded combined modules have these sizes. [7](#source-7) [10](#source-10) [11](#source-11)

| Module | Uncompressed bytes | Bytes after `gzip -9 -n` |
| --- | ---: | ---: |
| Blood | 234,913 | **73,192** |
| Rust | 255,238 | 95,421 |

That is **23.3% fewer gzip-compressed bytes** for Blood in this build, calculated as `(95,421 - 73,192) / 95,421`. The uncompressed difference is about 8.0%. Module size is a useful, concrete property; it does not by itself establish startup time, runtime speed or memory use in a browser. [10](#source-10)

The archived runtime reports vary by workload and JavaScript engine. For example, their `json_ndjson` elapsed-time ratio, Rust divided by Blood, is about **1.06 in Node/V8 and 1.16 in Bun/JavaScriptCore**. The suite also flags `regex_teddy` as an asymmetric algorithm comparison. We do not turn those rows into a single language score. [10](#source-10) [12](#source-12)

The current upstream WASM README keeps its speed figures pending a rerun and publishes a separate size comparison under Blood 0.0.18. Its reported 25-27% gzip reduction is a different build record from our 23.3% result under 0.0.19. Both need their versions and compilation conditions attached. [12](#source-12)

## What this archive does not settle.

**Incremental compilation remains open.** The README's approximately 0.2-second check concerns a one-line edit inside the compiler across its 3.6-million-line codebase. It is not a claim about a complete cold build. Our report records memory constraints on that larger setup. Its smaller compilation timings cannot establish a clean comparison either: the timing helper suppresses command failures, and cache conditions are not normalized. We therefore leave those timings out of the performance tables. [1](#source-1) [7](#source-7) [11](#source-11)

**Three rejection checks have a narrow meaning.** Archived diagnostics show rejection of use after move, mutation while a borrowed view remains live, and returning a view into local storage. They document those examples. They do not prove completeness of the ownership checker, whose known gaps are stated upstream. [5](#source-5) [10](#source-10)

**The archive is ahead of the replay script.** The current script can stop on the first expected compilation rejection, some later commands tolerate failure, and exact Rust dependency lockfiles are absent. Several artifact formats also differ from what the current script emits. The saved CPU timings have successful exit codes, but we have not established that this script revision regenerates the entire archive end to end. That distinction matters before presenting a one-command reproduction. [8](#source-8) [9](#source-9) [10](#source-10) [11](#source-11)

**Access is limited at this edition.** The independent benchmark repository was private when checked on 23 December. Its links require authorized GitHub access. The figures above are an editorial account of the owner's archived evidence, not a promise that every reader can inspect those artifacts today. The upstream language and benchmark repositories are public. [6](#source-6) [7](#source-7)

## A dedicated run can come later.

A later campaign on a dedicated machine would address a different question: do these differences persist with controlled resources and a replayable protocol? There is no need to delay this first coverage until that campaign exists.

The useful next steps are to pin the compiler and dependencies, make every success and expected rejection explicit, retain fresh logs, control cache state, repeat measurements in alternating order and record variation. Comparable input/output paths and the official CLI programs would make it easier to explain which layer is responsible for a difference. UI behavior and everyday development workflows would need their own tests.

**Our reading today:** BLOOD earns continued attention through the combination of language ergonomics, effects, verification and an integrated application stack. The first run adds specific observations: a loss to ripgrep, nearby regex timings against our Rust program, a strong NDJSON result and a smaller compressed WASM module. Its maturity and the limits of the archive remain part of that record. A dedicated follow-up can strengthen or revise it without turning the launch into a verdict.

## Versions behind this edition.

- **Language documentation:** `anomalyco/blood` at `012f0a3cb383b49ee7a649219b4d7cceeb27cfac`, checked 23 December 2026. [1](#source-1)
- **Upstream benchmark snapshot:** `anomalyco/blood-benchmarks` at `a093f1b164ce82a11b5e2d418816631dace3a19e`. Its README describes mainly Blood 0.0.17 receipts; these are not our 0.0.19 measurements. [6](#source-6)
- **Independent archive:** `bugnarokdev/blood-bench-indep` at `a2f414e7966a263b0e7b6b6c3c5d7cc8931455f7`. Recorded Blood binary 0.0.19, build `#5e13f0cd`; the source tag used by the benchmark is `v0.0.19`, commit `2d107f137191b2c89b36998034017627a48fbf34`. [7](#source-7) [15](#source-15)
