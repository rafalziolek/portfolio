#!/usr/bin/env node
/**
 * Fails if any src JS/JSX module is unreachable from an App Router entry.
 * Prevents orphan components (HeroSection, Tooltip, NavLinks, …) from returning.
 */
import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");

const ENTRY_BASENAMES = new Set([
  "page.jsx",
  "page.js",
  "layout.jsx",
  "layout.js",
  "template.jsx",
  "template.js",
  "loading.jsx",
  "loading.js",
  "error.jsx",
  "error.js",
  "not-found.jsx",
  "not-found.js",
  "default.jsx",
  "default.js",
  "route.js",
  "route.jsx",
  "middleware.js",
]);

const IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[^'"\n]+from\s+)?["']([^"']+)["']|require\(\s*["']([^"']+)["']\s*\)/g;

async function walk(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (/\.(js|jsx)$/.test(entry.name) && !/\.dev\.(js|jsx)$/.test(entry.name))
      out.push(full);
  }
  return out;
}

function isEntry(file) {
  return ENTRY_BASENAMES.has(path.basename(file));
}

function resolveImport(fromFile, spec) {
  if (spec.startsWith("@/")) {
    return resolveExisting(path.join(srcRoot, spec.slice(2)));
  }
  if (spec.startsWith(".") || spec.startsWith("/")) {
    const base = spec.startsWith("/")
      ? path.join(root, spec)
      : path.resolve(path.dirname(fromFile), spec);
    return resolveExisting(base);
  }
  return null;
}

function resolveExisting(base) {
  const candidates = [
    base,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, "index.js"),
    path.join(base, "index.jsx"),
  ];
  for (const c of candidates) {
    try {
      if (requireFsStat(c)) return path.normalize(c);
    } catch {
      /* continue */
    }
  }
  return null;
}

function requireFsStat(p) {
  try {
    return fsSync.statSync(p).isFile();
  } catch {
    return false;
  }
}

async function main() {
  const files = await walk(srcRoot);
  const fileSet = new Set(files.map((f) => path.normalize(f)));
  const entries = files.filter(isEntry);

  const reachable = new Set();
  const queue = [...entries];

  while (queue.length) {
    const file = queue.pop();
    const norm = path.normalize(file);
    if (reachable.has(norm)) continue;
    reachable.add(norm);

    const source = await fs.readFile(file, "utf8");
    for (const match of source.matchAll(IMPORT_RE)) {
      const spec = match[1] || match[2];
      const resolved = resolveImport(file, spec);
      if (resolved && fileSet.has(resolved) && !reachable.has(resolved)) {
        queue.push(resolved);
      }
    }
  }

  const orphans = files
    .map((f) => path.normalize(f))
    .filter((f) => !reachable.has(f))
    .sort();

  if (orphans.length) {
    console.error(
      "Unreachable src modules (delete them or wire them from a page/layout):\n" +
        orphans.map((f) => `  ${path.relative(root, f)}`).join("\n")
    );
    process.exit(1);
  }

  console.log(
    `assert-reachable-modules: ${reachable.size} modules reachable from ${entries.length} entries`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
