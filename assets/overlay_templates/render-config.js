import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const configFileName = process.argv[2];

if (!configFileName) {
  throw new Error('Missing config file argument.');
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const buildScriptPath = path.join(scriptDir, 'build.js');
const configPath = path.resolve(configFileName);
const isWindows = process.platform === 'win32';

if (!fs.existsSync(configPath)) {
  throw new Error(`Config file "${configFileName}" was not found.`);
}

const buildResult = spawnSync('node', [buildScriptPath, configFileName], {
  encoding: 'utf-8',
  cwd: process.cwd(),
  shell: isWindows,
});

if (buildResult.error) {
  process.stderr.write(buildResult.error.message);
  process.exit(1);
}

if (buildResult.status !== 0) {
  process.stdout.write(buildResult.stdout || '');
  process.stderr.write(buildResult.stderr || '');
  process.exit(buildResult.status ?? 1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
const format = config.format || 'webm';
const fps = config.fps || 30;
const outputPath = config.output || `output.${format}`;
const configuredBin = process.env.HYPERFRAMES_BIN;
const localBin = path.join(scriptDir, 'node_modules', '.bin', isWindows ? 'hyperframes.cmd' : 'hyperframes');
const resolvedBin = configuredBin || (fs.existsSync(localBin) ? localBin : null);
const renderCommand = resolvedBin || (isWindows ? 'npx.cmd' : 'npx');
const renderArgs = resolvedBin
  ? ['render', '--format', format]
  : ['--yes', 'hyperframes@0.6.108', 'render', '--format', format];

if (config.noBrowserGpu !== false) {
  renderArgs.push('--no-browser-gpu');
}

const hfWorkers = String(process.env.HYPERFRAMES_WORKERS || '2');
renderArgs.push('--fps', String(fps), '--workers', hfWorkers);
renderArgs.push('-o', outputPath);

const renderResult = spawnSync(renderCommand, renderArgs, {
  encoding: 'utf-8',
  cwd: process.cwd(),
  shell: isWindows,
});

if (renderResult.error) {
  process.stderr.write(renderResult.error.message);
  process.exit(1);
}

if (renderResult.status !== 0) {
  process.stdout.write(renderResult.stdout || '');
  process.stderr.write(renderResult.stderr || '');
  process.exit(renderResult.status ?? 1);
}

process.stdout.write(buildResult.stdout || '');
process.stdout.write(renderResult.stdout || '');
process.stderr.write(buildResult.stderr || '');
process.stderr.write(renderResult.stderr || '');
