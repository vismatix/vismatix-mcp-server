import { spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outputDirectory = resolve(repositoryRoot, 'agent-packs/downloads');
const bundles = [
  { name: 'universal-agent-pack.zip', source: 'universal-agent-pack' },
  { name: 'chatgpt-plugin.zip', source: 'chatgpt-plugin' },
];

await mkdir(outputDirectory, { recursive: true });

for (const bundle of bundles) {
  const outputPath = resolve(outputDirectory, bundle.name);
  await rm(outputPath, { force: true });

  const result = spawnSync('zip', ['-X', '-qr', outputPath, bundle.source], {
    cwd: repositoryRoot,
    stdio: 'inherit',
  });

  if (result.error) {
    throw new Error(`Could not create ${bundle.name}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`zip exited with status ${result.status} while building ${bundle.name}`);
  }
}

console.log(`Built ${bundles.length} agent-pack archives in ${outputDirectory}`);
