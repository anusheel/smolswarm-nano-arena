import rawDistillResults from '@/data/nano-distill-results.json';
import {
  DEFAULT_TRAIN_SCRIPT,
  SAMPLE_SFT_TRAJECTORY,
  buildDistillRecipeBundle,
  normalizeDistillResults,
  validateDistillBenchmark,
} from './distillBenchmarkCore.mjs';

export interface LossPoint {
  step: number;
  loss: number;
  evalAccuracyPct: number;
  avgBoardTokens: number;
}

export interface DistillBenchmarkRow {
  id: string;
  label: string;
  shortLabel: string;
  agents: number;
  accuracyPct: number;
  avgOutputTokens: number;
  redundancyPct: number;
  boardCollaborationPct: number;
  wallClockSec: number;
  isDistilled: boolean;
}

export interface TranscriptDiffExample {
  id: string;
  problemTitle: string;
  problemPrompt: string;
  beforeRole: string;
  beforeTokens: number;
  beforeExcerpt: string;
  afterRole: string;
  afterTokens: number;
  afterExcerpt: string;
}

export interface DistillBenchmarkData {
  schemaVersion: string;
  source: string;
  modelName: string;
  baseModel: string;
  dataset: string;
  hardware: string;
  method: string;
  trainingSummary: {
    trajectoriesFiltered: number;
    uniqueProblems: number;
    loraRank: number;
    loraAlpha: number;
    trainableParamsPct: number;
    initialLoss: number;
    finalLoss: number;
    evalProblems: number;
    tokenCompressionRatio: number;
    speedupRatio: number;
  };
  lossCurve: LossPoint[];
  benchmarks: DistillBenchmarkRow[];
  transcriptDiffs: TranscriptDiffExample[];
  trainScript: string;
  sampleTrajectory: typeof SAMPLE_SFT_TRAJECTORY;
}

export const DISTILL_BENCHMARK: DistillBenchmarkData = normalizeDistillResults(
  rawDistillResults
) as DistillBenchmarkData;

export {
  DEFAULT_TRAIN_SCRIPT,
  SAMPLE_SFT_TRAJECTORY,
  buildDistillRecipeBundle,
  normalizeDistillResults,
  validateDistillBenchmark,
};
