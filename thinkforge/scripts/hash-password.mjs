#!/usr/bin/env node
// Generates the ADMIN_PASSWORD_HASH secret for the THINKFORGE API.
// Usage:  node scripts/hash-password.mjs            (prompts, input hidden)
//         echo -n 'password' | node scripts/hash-password.mjs --stdin
// The format matches api/src/lib/crypto.ts: pbkdf2_sha256$<iterations>$<salt>$<hash>
import { webcrypto as crypto } from 'node:crypto';
import readline from 'node:readline';

const ITERATIONS = 100_000; // Cloudflare Workers' PBKDF2 maximum

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');

async function hash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256);
  return `pbkdf2_sha256$${ITERATIONS}$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks)
    .toString('utf8')
    .replace(/\r?\n$/, '');
}

function prompt(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

const password = process.argv.includes('--stdin') || !process.stdin.isTTY ? await readStdin() : await prompt('Publisher password: ');
if (password.length < 12) {
  console.error('Use a password of at least 12 characters.');
  process.exit(1);
}
console.log(await hash(password));
