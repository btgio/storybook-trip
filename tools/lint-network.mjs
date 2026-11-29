// Fails if game code could reach the network. Only src/platform/pwa.js may,
// and only to check its own address for an update. The content security
// policy enforces the same rule in the browser; this catches it earlier.

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const ALLOWED_FILES = new Set([path.join('src', 'platform', 'pwa.js')]);
const RULES = [
  [/\bfetch\s*\(/, 'fetch()'],
  [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
  [/\bWebSocket\b/, 'WebSocket'],
  [/\bEventSource\b/, 'EventSource'],
  [/\bsendBeacon\b/, 'sendBeacon'],
  [/\bimportScripts\s*\(/, 'importScripts()'],
  [/\bimport\s*\(\s*['"`]https?:/, 'remote import()'],
];
// Namespace identifiers are names, not addresses anything connects to.
const URL_OK = /^https?:\/\/www\.w3\.org\//;
const URL_ANY = /https?:\/\/[^\s'"`)<>]+/g;

async function walk(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, files);
    else if (/\.(js|mjs|css|svg|html)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const problems = [];
for (const file of await walk('src')) {
  if (ALLOWED_FILES.has(file)) continue;
  const lines = (await readFile(file, 'utf8')).split('\n');
  lines.forEach((line, i) => {
    for (const [pattern, label] of RULES) {
      if (pattern.test(line)) problems.push(`${file}:${i + 1}  ${label}`);
    }
    for (const url of line.match(URL_ANY) || []) {
      if (!URL_OK.test(url)) problems.push(`${file}:${i + 1}  outside address ${url}`);
    }
  });
}

if (problems.length) {
  console.error('Network lint failed. The game makes no network calls:');
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log('network lint: ok');
