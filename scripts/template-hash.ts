/** Prints the SHA-256 of a template PDF for src/engine/templates.ts. Usage: npm run template:hash -- file.pdf */
import { readFileSync } from "node:fs";
import { sha256Hex } from "../src/engine/templates";
for (const f of process.argv.slice(2)) console.log(`${await sha256Hex(readFileSync(f))}  ${f}`);
