export interface NanoBoardPost {
  postNumber: number;
  agentName: string;
  role: 'Decomposer' | 'Solver' | 'Verifier' | 'Synthesizer';
  actionTag: string;
  repliesTo: number[];
  content: string;
  tokens: number;
}

export type BaseAgentStatus = 'agreed' | 'looping' | 'diverged';

export interface BaseAgentTile {
  id: string;
  index: number;
  status: BaseAgentStatus;
  tokens: number;
  redundantPct: number;
  scratchpad: string;
}

export interface SwarmCompressionMetrics {
  nanoTokens: number;
  baseTokens: number;
  tokensSaved: number;
  tokenSavingRatio: number;
  nanoWallSec: number;
  baseWallSec: number;
  speedupRatio: number;
  agreedCount: number;
  totalBaseAgents: number;
  redundancyPct: number;
}

export interface SwarmRaceResponse {
  prompt: string;
  presetId: string;
  title: string;
  finalAnswer: string;
  studentId: string;
  studentLabel: string;
  nanoVerified: boolean;
  nanoPosts: NanoBoardPost[];
  baseTiles: BaseAgentTile[];
  redundantSetupSnippet: string;
  divergentErrors: string[];
  metrics: SwarmCompressionMetrics;
  engine: 'live-llm' | 'deterministic-fallback';
  latencyMs: number;
}

export interface ChallengePreset {
  id: string;
  label: string;
  voiceSampleMs: number;
  prompt: string;
}

export interface NanoStudentOption {
  id: string;
  label: string;
  shortLabel: string;
  params: string;
  agents: number;
  tokenMultiplier: number;
  latencyMultiplier: number;
  verified: boolean;
}
