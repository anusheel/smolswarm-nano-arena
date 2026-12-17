import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CHALLENGE_PRESETS,
  calculateTokenCompression,
  compileSwarmDeterministic,
  createSwarmApiHandler,
  isAllowedOrigin,
  normalizeSwarmPayload,
  validateSwarmTrace,
} from '../src/lib/swarmCore.mjs';
import {
  buildDistillRecipeBundle,
  normalizeDistillResults,
  validateDistillBenchmark,
} from '../src/lib/distillBenchmarkCore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distillJsonPath = path.resolve(
  __dirname,
  '../src/data/nano-distill-results.json'
);

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    ended: false,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      this.ended = true;
    },
    end(raw) {
      if (raw !== undefined) this.body = raw;
      this.ended = true;
    },
  };
}

test('1. deterministic message-board trace compiler produces valid 4-agent causal DAGs for all presets and custom prompts', () => {
  for (const preset of CHALLENGE_PRESETS) {
    const trace = compileSwarmDeterministic(preset.prompt);
    const check = validateSwarmTrace(trace);
    assert.equal(check.valid, true, `Validation errors: ${check.errors.join('; ')}`);
    assert.equal(trace.nanoPosts.length, 4);
    assert.equal(trace.baseTiles.length, 16);
    assert.ok(trace.metrics.tokenSavingRatio >= 4.5);
  }

  const aoPs = compileSwarmDeterministic(CHALLENGE_PRESETS[0].prompt);
  assert.ok(aoPs.finalAnswer.includes('0'));
  assert.ok(aoPs.finalAnswer.includes('12'));

  const custom = compileSwarmDeterministic(
    'Prove that every tree with n >= 2 vertices has at least two leaves.'
  );
  assert.equal(validateSwarmTrace(custom).valid, true);
});

test('2. token-compression calculator accurately computes token saving ratio, speedup, and student deltas', () => {
  const distilled = compileSwarmDeterministic(CHALLENGE_PRESETS[0].prompt, {
    studentId: 'smolswarm-nano-0.6b',
  });
  assert.equal(distilled.metrics.nanoTokens, 640);
  assert.equal(distilled.metrics.baseTokens, 3010);
  assert.equal(distilled.metrics.tokenSavingRatio, 4.7);
  assert.equal(distilled.metrics.speedupRatio, 2.43);

  const uncoordinated4 = compileSwarmDeterministic(CHALLENGE_PRESETS[0].prompt, {
    studentId: 'qwen3-0.6b-base-4',
  });
  assert.ok(
    uncoordinated4.metrics.nanoTokens > distilled.metrics.nanoTokens,
    'Base 4-agent model should burn more tokens than self-distilled SmolSwarm-Nano-0.6B'
  );
  assert.equal(uncoordinated4.nanoVerified, false);

  const customCalc = calculateTokenCompression(
    [{ tokens: 100 }, { tokens: 150 }, { tokens: 120 }, { tokens: 130 }],
    Array.from({ length: 16 }, (_, idx) => ({
      tokens: 150,
      status: idx < 12 ? 'agreed' : 'diverged',
      redundantPct: 80,
    })),
    { nanoWallSec: 1.2, baseWallSec: 3.0 }
  );
  assert.equal(customCalc.nanoTokens, 500);
  assert.equal(customCalc.baseTokens, 2400);
  assert.equal(customCalc.tokenSavingRatio, 4.8);
  assert.equal(customCalc.speedupRatio, 2.5);
  assert.equal(customCalc.agreedCount, 12);
});

test('3. nano-distill-results.json satisfies empirical benchmark schema integrity', () => {
  const raw = JSON.parse(fs.readFileSync(distillJsonPath, 'utf8'));
  const normalized = normalizeDistillResults(raw);
  const validation = validateDistillBenchmark(normalized);

  assert.equal(
    validation.valid,
    true,
    `Distill schema errors: ${validation.errors.join('; ')}`
  );
  assert.equal(normalized.baseModel, 'Qwen/Qwen3-0.6B');
  assert.ok(normalized.dataset.includes('FineSwarms-Math'));
  assert.ok(normalized.lossCurve.length >= 3);
  assert.ok(
    normalized.trainingSummary.finalLoss < normalized.trainingSummary.initialLoss
  );
});

test('4. reproducible LoRA distillation recipe bundle exports valid Python script and masked SFT JSON', () => {
  const raw = JSON.parse(fs.readFileSync(distillJsonPath, 'utf8'));
  const bundle = buildDistillRecipeBundle(raw);

  assert.equal(bundle.bundleVersion, '1.0');
  const script = bundle.files['train_smolswarm_nano.py'];
  assert.ok(typeof script === 'string' && script.includes('Qwen/Qwen3-0.6B'));
  assert.ok(script.includes('HuggingFaceSwarms/FineSwarms-Math'));
  assert.ok(script.includes('LoraConfig'));
  assert.ok(script.includes('completion_only_loss=True'));

  const sampleJson = JSON.parse(bundle.files['sample_fineswarms_sft.json']);
  assert.ok(Array.isArray(sampleJson.prompt));
  assert.ok(Array.isArray(sampleJson.completion));

  const metricsJson = JSON.parse(bundle.files['benchmark_metrics.json']);
  assert.ok(Array.isArray(metricsJson.benchmarks));
  assert.ok(metricsJson.benchmarks.length >= 3);
});

test('5. /api/swarm enforces 405 on GET, 204 on OPTIONS, and 400 on empty prompt', async () => {
  const handler = createSwarmApiHandler({ env: {} });

  const getRes = createMockRes();
  await handler({ method: 'GET', headers: {} }, getRes);
  assert.equal(getRes.statusCode, 405);
  assert.equal(getRes.body.error, 'Method not allowed. Use POST.');

  const optRes = createMockRes();
  await handler({ method: 'OPTIONS', headers: {} }, optRes);
  assert.equal(optRes.statusCode, 204);

  const emptyRes = createMockRes();
  await handler({ method: 'POST', headers: {}, body: { prompt: '   ' } }, emptyRes);
  assert.equal(emptyRes.statusCode, 400);
});

test('6. /api/swarm enforces strict Vercel Origin check (403 without allowed Origin)', async () => {
  const vercelEnv = { VERCEL: '1' };
  const handler = createSwarmApiHandler({ env: vercelEnv });

  // Missing Origin on Vercel -> 403
  const missingOriginRes = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: { prompt: CHALLENGE_PRESETS[0].prompt },
    },
    missingOriginRes
  );
  assert.equal(missingOriginRes.statusCode, 403);
  assert.deepEqual(missingOriginRes.body, { error: 'Forbidden origin.' });

  // Disallowed external Origin -> 403
  assert.equal(
    isAllowedOrigin(
      { headers: { origin: 'https://evil.example.com' } },
      vercelEnv
    ),
    false
  );

  // Allowed production & preview Vercel origins + localhost -> true & 200
  assert.equal(
    isAllowedOrigin(
      { headers: { origin: 'https://smolswarm-nano-arena.vercel.app' } },
      vercelEnv
    ),
    true
  );
  assert.equal(
    isAllowedOrigin(
      {
        headers: {
          origin: 'https://smolswarm-nano-arena-git-main-demo.vercel.app',
        },
      },
      vercelEnv
    ),
    true
  );
  assert.equal(
    isAllowedOrigin({ headers: { 'sec-fetch-site': 'same-origin' } }, vercelEnv),
    true
  );

  const allowedRes = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { origin: 'https://smolswarm-nano-arena.vercel.app' },
      body: { prompt: CHALLENGE_PRESETS[0].prompt },
    },
    allowedRes
  );
  assert.equal(allowedRes.statusCode, 200);
  assert.equal(validateSwarmTrace(allowedRes.body).valid, true);
});

test('7. /api/swarm enforces 600-char prompt cap and per-IP 15 req/60s rate limit with graceful fallback', async () => {
  let upstreamCalls = 0;
  const mockFetch = async () => {
    upstreamCalls += 1;
    return {
      ok: true,
      async json() {
        return {
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: 'Live Coordinated Proof',
                  finalAnswer: 'Verified remainder 0 with minimal period 12.',
                  nanoPosts: [
                    {
                      postNumber: 1,
                      role: 'Decomposer',
                      repliesTo: [],
                      content: 'Orders mod 13: ord(2)=12, ord(3)=3.',
                      tokens: 140,
                    },
                    {
                      postNumber: 2,
                      role: 'Solver',
                      repliesTo: [1],
                      content: 'Using #1: 2^2026 ≡ 10, 3^2026 ≡ 3 ⇒ sum ≡ 0.',
                      tokens: 155,
                    },
                    {
                      postNumber: 3,
                      role: 'Verifier',
                      repliesTo: [1, 2],
                      content: 'Verified 1024 = 13*78+10 and f(6)=0 != f(0)=2.',
                      tokens: 165,
                    },
                    {
                      postNumber: 4,
                      role: 'Synthesizer',
                      repliesTo: [2, 3],
                      content: 'Consensus: remainder 0, minimal period T=12.',
                      tokens: 145,
                    },
                  ],
                  baseSummary: {
                    agreedCount: 11,
                    totalAgents: 16,
                    redundantSetupSnippet: 'Expanding powers from scratch',
                    divergentErrors: ['Arithmetic slip on 2^10 mod 13'],
                  },
                }),
              },
            },
          ],
        };
      },
    };
  };

  const handler = createSwarmApiHandler({
    env: {
      LLM_BASE_URL: 'https://api.openai.com/v1',
      LLM_MODEL: 'gpt-4.1-mini',
      LLM_API_KEY: 'test-placeholder-token',
    },
    fetchImpl: mockFetch,
  });

  const longPrompt = `${CHALLENGE_PRESETS[0].prompt} ${'x'.repeat(700)}`;

  for (let i = 0; i < 16; i += 1) {
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.42' },
        body: { prompt: longPrompt },
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.prompt.length, 600);
    if (i < 15) {
      assert.equal(res.body.engine, 'live-llm');
    } else {
      assert.equal(res.body.engine, 'deterministic-fallback');
    }
  }

  assert.equal(upstreamCalls, 15);
});

test('8. normalizeSwarmPayload recovers gracefully from partial or malformed model output', () => {
  const recovered = normalizeSwarmPayload(
    { title: 42, nanoPosts: [{ content: 'only one partial post' }] },
    CHALLENGE_PRESETS[1].prompt,
    { engine: 'live-llm', latencyMs: 310 }
  );
  assert.equal(validateSwarmTrace(recovered).valid, true);
  assert.equal(recovered.engine, 'live-llm');
  assert.equal(recovered.latencyMs, 310);
});

test('9. normalizeDistillResults seamlessly accepts raw snake_case Python metrics.json drop-ins', () => {
  const rawPythonMetrics = {
    base_model: 'Qwen/Qwen3-0.6B',
    distilled_model: 'SmolSwarm-Nano-0.6B',
    dataset: 'HuggingFaceSwarms/FineSwarms-Math',
    data_split: {
      train_trajectories: 320,
      train_sft_board_turns: 1420,
      held_out_evaluated_problems: 16,
    },
    training: {
      lora_r: 16,
      lora_alpha: 32,
      trainable_pct: 1.68,
      initial_loss: 2.01,
      final_loss: 0.81,
      loss_curve: [
        { step: 0, loss: 2.01 },
        { step: 75, loss: 1.14 },
        { step: 150, loss: 0.81 },
      ],
    },
    eval_table: [
      {
        system: 'Base-0.6B (16-Agent Vote)',
        accuracy_pct: 56.25,
        avg_tokens_per_problem: 2980,
        avg_latency_seconds_per_problem: 3.4,
      },
      {
        system: 'Base-0.6B (4-Agent Board)',
        accuracy_pct: 50.0,
        avg_tokens_per_problem: 1460,
        redundant_verbose_post_pct: 62.5,
        avg_latency_seconds_per_problem: 2.0,
      },
      {
        system: 'SmolSwarm-Nano-0.6B (4-Agent Distilled Board)',
        accuracy_pct: 62.5,
        avg_tokens_per_problem: 620,
        redundant_verbose_post_pct: 12.5,
        avg_latency_seconds_per_problem: 1.3,
      },
    ],
    examples: [
      {
        problem_id: 'prob-42',
        problem: 'Compute 2^10 mod 13.',
        base_4_agent_board: {
          correct: false,
          total_tokens: 410,
          posts: [{ role: 'Decomposer', tokens: 205, post: 'Verbose setup...' }],
        },
        distilled_4_agent_board: {
          correct: true,
          total_tokens: 130,
          posts: [{ role: 'Decomposer', tokens: 65, post: '2^6 = 64 ≡ -1 (mod 13).' }],
        },
      },
    ],
  };
  const hydrated = normalizeDistillResults(rawPythonMetrics);
  assert.equal(validateDistillBenchmark(hydrated).valid, true);
  assert.equal(hydrated.trainingSummary.initialLoss, 2.01);
  assert.equal(hydrated.trainingSummary.finalLoss, 0.81);
  assert.equal(hydrated.benchmarks[0].agents, 16);
  assert.equal(hydrated.benchmarks[2].isDistilled, true);
  assert.ok(hydrated.transcriptDiffs[0].afterExcerpt.includes('Decomposer'));
});
