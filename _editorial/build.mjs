import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { editorialBuild } from "./core.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const inputs = {};
async function gather(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await gather(path);
    else if (/\.(json|html|md)$/.test(entry.name) && entry.name !== "generated.json")
      inputs[relative(root, path).split("\\").join("/")] = await readFile(path, "utf8");
  }
}
await gather(join(root, "_editorial"));
const outputs = editorialBuild(inputs);
let previous = [];
try { previous = JSON.parse(await readFile(join(root,"_editorial/generated.json"),"utf8")); }
catch (error) { if (error.code !== "ENOENT") throw error; }
const stale = previous.filter(path => !(path in outputs));
if (stale.length) throw new Error("Remove obsolete generated files explicitly: "+stale.join(", "));
let drift = [];
for (const [path, value] of Object.entries(outputs)) {
  const full = join(root,path), expected = Buffer.from(value);
  if (check) {
    let actual;
    try { actual = await readFile(full); } catch (error) { if (error.code !== "ENOENT") throw error; }
    if (!actual || !actual.equals(expected)) drift.push(path);
  } else {
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, expected);
  }
}
if (drift.length) throw new Error("Generated output is stale: "+drift.join(", ")+"; run node _editorial/build.mjs");
console.log((check?"Verified ":"Generated ")+Object.keys(outputs).length+" files.");
