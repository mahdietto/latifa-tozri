import fs from "node:fs";
import path from "node:path";

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--slug") out.slug = argv[++i];
    else if (a === "--file") out.file = argv[++i];
  }
  return out;
}

const { slug, file } = parseArgs(process.argv.slice(2));
if (!slug) fail("Missing --slug <fable-slug>");
if (!file) fail("Missing --file <path-to-image>");

const repoRoot = process.cwd();
const coversDir = path.join(repoRoot, "src", "assets", "fables");
if (!fs.existsSync(coversDir)) fail(`Not found: ${coversDir}`);
if (!fs.existsSync(file)) fail(`File not found: ${file}`);

const allowed = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const ext = path.extname(file).toLowerCase();
if (!allowed.has(ext)) fail(`Unsupported extension: ${ext} (allowed: ${[...allowed].join(", ")})`);

const existing = [...allowed]
  .map((e) => path.join(coversDir, `${slug}${e}`))
  .find((p) => fs.existsSync(p));

const target = existing ?? path.join(coversDir, `${slug}${ext}`);

fs.copyFileSync(file, target);
console.log(`Cover replaced: ${path.relative(repoRoot, target)}`);
