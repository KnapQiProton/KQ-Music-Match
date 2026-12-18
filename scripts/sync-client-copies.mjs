import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pairs = [
  ["src/methods.js", "public/js/methods.js"],
  ["src/genres.js", "public/js/genres.js"],
];
const checkOnly = process.argv.includes("--check");

let drift = false;
for (const [from, to] of pairs) {
  const source = fs.readFileSync(path.join(root, from));
  const targetPath = path.join(root, to);
  const current = fs.existsSync(targetPath) ? fs.readFileSync(targetPath) : null;
  if (current && current.equals(source)) {
    console.log(`ok        ${to}`);
    continue;
  }
  drift = true;
  if (checkOnly) {
    console.log(`DRIFT     ${to} berbeda dari ${from}`);
  } else {
    fs.writeFileSync(targetPath, source);
    console.log(`disalin   ${from} -> ${to}`);
  }
}

if (drift && checkOnly) {
  console.log("Jalankan npm run sync:client untuk menyelaraskan.");
  process.exit(1);
}
