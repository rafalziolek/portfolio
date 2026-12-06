#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const staticRoot = path.join(root, ".next", "static");

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

if (!fs.existsSync(staticRoot)) {
  console.error(
    "assert-no-dialkit-in-home-client: .next/static missing; run next build first"
  );
  process.exit(1);
}

const hits = [];
for (const file of walk(staticRoot)) {
  const source = fs.readFileSync(file, "utf8");
  if (!/dialkit/i.test(source)) continue;
  hits.push(path.relative(root, file));
}

if (hits.length) {
  console.error(
    "assert-no-dialkit-in-home-client: dialkit found in client JS (must stay out of the / production bundle):\n" +
      hits.map((h) => `  ${h}`).join("\n")
  );
  process.exit(1);
}

console.log("assert-no-dialkit-in-home-client: clean");
