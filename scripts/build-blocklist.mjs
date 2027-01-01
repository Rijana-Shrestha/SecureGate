// Run once from the project root (needs internet, Node 18+):
//   node scripts/build-blocklist.mjs
// Source: SecLists by Daniel Miessler (cite it in the report).
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const SOURCE = "https://raw.githubusercontent.com/danielmiessler/SecLists/refs/heads/master/Passwords/Common-Credentials/xato-net-10-million-passwords-1000000.txt";
const FILE = "data/common-passwords.txt";

const response = await fetch(process.argv[2] ?? SOURCE);
if (!response.ok) throw new Error(`Download failed: ${response.status}`);

const lines = (text) => text.split(/\r?\n/).map((l) => l.trim().toLowerCase());
const usable = (l) => [...l].length >= 15 && [...l].length <= 128;

const existing = existsSync(FILE) ? lines(readFileSync(FILE, "utf8")) : [];
const downloaded = lines(await response.text());
const merged = [...new Set([...existing, ...downloaded].filter(usable))].sort();

writeFileSync(FILE, merged.join("\n") + "\n");
console.log(`${FILE}: ${merged.length} entries`);
