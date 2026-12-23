import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";
import { editorialBuild } from "../_editorial/core.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const inputs = {};
function gather(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) gather(path);
    else if (/\.(json|html|md)$/.test(entry.name) && entry.name !== "generated.json")
      inputs[relative(root, path).replaceAll("\\", "/")] = readFileSync(path, "utf8");
  }
}
gather(join(root, "_editorial"));
const catalogPath = "_editorial/catalog.json";
function changed(mutate) {
  const catalog = JSON.parse(inputs[catalogPath]);
  mutate(catalog);
  return {...inputs, [catalogPath]: JSON.stringify(catalog)};
}
const sourcePath = JSON.parse(inputs[catalogPath]).publications.find(p => p.kind === "signal").source;
test("byte-for-byte deterministic generation, with no external state", () => {
  const first = editorialBuild(inputs), second = editorialBuild(inputs);
  assert.deepEqual(first, second);
  assert.ok(first["feed.xml"]);
  assert.ok(first["topics/gpui/index.html"]);
});
test("reject duplicate publication IDs", () => {
  assert.throws(() => editorialBuild(changed(c => c.publications.push(c.publications[0]))), /Duplicate IDs/);
});
test("reject undefined topic and dangling relation", () => {
  assert.throws(() => editorialBuild(changed(c => c.publications[0].tags.push("unknown-topic"))), /Unknown topic/);
  assert.throws(() => editorialBuild(changed(c => c.publications[0].related.push({id:"INV-999", reason:"Test"}))), /Invalid relation/);
});
test("reject nonmonotonic revision and invalid dates", () => {
  assert.throws(() => editorialBuild(changed(c => c.publications[0].revisions.push({version:"1.0",date:"2026-12-13",note:"Duplicate"}))), /Revision order/);
  assert.throws(() => editorialBuild(changed(c => c.publications[0].date="2026-02-31")), /Invalid date/);
});
test("reject invalid source citations and unsafe links", () => {
  assert.throws(() => editorialBuild({...inputs,[sourcePath]:inputs[sourcePath]+"\n[999](#source-999)\n"}), /Missing cited source/);
  assert.throws(() => editorialBuild({...inputs,[sourcePath]:inputs[sourcePath]+"\n[unsafe](javascript:alert)\n"}), /Unsafe Markdown link/);
});
test("escape raw HTML in Markdown", () => {
  const result = editorialBuild({...inputs,[sourcePath]:inputs[sourcePath]+"\n<script>alert(1)</script>\n"});
  const html = result["signals/001-discord-phoenix/index.html"];
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(!html.includes("<script>alert(1)</script>"));
});
test("pipe tables preserve semantic headers, inline escaping and adjacent paragraphs", () => {
  const fixture = [
    "## Table fixture",
    "",
    "Text before table.",
    "| Tool | Median | Note |",
    "| --- | ---: | :---: |",
    "| Blood [1](#source-1) | **52.05 ms** | <script>alert(1)</script> |",
    "| Rust | 53.06 ms | `a\\|b` |",
    "Text after table."
  ].join("\n");
  const result = editorialBuild({...inputs,[sourcePath]:inputs[sourcePath]+"\n\n"+fixture});
  const publication = JSON.parse(inputs[catalogPath]).publications.find(p => p.source === sourcePath);
  const html = result[publication.path + "index.html"];
  assert.ok(html.includes('<div class="editorial-table" role="region" aria-label="Table fixture (table)" tabindex="0"><table>'));
  assert.ok(html.includes('<thead><tr><th scope="col">Tool</th><th scope="col" class="align-right">Median</th><th scope="col" class="align-center">Note</th></tr></thead>'));
  assert.ok(html.includes('<td>Blood <a href="#source-1">[1]</a></td><td class="align-right"><strong>52.05 ms</strong></td>'));
  assert.ok(html.includes('<td class="align-center">&lt;script&gt;alert(1)&lt;/script&gt;</td>'));
  assert.ok(html.includes('<td class="align-center"><code>a|b</code></td>'));
  assert.ok(html.includes('<p>Text before table.</p>\n<div class="editorial-table"'));
  assert.ok(html.includes('</tbody></table></div>\n<p>Text after table.</p>'));
});
test("pipe tables reject ambiguous columns and unsafe cell links", () => {
  for (const [fixture, error] of [
    ["| Tool | Median |\n| --- |\n| Blood | 52.05 |", /Invalid Markdown table header/],
    ["| Tool | |\n| --- | --- |\n| Blood | 52.05 |", /Invalid Markdown table header/],
    ["| Tool | Median |\n| --- | --- |\n| Blood | 52.05 | extra |", /Inconsistent Markdown table columns/],
    ["| Tool | Median |\n| --- | --- |\n| [bad](javascript:alert) | 52.05 |", /Unsafe Markdown link/]
  ]) {
    assert.throws(() => editorialBuild({...inputs,[sourcePath]:inputs[sourcePath]+"\n\n"+fixture}), error);
  }
});
test("a new Markdown signal is indexed automatically", () => {
  const catalog = JSON.parse(inputs[catalogPath]);
  const nextNumber = Math.max(0, ...catalog.publications
    .filter(p => p.kind === "signal")
    .map(p => Number(p.id.split("-")[1]))) + 1;
  const number = String(nextNumber).padStart(3, "0");
  const fixtureId = `SIG-${number}`;
  const fixturePath = `signals/${number}-test-signal/`;
  const fixtureSource = "_editorial/content/test-signal.md";
  const expectedSignalCount = catalog.publications.filter(p => p.kind === "signal").length + 1;
  const expectedSourceCount = new Set(catalog.publications.flatMap(
    p => (p.sources || []).map(source => source.url))).size;

  const extra = changed(c => {
    const first = c.publications.find(p => p.kind === "signal");
    const p = {...first,id:fixtureId,path:fixturePath,source:fixtureSource,
      title:"Test signal.",archive_title:"Test signal",tags:["rust"],related:[],
      card:{lines:["TEST","SIGNAL"],subtitle:"RUST / TEST",motif:"signal"}};
    delete p.feature_template;
    delete p.feature_sources;
    delete p.feature_architecture_source;
    delete p.sections;
    c.publications.push(p);
  });
  extra[fixtureSource] = "## Test section\n\nA synthetic test fixture. [1](#source-1)\n";
  const result = editorialBuild(extra);
  assert.ok(result[fixturePath + "index.html"]);
  assert.ok(result[`assets/share/${fixtureId.toLowerCase()}.png`] instanceof Uint8Array);
  assert.ok(result["index.html"].includes(
    `${String(expectedSignalCount).padStart(2, "0")} signals`));
  assert.ok(result["index.html"].includes(`id="signal-${number}"`));
  for (const path of ["feed.xml","sitemap.xml","topics/rust/index.html"])
    assert.ok(result[path].includes(fixturePath), path);
  assert.ok(!result["topics/gpui/index.html"].includes(fixturePath));
  assert.ok(result["search/index.html"].includes("Test signal."));
  assert.ok(result[`exports/${fixtureId.toLowerCase()}.md`].includes(
    "A synthetic test fixture."));
  const graph = JSON.parse(result["network/graph.json"]);
  assert.ok(graph.nodes.some(n => n.id === fixtureId));
  assert.ok(graph.edges.some(e => e.a === fixtureId && e.b === "topic:rust"));
  assert.equal(graph.nodes.filter(n => n.kind === "source").length, expectedSourceCount);
  assert.ok(result["sources/index.html"].includes(`${fixtureId} / Test signal.`));
});

test("reject source metadata that is not backed by a dossier link", () => {
  assert.throws(() => editorialBuild(changed(c => c.publications.find(p => p.id === "INV-001").sources.push({
    url:"https://example.org/unlinked",title:"Unlinked",type:"Research edition",note:"Fixture"
  }))), /Unlinked dossier source/);
});

test("published signals retain their featured Radar presentations", () => {
  const page = editorialBuild(inputs)["index.html"];
  assert.ok(page.includes('<article id="signal-001" class="radar-lead"'));
  assert.ok(page.includes('<article id="signal-002" class="radar-lead radar-lead--games" data-category="ai">'));
  assert.ok(page.includes('<article id="signal-003" class="radar-lead radar-lead--blood" data-category="engineering">'));
  assert.ok(page.includes("TETRIS / SINGLE KIMI K3 RUN"));
  assert.ok(page.includes("4,003"));
  assert.ok(page.includes("IMPOSSIBLE NETHACK / 139 ASSESSMENTS"));
  assert.ok(page.includes("−21%"));
  assert.ok(page.includes("×2.7"));
  assert.ok(page.includes('href="https://agentic.tracebit.com/agents-play-games/"'));
});
test("featured evidence references must exist in the catalog", () => {
  assert.throws(() => editorialBuild(changed(c => {
    c.publications.find(p => p.id === "SIG-002").feature_sources[0].number = 999;
  })), /Invalid featured source/);
});

test("each publication is discoverable in all knowledge surfaces", () => {
  const output = editorialBuild(inputs);
  const c = JSON.parse(inputs[catalogPath]);
  const graph = JSON.parse(output["network/graph.json"]);
  assert.equal(graph.defaultId, c.publications.filter(p => p.kind === "signal").sort((a,b)=>b.date.localeCompare(a.date))[0].id);
  for (const p of c.publications) {
    const page = output[p.path + "index.html"];
    assert.ok(page.includes('href="../../network/?focus=' + p.id + '"'), p.id + " graph link");
    assert.ok(page.includes('href="../../search/?q=' + p.id + '&amp;kind=publication"'), p.id + " search link");
    assert.ok(output["search/index.html"].includes(p.id), p.id + " searchable");
    assert.ok(graph.nodes.some(node => node.id === p.id), p.id + " network node");
    assert.ok(output["feed.xml"].includes(p.path), p.id + " feed");
    assert.ok(output["sitemap.xml"].includes(p.path), p.id + " sitemap");
    for (const t of p.tags) assert.ok(output["topics/" + t + "/index.html"].includes(p.path), p.id + " topic " + t);
  }
  assert.ok(graph.edges.some(e => e.a === "SIG-002" && e.b === "topic:performance" && e.type === "topic"));
  assert.ok(graph.edges.some(e => e.a === "INV-002" && e.b === "topic:performance" && e.type === "topic"));
  assert.ok(!graph.edges.some(e => e.type === "related" && (e.a === "SIG-002" || e.b === "SIG-002")));
  assert.ok(output["index.html"].includes("network/?focus=SIG-002"));
  assert.ok(output["network/index.html"].includes("publication-sig-002"));
});

test("featured Radar cards have two primary actions; relations stay in the dossier and graph", () => {
  const built = editorialBuild(inputs);
  const home = built["index.html"];
  const first = home.match(/<article id="signal-001" class="radar-lead"[\s\S]*?<\/article>/)?.[0];
  const second = home.match(/<article id="signal-002" class="radar-lead radar-lead--games"[\s\S]*?<\/article>/)?.[0];
  const third = home.match(/<article id="signal-003" class="radar-lead radar-lead--blood"[\s\S]*?<\/article>/)?.[0];
  assert.ok(first && second && third);
  for (const card of [first, second, third]) {
    const actions = card.match(/<div class="actions">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(actions);
    assert.equal((actions.match(/class="btn/g) || []).length, 2);
    assert.ok(!actions.includes("Related investigation"));
  }
  assert.ok(built["signals/001-discord-phoenix/index.html"].includes('href="../../investigations/002-inside-zed/"'));
  const graph = JSON.parse(built["network/graph.json"]);
  assert.ok(graph.edges.some(e => e.type === "related" &&
    ((e.a === "SIG-001" && e.b === "INV-002") ||
     (e.b === "SIG-001" && e.a === "INV-002"))));
});
