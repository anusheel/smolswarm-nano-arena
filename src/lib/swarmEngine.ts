import {
  CHALLENGE_PRESETS as RAW_PRESETS,
  NANO_STUDENTS as RAW_STUDENTS,
  calculateTokenCompression as rawCalcCompression,
  compileSwarmDeterministic as rawCompileDeterministic,
  validateSwarmTrace as rawValidateTrace,
} from './swarmCore.mjs';
import type {
  BaseAgentTile,
  ChallengePreset,
  NanoBoardPost,
  NanoStudentOption,
  SwarmCompressionMetrics,
  SwarmRaceResponse,
} from './types';

export const CHALLENGE_PRESETS = RAW_PRESETS as ChallengePreset[];
export const NANO_STUDENTS = RAW_STUDENTS as NanoStudentOption[];

export function compileSwarmDeterministic(
  prompt: string,
  options: { studentId?: string } = {}
): SwarmRaceResponse {
  return rawCompileDeterministic(prompt, options) as SwarmRaceResponse;
}

export function calculateTokenCompression(
  nanoPosts: NanoBoardPost[],
  baseTiles: BaseAgentTile[],
  timings?: { nanoWallSec?: number; baseWallSec?: number }
): SwarmCompressionMetrics {
  return rawCalcCompression(nanoPosts, baseTiles, timings) as SwarmCompressionMetrics;
}

export function validateSwarmTrace(trace: unknown): {
  valid: boolean;
  errors: string[];
} {
  return rawValidateTrace(trace);
}
