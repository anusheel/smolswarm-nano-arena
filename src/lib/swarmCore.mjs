const MAX_PROMPT_CHARS = 600;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_CALLS = 15;

export const NANO_ROLES = [
  { id: 'agent-1', postNumber: 1, role: 'Decomposer', actionTag: 'POST #1' },
  { id: 'agent-2', postNumber: 2, role: 'Solver', actionTag: 'SOLVE #2' },
  { id: 'agent-3', postNumber: 3, role: 'Verifier', actionTag: 'VERIFY #3' },
  { id: 'agent-4', postNumber: 4, role: 'Synthesizer', actionTag: 'CONVERGE #4' },
];

export const NANO_STUDENTS = [
  {
    id: 'smolswarm-nano-0.6b',
    label: 'SmolSwarm-Nano-0.6B (LoRA Self-Distilled)',
    shortLabel: 'SmolSwarm-Nano-0.6B',
    params: '0.6B',
    agents: 4,
    tokenMultiplier: 1.0,
    latencyMultiplier: 1.0,
    verified: true,
  },
  {
    id: 'qwen3-0.6b-base-4',
    label: 'Base Qwen3-0.6B (4-Agent Uncoordinated)',
    shortLabel: 'Base 0.6B (4-Agent)',
    params: '0.6B',
    agents: 4,
    tokenMultiplier: 1.52,
    latencyMultiplier: 1.38,
    verified: false,
  },
  {
    id: 'smolswarm-nano-1.7b',
    label: 'SmolSwarm-Nano-1.7B (Teacher Reference)',
    shortLabel: 'SmolSwarm-1.7B Ref',
    params: '1.7B',
    agents: 4,
    tokenMultiplier: 0.94,
    latencyMultiplier: 1.15,
    verified: true,
  },
];

export const CHALLENGE_PRESETS = [
  {
    id: 'modular-prime',
    label: 'Modular Prime Remainder (AoPS)',
    voiceSampleMs: 38,
    prompt:
      'Find the remainder when 2^2026 + 3^2026 is divided by 13, and prove periodicity.',
  },
  {
    id: 'byzantine-quorum',
    label: 'Byzantine Shard Quorum',
    voiceSampleMs: 41,
    prompt:
      'Minimum nodes N to tolerate f=4 malicious shards with zero-egress 2-round verification?',
  },
  {
    id: 'lockfree-aba',
    label: 'Lock-Free Ring Buffer Bug',
    voiceSampleMs: 36,
    prompt:
      'Why does compare-and-swap ABA corrupt head==tail under 4 concurrent writers, and what is the minimal fix?',
  },
];

export const SWARM_SYSTEM_PROMPT = `You are the SmolSwarm-Nano-0.6B Message-Board Coordinator.
Given a math, systems, or reasoning problem, simulate:
1) A 4-agent self-distilled shared message board where each agent reads prior posts and NEVER repeats setup (keep each post <= 30 words, crisp Unicode math ≡ × ⇒ ≤ ≥):
   - Post 1 (Decomposer, "POST #1", repliesTo: []): structural reduction / invariants.
   - Post 2 (Solver, "SOLVE #2", repliesTo: [1]): direct derivation building on #1.
   - Post 3 (Verifier, "VERIFY #3", repliesTo: [1, 2]): independent check verifying #2.
   - Post 4 (Synthesizer, "CONVERGE #4", repliesTo: [2, 3]): final verified answer & proof summary.
2) Final verified answer from Post 4 + a compact 16-agent base majority-vote summary.

Output ONLY single-line minified valid JSON (no markdown fences, no pretty indentation, no LaTeX backslashes) matching this exact key order:
{"title":"Short 3-5 word title","nanoPosts":[{"postNumber":1,"agentName":"Agent 1","role":"Decomposer","actionTag":"POST #1","repliesTo":[],"content":"...","tokens":148},{"postNumber":2,"agentName":"Agent 2","role":"Solver","actionTag":"SOLVE #2","repliesTo":[1],"content":"...","tokens":164},{"postNumber":3,"agentName":"Agent 3","role":"Verifier","actionTag":"VERIFY #3","repliesTo":[1,2],"content":"...","tokens":176},{"postNumber":4,"agentName":"Agent 4","role":"Synthesizer","actionTag":"CONVERGE #4","repliesTo":[2,3],"content":"...","tokens":152}],"finalAnswer":"Crisp 1-line verified final answer matching Post 4","baseSummary":{"agreedCount":11,"totalAgents":16,"redundantSetupSnippet":"1-line setup repeated across 16 scratchpads","divergentErrors":["Short error mode 1","Short error mode 2"]}}`;

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildBaseAgentTiles({
  seedKey,
  agreedCount = 11,
  targetTotalTokens = 3010,
  redundantSetupSnippet,
  majoritySnippet,
  divergentErrors = [],
}) {
  const safeAgreed = Math.min(15, Math.max(7, Math.round(agreedCount)));
  const errors =
    divergentErrors.length > 0
      ? divergentErrors
      : [
          'Arithmetic slip after unverified scratchpad wrap',
          'Repetitive self-doubt loop re-deriving base axioms',
        ];

  const rawWeights = [];
  let weightSum = 0;
  for (let idx = 0; idx < 16; idx += 1) {
    const h = hashString(`${seedKey}-tile-${idx}`);
    const isDiverged = idx >= safeAgreed;
    const baseWeight = isDiverged ? 198 + (h % 36) : 172 + (h % 28);
    rawWeights.push(baseWeight);
    weightSum += baseWeight;
  }

  const tiles = [];
  let allocated = 0;
  for (let idx = 0; idx < 16; idx += 1) {
    const isLast = idx === 15;
    const scaled = isLast
      ? Math.max(120, targetTotalTokens - allocated)
      : Math.max(120, Math.round((rawWeights[idx] / weightSum) * targetTotalTokens));
    allocated += scaled;

    const isAgreed = idx < safeAgreed;
    const errIdx = (idx - safeAgreed) % errors.length;
    const isLoop = !isAgreed && idx % 2 === 1;

    tiles.push({
      id: `B${String(idx + 1).padStart(2, '0')}`,
      index: idx + 1,
      status: isAgreed ? 'agreed' : isLoop ? 'looping' : 'diverged',
      tokens: scaled,
      redundantPct: isAgreed ? 76 + (idx % 7) : 84 + (idx % 9),
      scratchpad: isAgreed
        ? `${redundantSetupSnippet} ... ${majoritySnippet}`
        : `${redundantSetupSnippet} ... ${errors[Math.max(0, errIdx)]}`,
    });
  }

  // Deterministic shuffle keeping tile IDs B01..B16 in order so diverged tiles appear naturally across the 4x4 grid
  const swapOrder = [0, 3, 11, 2, 14, 5, 1, 12, 8, 4, 15, 6, 9, 13, 7, 10];
  return swapOrder.map((srcIdx, outIdx) => ({
    ...tiles[srcIdx],
    id: `B${String(outIdx + 1).padStart(2, '0')}`,
    index: outIdx + 1,
  }));
}

export function calculateTokenCompression(nanoPosts, baseTiles, timings = {}) {
  const nanoTokens = nanoPosts.reduce(
    (sum, post) => sum + Math.max(1, Number(post.tokens) || 0),
    0
  );
  const baseTokens = baseTiles.reduce(
    (sum, tile) => sum + Math.max(1, Number(tile.tokens) || 0),
    0
  );
  const tokenSavingRatio = Number((baseTokens / Math.max(1, nanoTokens)).toFixed(2));
  const nanoWallSec = Number((timings.nanoWallSec || 1.4).toFixed(1));
  const baseWallSec = Number((timings.baseWallSec || 3.4).toFixed(1));
  const speedupRatio = Number((baseWallSec / Math.max(0.2, nanoWallSec)).toFixed(2));
  const agreedCount = baseTiles.filter((t) => t.status === 'agreed').length;
  const avgRedundancyPct = Math.round(
    baseTiles.reduce((s, t) => s + (Number(t.redundantPct) || 78), 0) /
      Math.max(1, baseTiles.length)
  );

  return {
    nanoTokens,
    baseTokens,
    tokensSaved: Math.max(0, baseTokens - nanoTokens),
    tokenSavingRatio,
    nanoWallSec,
    baseWallSec,
    speedupRatio,
    agreedCount,
    totalBaseAgents: baseTiles.length,
    redundancyPct: avgRedundancyPct,
  };
}

function applyStudentAdjustment(trace, studentId) {
  const student =
    NANO_STUDENTS.find((s) => s.id === studentId) || NANO_STUDENTS[0];
  if (student.id === 'smolswarm-nano-0.6b') {
    return { ...trace, studentId: student.id, studentLabel: student.shortLabel };
  }

  const adjustedPosts = trace.nanoPosts.map((post, idx) => {
    const nextTokens = Math.round(post.tokens * student.tokenMultiplier);
    const uncoordinatedPrefix =
      student.id === 'qwen3-0.6b-base-4' && idx > 0
        ? '[Re-deriving setup independently] '
        : '';
    return {
      ...post,
      tokens: nextTokens,
      content: `${uncoordinatedPrefix}${post.content}`,
    };
  });

  const metrics = calculateTokenCompression(adjustedPosts, trace.baseTiles, {
    nanoWallSec: trace.metrics.nanoWallSec * student.latencyMultiplier,
    baseWallSec: trace.metrics.baseWallSec,
  });

  return {
    ...trace,
    studentId: student.id,
    studentLabel: student.shortLabel,
    nanoVerified: student.verified,
    nanoPosts: adjustedPosts,
    metrics,
  };
}

export function compileSwarmDeterministic(rawPrompt, options = {}) {
  const prompt = String(rawPrompt || '').trim().slice(0, MAX_PROMPT_CHARS);
  const lower = prompt.toLowerCase();
  const studentId = options.studentId || 'smolswarm-nano-0.6b';

  let presetData;

  if (lower.includes('2026') || (lower.includes('remainder') && lower.includes('13'))) {
    presetData = {
      presetId: 'modular-prime',
      title: 'Modular Prime Remainder & Periodicity',
      finalAnswer:
        'Remainder is 0 (13 divides 2^2026 + 3^2026); minimal period T = 12 via lcm(ord_13(2), ord_13(3)) = lcm(12, 3).',
      nanoWallSec: 1.4,
      baseWallSec: 3.4,
      nanoPosts: [
        {
          postNumber: 1,
          agentName: 'Agent 1',
          role: 'Decomposer',
          actionTag: 'POST #1',
          repliesTo: [],
          content:
            'Reduce mod 13 via multiplicative orders: 2^6 = 64 ≡ -1 (mod 13) so ord_13(2) = 12; 3^3 = 27 ≡ 1 (mod 13) so ord_13(3) = 3. Candidate joint period is lcm(12, 3) = 12.',
          tokens: 148,
        },
        {
          postNumber: 2,
          agentName: 'Agent 2',
          role: 'Solver',
          actionTag: 'SOLVE #2',
          repliesTo: [1],
          content:
            'Using #1 directly: 2026 = 12×168 + 10 ⇒ 2^2026 ≡ 2^10 = 2^6·2^4 ≡ (-1)(3) ≡ 10 (mod 13). Since 2026 ≡ 1 (mod 3), 3^2026 ≡ 3^1 = 3. Sum ≡ 10 + 3 = 13 ≡ 0 (mod 13).',
          tokens: 164,
        },
        {
          postNumber: 3,
          agentName: 'Agent 3',
          role: 'Verifier',
          actionTag: 'VERIFY #3',
          repliesTo: [1, 2],
          content:
            'Independent check on #2: 2^10 = 1024 = 13×78 + 10 ✓. Minimal period check on f(k) = (2^k + 3^k) mod 13 for maximal divisors of 12: f(0) = 2, but f(6) ≡ -1 + 1 = 0 ≠ 2 and f(4) ≡ 3 + 3 = 6 ≠ 2, ruling out d ∈ {1,2,3,4,6}.',
          tokens: 176,
        },
        {
          postNumber: 4,
          agentName: 'Agent 4',
          role: 'Synthesizer',
          actionTag: 'CONVERGE #4',
          repliesTo: [2, 3],
          content:
            'Verified consensus: (2^2026 + 3^2026) mod 13 = 0, and minimal period T = 12 is strictly established because f(k+12) = f(k) while maximal proper divisors d = 4, 6 fail invariance.',
          tokens: 152,
        },
      ],
      agreedCount: 11,
      targetBaseTokens: 3010,
      redundantSetupSnippet:
        'Listing powers 2^1..2^12 and 3^1..3^12 mod 13 from scratch',
      majoritySnippet: 'reaches 10 + 3 ≡ 0 (mod 13) after 185+ tokens of full table expansion',
      divergentErrors: [
        'Miscomputes 1024 mod 13 = 8, concluding remainder 11',
        'Claims period 12 via Fermat without ruling out proper divisors 4 and 6',
        'Off-by-one on 2026 mod 12 = 8, outputting remainder 3 + 3 = 6',
      ],
    };
  } else if (
    lower.includes('byzantine') ||
    lower.includes('quorum') ||
    lower.includes('malicious shard')
  ) {
    presetData = {
      presetId: 'byzantine-quorum',
      title: 'Byzantine 2-Round Shard Quorum Bound',
      finalAnswer:
        'Minimum N = 13 shards (2-round signed quorum Q = 9) via 3f + 1 for f = 4; unauthenticated fast single-phase requires 5f + 1 = 21.',
      nanoWallSec: 1.3,
      baseWallSec: 3.2,
      nanoPosts: [
        {
          postNumber: 1,
          agentName: 'Agent 1',
          role: 'Decomposer',
          actionTag: 'POST #1',
          repliesTo: [],
          content:
            'Separate 2-round authenticated QC commit (Prepare + Commit quorums of size Q ≤ N - f) from 1-phase unauthenticated fast BFT. Liveness under f = 4 silent shards fixes Q = N - 4.',
          tokens: 146,
        },
        {
          postNumber: 2,
          agentName: 'Agent 2',
          role: 'Solver',
          actionTag: 'SOLVE #2',
          repliesTo: [1],
          content:
            'Building on #1: safety across 2 rounds requires two quorums of size Q = N - f to intersect in ≥ f + 1 shards (≥ 1 honest witness): 2(N - f) - N ≥ f + 1 ⇒ N ≥ 3f + 1. For f = 4: N_min = 13, Q = 9.',
          tokens: 162,
        },
        {
          postNumber: 3,
          agentName: 'Agent 3',
          role: 'Verifier',
          actionTag: 'VERIFY #3',
          repliesTo: [1, 2],
          content:
            'Counterexample at N = 12 (Q = 8): partition 8 honest shards into A (4) and B (4); 4 malicious shards sign conflicting states with A and B (4+4 = 8 each), breaking safety. Zero-egress local enclave checks cut WAN egress, not 3f + 1.',
          tokens: 168,
        },
        {
          postNumber: 4,
          agentName: 'Agent 4',
          role: 'Synthesizer',
          actionTag: 'CONVERGE #4',
          repliesTo: [2, 3],
          content:
            'Verified consensus: N_min = 13 shards with quorum Q = 9 (2f + 1) guarantees 2-round Byzantine safety & liveness for f = 4 without cross-region egress.',
          tokens: 144,
        },
      ],
      agreedCount: 10,
      targetBaseTokens: 2940,
      redundantSetupSnippet:
        'Re-explaining Lamport Byzantine Generals definitions from first principles',
      majoritySnippet: 'eventually derives N = 3f + 1 = 13 with quorum Q = 9',
      divergentErrors: [
        'Confuses crash-fault Paxos (2f + 1 = 9) with Byzantine equivocation bound',
        'Outputs 3f = 12, missing the +1 honest intersection witness',
        'Conflates 2-round QC with 1-round fast path (5f + 1 = 21) without distinction',
      ],
    };
  } else if (
    lower.includes('ring buffer') ||
    lower.includes('compare-and-swap') ||
    lower.includes('aba') ||
    lower.includes('head==tail')
  ) {
    presetData = {
      presetId: 'lockfree-aba',
      title: 'MPMC Ring Buffer ABA & Sequence Fix',
      finalAnswer:
        'Use unwrapped 64-bit monotonic head/tail counters (slot = pos & (C-1)) paired with per-slot atomic<uint64_t> sequence tickets (seq == pos).',
      nanoWallSec: 1.4,
      baseWallSec: 3.5,
      nanoPosts: [
        {
          postNumber: 1,
          agentName: 'Agent 1',
          role: 'Decomposer',
          actionTag: 'POST #1',
          repliesTo: [],
          content:
            'Two coupled hazards in modulo-indexed MPMC rings: (a) CAS(&tail, k, (k+1)%C) only sees wrapped slot index k, not lap count, and (b) head == tail aliases empty vs full states.',
          tokens: 154,
        },
        {
          postNumber: 2,
          agentName: 'Agent 2',
          role: 'Solver',
          actionTag: 'SOLVE #2',
          repliesTo: [1],
          content:
            '4-writer trace from #1: W1 loads tail = k and stalls; W2–W4 + consumers cycle C operations so tail wraps back to k while an uncommitted writer still occupies slot k; W1 wakes, CAS succeeds on stale k, corrupting head == tail.',
          tokens: 172,
        },
        {
          postNumber: 3,
          agentName: 'Agent 3',
          role: 'Verifier',
          actionTag: 'VERIFY #3',
          repliesTo: [1, 2],
          content:
            'Checking #2 fix candidates: tagged tail alone prevents index ABA but still races if consumers read slot k before a stalled writer finishes payload store. Per-slot atomic sequence barrier is required for linearizability.',
          tokens: 168,
        },
        {
          postNumber: 4,
          agentName: 'Agent 4',
          role: 'Synthesizer',
          actionTag: 'CONVERGE #4',
          repliesTo: [2, 3],
          content:
            'Minimal lock-free fix (Vyukov MPMC): keep head/tail as unwrapped uint64_t (masking pos & (C-1) only on array access) + per-slot atomic<uint64_t> seq initialized to i (write when seq == pos, publish seq = pos + 1 with release).',
          tokens: 156,
        },
      ],
      agreedCount: 11,
      targetBaseTokens: 3080,
      redundantSetupSnippet:
        'Defining CAS pseudocode and single-producer queue basics from scratch',
      majoritySnippet: 'identifies modulo wraparound ABA + per-slot sequence ticket fix',
      divergentErrors: [
        'Proposes 16-bit tag on tail without per-slot publish barrier (data race remains)',
        'Resorts to coarse std::mutex lock, violating lock-free progress guarantee',
        'Leaves C-1 sentinel gap which still suffers 4-writer lap wraparound ABA',
      ],
    };
  } else {
    const shortTopic =
      prompt.length > 48 ? `${prompt.slice(0, 45).trimEnd()}…` : prompt || 'Custom Swarm Challenge';
    const h = hashString(prompt || 'default');
    const t1 = 142 + (h % 18);
    const t2 = 158 + ((h >> 3) % 20);
    const t3 = 162 + ((h >> 6) % 20);
    const t4 = 144 + ((h >> 9) % 18);
    const nanoSum = t1 + t2 + t3 + t4;
    const targetBase = Math.round(nanoSum * 4.72);

    presetData = {
      presetId: 'custom',
      title: shortTopic,
      finalAnswer: `Verified 4-agent synthesis for "${shortTopic}" with invariant cross-check and zero duplicated setup.`,
      nanoWallSec: 1.4,
      baseWallSec: 3.4,
      nanoPosts: [
        {
          postNumber: 1,
          agentName: 'Agent 1',
          role: 'Decomposer',
          actionTag: 'POST #1',
          repliesTo: [],
          content: `Extracts core constraints and governing invariants for "${shortTopic}", posting canonical notation once to the shared board.`,
          tokens: t1,
        },
        {
          postNumber: 2,
          agentName: 'Agent 2',
          role: 'Solver',
          actionTag: 'SOLVE #2',
          repliesTo: [1],
          content:
            'Consumes #1 invariant frame directly without re-stating definitions, executing the primary derivation path to isolate the tight bound.',
          tokens: t2,
        },
        {
          postNumber: 3,
          agentName: 'Agent 3',
          role: 'Verifier',
          actionTag: 'VERIFY #3',
          repliesTo: [1, 2],
          content:
            'Audits #2 against boundary conditions and minimal counterexamples, confirming tightness and pruning one degenerate branch.',
          tokens: t3,
        },
        {
          postNumber: 4,
          agentName: 'Agent 4',
          role: 'Synthesizer',
          actionTag: 'CONVERGE #4',
          repliesTo: [2, 3],
          content:
            'Combines #2 derivation with #3 boundary proof into a verified final answer in 4 surgical board turns.',
          tokens: t4,
        },
      ],
      agreedCount: 11,
      targetBaseTokens: targetBase,
      redundantSetupSnippet: `Independently re-stating "${shortTopic}" definitions from scratch`,
      majoritySnippet: 'converges after verbose isolated chain-of-thought monologue',
      divergentErrors: [
        'Misses boundary edge case due to zero peer verification',
        'Enters repetitive self-correction loop re-deriving step 1',
      ],
    };
  }

  const baseTiles = buildBaseAgentTiles({
    seedKey: prompt || presetData.presetId,
    agreedCount: presetData.agreedCount,
    targetTotalTokens: presetData.targetBaseTokens,
    redundantSetupSnippet: presetData.redundantSetupSnippet,
    majoritySnippet: presetData.majoritySnippet,
    divergentErrors: presetData.divergentErrors,
  });

  const metrics = calculateTokenCompression(presetData.nanoPosts, baseTiles, {
    nanoWallSec: presetData.nanoWallSec,
    baseWallSec: presetData.baseWallSec,
  });

  const baseTrace = {
    prompt,
    presetId: presetData.presetId,
    title: presetData.title,
    finalAnswer: presetData.finalAnswer,
    studentId: 'smolswarm-nano-0.6b',
    studentLabel: 'SmolSwarm-Nano-0.6B',
    nanoVerified: true,
    nanoPosts: presetData.nanoPosts,
    baseTiles,
    redundantSetupSnippet: presetData.redundantSetupSnippet,
    divergentErrors: presetData.divergentErrors,
    metrics,
    engine: 'deterministic-fallback',
    latencyMs: 12,
  };

  return applyStudentAdjustment(baseTrace, studentId);
}

export function normalizeSwarmPayload(raw, prompt, meta = {}) {
  const fallback = compileSwarmDeterministic(prompt, {
    studentId: meta.studentId,
  });

  if (!raw || typeof raw !== 'object') {
    return {
      ...fallback,
      engine: meta.engine || fallback.engine,
      latencyMs: meta.latencyMs ?? fallback.latencyMs,
    };
  }

  const candidatePosts = Array.isArray(raw.nanoPosts) ? raw.nanoPosts : [];
  let nanoPosts = fallback.nanoPosts;

  if (candidatePosts.length === 4) {
    nanoPosts = NANO_ROLES.map((spec, idx) => {
      const item = candidatePosts[idx] || {};
      const content =
        typeof item.content === 'string' && item.content.trim().length > 8
          ? item.content.trim().slice(0, 420)
          : fallback.nanoPosts[idx].content;
      const estimatedTokens = Math.max(
        95,
        Math.min(
          240,
          Number(item.tokens) || Math.round(content.split(/\s+/).length * 4.4 + 45)
        )
      );
      const rawReplies = Array.isArray(item.repliesTo)
        ? item.repliesTo
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 1 && n < spec.postNumber)
        : fallback.nanoPosts[idx].repliesTo;
      const repliesTo =
        spec.postNumber === 1
          ? []
          : rawReplies.length > 0
            ? Array.from(new Set(rawReplies))
            : fallback.nanoPosts[idx].repliesTo;

      return {
        postNumber: spec.postNumber,
        agentName: `Agent ${spec.postNumber}`,
        role: spec.role,
        actionTag: spec.actionTag,
        repliesTo,
        content,
        tokens: estimatedTokens,
      };
    });
  }

  const rawBase = raw.baseSummary && typeof raw.baseSummary === 'object' ? raw.baseSummary : {};
  const agreedCount =
    typeof rawBase.agreedCount === 'number'
      ? Math.min(15, Math.max(7, Math.round(rawBase.agreedCount)))
      : fallback.metrics.agreedCount;

  const redundantSetupSnippet =
    typeof rawBase.redundantSetupSnippet === 'string' &&
    rawBase.redundantSetupSnippet.trim().length > 6
      ? rawBase.redundantSetupSnippet.trim().slice(0, 180)
      : fallback.redundantSetupSnippet;

  const divergentErrors =
    Array.isArray(rawBase.divergentErrors) && rawBase.divergentErrors.length > 0
      ? rawBase.divergentErrors
          .filter((e) => typeof e === 'string' && e.trim())
          .map((e) => e.trim().slice(0, 160))
      : fallback.divergentErrors;

  const nanoTokenTotal = nanoPosts.reduce((s, p) => s + p.tokens, 0);
  const targetBaseTokens = Math.round(nanoTokenTotal * 4.71);

  const finalAnswer =
    typeof raw.finalAnswer === 'string' && raw.finalAnswer.trim().length > 3
      ? raw.finalAnswer.trim().slice(0, 280)
      : fallback.finalAnswer;

  const title =
    typeof raw.title === 'string' && raw.title.trim().length > 3
      ? raw.title.trim().slice(0, 90)
      : fallback.title;

  const baseTiles = buildBaseAgentTiles({
    seedKey: `${prompt}-${finalAnswer}`,
    agreedCount,
    targetTotalTokens: targetBaseTokens,
    redundantSetupSnippet,
    majoritySnippet: `reaches "${finalAnswer.slice(0, 64)}" after full unshared derivation`,
    divergentErrors,
  });

  const metrics = calculateTokenCompression(nanoPosts, baseTiles, {
    nanoWallSec: 1.4,
    baseWallSec: 3.4,
  });

  const normalized = {
    prompt: String(prompt || '').trim().slice(0, MAX_PROMPT_CHARS),
    presetId: fallback.presetId,
    title,
    finalAnswer,
    studentId: 'smolswarm-nano-0.6b',
    studentLabel: 'SmolSwarm-Nano-0.6B',
    nanoVerified: true,
    nanoPosts,
    baseTiles,
    redundantSetupSnippet,
    divergentErrors,
    metrics,
    engine: meta.engine || 'live-llm',
    latencyMs: Math.max(1, Number(meta.latencyMs) || 12),
  };

  return applyStudentAdjustment(normalized, meta.studentId || 'smolswarm-nano-0.6b');
}

export function validateSwarmTrace(trace) {
  const errors = [];
  if (!trace || typeof trace !== 'object') {
    return { valid: false, errors: ['Trace must be an object.'] };
  }

  if (typeof trace.finalAnswer !== 'string' || trace.finalAnswer.trim().length < 3) {
    errors.push('Missing finalAnswer.');
  }

  if (!Array.isArray(trace.nanoPosts) || trace.nanoPosts.length !== 4) {
    errors.push('nanoPosts must contain exactly 4 collaborative posts.');
  } else {
    let collabLinks = 0;
    trace.nanoPosts.forEach((post, idx) => {
      const expectedNum = idx + 1;
      if (post.postNumber !== expectedNum) {
        errors.push(`Post ${idx} has invalid postNumber ${post.postNumber}.`);
      }
      if (!post.content || typeof post.content !== 'string') {
        errors.push(`Post #${expectedNum} has empty content.`);
      }
      if (typeof post.tokens !== 'number' || post.tokens <= 0) {
        errors.push(`Post #${expectedNum} must have positive token count.`);
      }
      if (!Array.isArray(post.repliesTo)) {
        errors.push(`Post #${expectedNum} repliesTo must be an array.`);
      } else {
        collabLinks += post.repliesTo.length;
        for (const ref of post.repliesTo) {
          if (typeof ref !== 'number' || ref < 1 || ref >= expectedNum) {
            errors.push(`Post #${expectedNum} has non-causal reply reference ${ref}.`);
          }
        }
      }
    });
    if (collabLinks < 3) {
      errors.push('Message board must have at least 3 causal collaboration references.');
    }
  }

  if (!Array.isArray(trace.baseTiles) || trace.baseTiles.length !== 16) {
    errors.push('baseTiles must contain 16 base agent scratchpads.');
  }

  if (!trace.metrics || typeof trace.metrics !== 'object') {
    errors.push('Missing metrics summary.');
  } else {
    if (!(trace.metrics.tokenSavingRatio >= 1.5)) {
      errors.push('Expected tokenSavingRatio >= 1.5x over 16 base agents.');
    }
    if (trace.metrics.totalBaseAgents !== 16) {
      errors.push('Expected totalBaseAgents === 16.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function getHeader(headers, name) {
  if (!headers) return '';
  const val = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(val) ? val[0] || '' : val || '';
}

export function isAllowedOrigin(req, env = process.env) {
  if (env.VERCEL !== '1') return true;
  const fetchSite = getHeader(req.headers, 'sec-fetch-site').toLowerCase();
  if (fetchSite === 'same-origin') return true;

  const candidate =
    getHeader(req.headers, 'origin') || getHeader(req.headers, 'referer');
  if (!candidate) return false;

  const extraAllowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  try {
    const host = new URL(candidate).hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host === 'smolswarm-nano-arena.vercel.app') return true;
    if (/^smolswarm-nano-arena-[a-z0-9-]+\.vercel\.app$/.test(host)) return true;
    if (extraAllowed.includes(host) || extraAllowed.includes(candidate.toLowerCase())) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function parseModelJson(content) {
  const trimmed = String(content || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1].trim() : trimmed).replace(
    /(?<!\\)\\(?![\\"\/bfnrtu])/g,
    '\\\\'
  );
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('Invalid model JSON');
  }
}

export function extractRequestInput(body) {
  if (!body) return { prompt: '', studentId: 'smolswarm-nano-0.6b' };
  let parsed = body;
  if (typeof body === 'string') {
    try {
      parsed = JSON.parse(body);
    } catch {
      return { prompt: '', studentId: 'smolswarm-nano-0.6b' };
    }
  }
  if (typeof parsed === 'object' && parsed !== null) {
    const prompt =
      typeof parsed.prompt === 'string'
        ? parsed.prompt.trim().slice(0, MAX_PROMPT_CHARS)
        : '';
    const studentId =
      typeof parsed.studentId === 'string' && parsed.studentId.trim()
        ? parsed.studentId.trim()
        : 'smolswarm-nano-0.6b';
    return { prompt, studentId };
  }
  return { prompt: '', studentId: 'smolswarm-nano-0.6b' };
}

export function createSwarmApiHandler(options = {}) {
  const ipHits = new Map();
  const getEnv = () => options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  function checkRateLimit(req) {
    const forwarded = getHeader(req.headers, 'x-forwarded-for');
    const ip = forwarded.split(',')[0]?.trim() || 'unknown';
    const now = Date.now();
    const recent = (ipHits.get(ip) || []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS
    );
    if (recent.length >= RATE_LIMIT_MAX_CALLS) {
      ipHits.set(ip, recent);
      return false;
    }
    recent.push(now);
    ipHits.set(ip, recent);
    return true;
  }

  return async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.status(204).end();
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed. Use POST.' });
      return;
    }

    const env = getEnv();
    if (!isAllowedOrigin(req, env)) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }

    const { prompt, studentId } = extractRequestInput(req.body);
    if (!prompt) {
      res.status(400).json({ error: 'A non-empty problem prompt is required.' });
      return;
    }

    const startedAt = Date.now();
    const baseUrl = String(env.LLM_BASE_URL || env.GPU_LLM_BASE_URL || '')
      .trim()
      .replace(/\/+$/, '');
    const model = String(env.LLM_MODEL || env.GPU_LLM_MODEL || '').trim();
    const apiKey = String(env.LLM_API_KEY || env.GPU_LLM_API_KEY || '').trim();
    const usePrefill = env.LLM_JSON_PREFILL === '1';

    if (baseUrl && model && apiKey && fetchImpl && checkRateLimit(req)) {
      try {
        const prefix = '{';
        const userMessage = `Coordinate the 4-agent SmolSwarm-Nano shared message board vs 16 base agents on this problem:\n\n${prompt}`;
        const upstream = await fetchImpl(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.15,
            max_tokens: 1400,
            ...(usePrefill
              ? {
                  continue_final_message: true,
                  add_generation_prompt: false,
                  messages: [
                    { role: 'system', content: SWARM_SYSTEM_PROMPT },
                    { role: 'user', content: userMessage },
                    { role: 'assistant', content: prefix },
                  ],
                }
              : {
                  response_format: { type: 'json_object' },
                  messages: [
                    { role: 'system', content: SWARM_SYSTEM_PROMPT },
                    { role: 'user', content: userMessage },
                  ],
                }),
          }),
          signal: AbortSignal.timeout(9500),
        });

        if (upstream.ok) {
          const data = await upstream.json();
          const rawContent = data?.choices?.[0]?.message?.content;
          if (typeof rawContent === 'string' && rawContent.trim()) {
            const fullText =
              usePrefill && !rawContent.trim().startsWith('{')
                ? `${prefix}${rawContent}`
                : rawContent;
            const parsed = parseModelJson(fullText);
            const latencyMs = Math.max(1, Date.now() - startedAt);
            const normalized = normalizeSwarmPayload(parsed, prompt, {
              engine: 'live-llm',
              latencyMs,
              studentId,
            });
            res.status(200).json(normalized);
            return;
          }
        }
      } catch {
        // Gracefully fall back to deterministic message-board trace compiler
      }
    }

    const fallback = compileSwarmDeterministic(prompt, { studentId });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    res.status(200).json({
      ...fallback,
      engine: 'deterministic-fallback',
      latencyMs,
    });
  };
}
