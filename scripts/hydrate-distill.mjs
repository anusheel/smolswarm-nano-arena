#!/usr/bin/env node
/**
 * 1-second hydration utility: merges empirical H100 distillation outputs
 * from ../nano-distill/{metrics.json,examples.json} into
 * src/data/nano-distill-results.json while preserving schema invariants.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeDistillResults,
  validateDistillBenchmark,
} from '../src/lib/distillBenchmarkCore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const targetPath = path.join(projectRoot, 'src/data/nano-distill-results.json');
const distillDir = process.env.NANO_DISTILL_DIR || path.resolve(projectRoot, '../nano-distill');

const metricsPath = path.join(distillDir, 'metrics.json');
const examplesPath = path.join(distillDir, 'examples.json');

if (!fs.existsSync(metricsPath)) {
  console.log(`[hydrate:distill] No ${metricsPath} found yet; keeping existing nano-distill-results.json.`);
  process.exit(0);
}

const rawMetrics = JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
const rawExamples = fs.existsSync(examplesPath)
  ? JSON.parse(fs.readFileSync(examplesPath, 'utf8'))
  : {};

const combined = {
  ...rawMetrics,
  ...(Array.isArray(rawExamples.examples) ? { examples: rawExamples.examples } : {}),
  source: 'empirical-h100-lora-distill',
};

const normalized = normalizeDistillResults(combined);
const check = validateDistillBenchmark(normalized);
if (!check.valid) {
  console.error('[hydrate:distill] Validation failed:', check.errors);
  process.exit(1);
}

const { trainScript: _omitInlineScript, sampleTrajectory: _omitSample, ...jsonOut } = normalized;
fs.writeFileSync(targetPath, `${JSON.stringify(jsonOut, null, 2)}\n`, 'utf8');
console.log(
  `[hydrate:distill] Hydrated ${targetPath} (${normalized.lossCurve.length} loss steps, ${normalized.benchmarks.length} benchmark rows, ${normalized.transcriptDiffs.length} transcript diffs).`
);
