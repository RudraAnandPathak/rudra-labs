// Re-fetches the raw inputs used by build-constitution.mjs. They are NOT redistributed in the release zip.
// Requires git and network access to github.com.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'setu-raw-'));
const clone = (url, dir) => execFileSync('git', ['clone', '--depth', '1', url, dir], { stdio: 'inherit' });
clone('https://github.com/prince-mishra/the-constitution-of-india', path.join(tmp, 'text'));
clone('https://github.com/Yash-Handa/The_Constitution_Of_India', path.join(tmp, 'coi'));
const out = path.join(root, 'data/raw/constitution-text');
fs.mkdirSync(out, { recursive: true });
let n = 0;
for (const f of fs.readdirSync(path.join(tmp, 'text'))) if (/^(PART|SCHEDULE|PREAMBLE)/i.test(f) && f.endsWith('.txt')) { fs.copyFileSync(path.join(tmp, 'text', f), path.join(out, f)); n++; }
fs.copyFileSync(path.join(tmp, 'coi', 'COI.json'), path.join(root, 'data/raw/COI.json'));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`fetched ${n} text files and COI.json into data/raw`);
