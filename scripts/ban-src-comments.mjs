#!/usr/bin/env node
/**
 * Fails if comments appear in src JS/JSX/SCSS.
 * Error names the fix: delete the comment or encode the constraint as code/lint/test.
 */
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");

async function walk(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (/\.(js|jsx|scss)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function findComments(source, filePath) {
  const hits = [];
  const isScss = filePath.endsWith(".scss");
  let i = 0;
  const n = source.length;
  let line = 1;
  let col = 1;

  const advance = () => {
    if (source[i] === "\n") {
      line += 1;
      col = 1;
    } else {
      col += 1;
    }
    i += 1;
  };

  const skipString = (quote) => {
    advance();
    while (i < n) {
      if (source[i] === "\\" && !isScss) {
        advance();
        if (i < n) advance();
        continue;
      }
      if (source[i] === quote) {
        advance();
        break;
      }
      advance();
    }
  };

  while (i < n) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      skipString(ch);
      continue;
    }
    if (ch === "/" && source[i + 1] === "/") {
      if (i > 0 && source[i - 1] === ":") {
        advance();
        advance();
        continue;
      }
      hits.push({ line, col, kind: "line" });
      while (i < n && source[i] !== "\n") advance();
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      hits.push({ line, col, kind: "block" });
      advance();
      advance();
      while (i < n - 1 && !(source[i] === "*" && source[i + 1] === "/")) {
        advance();
      }
      if (i < n) advance();
      if (i < n) advance();
      continue;
    }
    if (ch === "{" && source[i + 1] === "/" && source[i + 2] === "*") {
      hits.push({ line, col, kind: "jsx" });
      while (i < n - 1 && !(source[i] === "*" && source[i + 1] === "/")) {
        advance();
      }
      if (i < n) advance();
      if (i < n) advance();
      if (i < n && source[i] === "}") advance();
      continue;
    }
    advance();
  }
  return hits;
}

async function main() {
  const files = await walk(srcRoot);
  let failed = false;
  for (const file of files) {
    const source = await fs.readFile(file, "utf8");
    const hits = findComments(source, file);
    if (!hits.length) continue;
    failed = true;
    const rel = path.relative(root, file);
    for (const hit of hits) {
      console.error(
        `${rel}:${hit.line}:${hit.col}: comments are banned in src. Delete this ${hit.kind} comment, or encode the constraint as a type, assertion, lint, or test.`
      );
    }
  }
  if (failed) process.exit(1);
  console.log(`ban-src-comments: clean (${files.length} files)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
