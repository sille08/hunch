// Runs the browser checks at the same time. Usage: npm run test:e2e [-- https://address/of/site/]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const play = fileURLToPath(new URL('play.js', import.meta.url));
const site = process.argv.slice(2, 3);

const results = await Promise.all(
  ['editor', 'game', 'teams', 'theme', 'ready', 'auto', 'drive', 'write', 'scramble'].map((part) => new Promise((resolve) => {
    const child = spawn(process.execPath, [play, part, ...site]);
    let log = '';
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));
    child.on('close', (code) => {
      console.log(`\n${part}: ${code === 0 ? 'passed' : 'FAILED'}\n${log.trim()}`);
      resolve(code === 0);
    });
  })),
);
process.exitCode = results.every(Boolean) ? 0 : 1;
