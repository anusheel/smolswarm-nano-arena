import * as React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ChallengeComposer } from '@/components/ChallengeComposer';
import { DistillDeepDive } from '@/components/DistillDeepDive';
import { RaceArenaCard } from '@/components/RaceArenaCard';
import { TopBar } from '@/components/TopBar';
import { UISDKPanel } from '@/components/UISDKPanel';
import {
  DISTILL_BENCHMARK,
  buildDistillRecipeBundle,
} from '@/lib/distillBenchmark';
import {
  CHALLENGE_PRESETS,
  NANO_STUDENTS,
  compileSwarmDeterministic,
} from '@/lib/swarmEngine';
import type { ChallengePreset, SwarmRaceResponse } from '@/lib/types';
import { uiSdk } from '@/lib/ui-sdk';

export function App() {
  const initialPreset = CHALLENGE_PRESETS[0];
  const [prompt, setPrompt] = React.useState<string>(initialPreset.prompt);
  const [activePresetId, setActivePresetId] = React.useState<string | null>(
    initialPreset.id
  );
  const [studentId, setStudentId] = React.useState<string>(NANO_STUDENTS[0].id);
  const [race, setRace] = React.useState<SwarmRaceResponse>(() =>
    compileSwarmDeterministic(initialPreset.prompt, {
      studentId: NANO_STUDENTS[0].id,
    })
  );
  const [raceNonce, setRaceNonce] = React.useState<number>(0);
  const [isRacing, setIsRacing] = React.useState<boolean>(false);
  const [showDeepDive, setShowDeepDive] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const deepDiveRef = React.useRef<HTMLElement>(null);

  const showToast = React.useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2400);
  }, []);

  const executeSwarmRace = React.useCallback(
    async (
      inputPrompt: string,
      targetStudentId: string = studentId,
      options: { animate?: boolean } = { animate: true }
    ) => {
      const trimmed = inputPrompt.trim();
      if (!trimmed) return null;

      setIsRacing(true);
      const startedAt = performance.now();

      try {
        const response = await fetch('/api/swarm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: trimmed,
            studentId: targetStudentId,
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as SwarmRaceResponse;
        setRace(data);
        if (options.animate !== false) {
          setRaceNonce((n) => n + 1);
        }
        uiSdk.recordEvent(
          'run_swarm_race',
          { prompt: trimmed.slice(0, 64), studentId: targetStudentId },
          `${data.metrics.nanoTokens} vs ${data.metrics.baseTokens} tok (${data.metrics.tokenSavingRatio.toFixed(1)}x · ${data.latencyMs}ms)`
        );
        return data;
      } catch {
        const fallback = compileSwarmDeterministic(trimmed, {
          studentId: targetStudentId,
        });
        const elapsed = Math.max(2, Math.round(performance.now() - startedAt));
        const next: SwarmRaceResponse = {
          ...fallback,
          engine: 'deterministic-fallback',
          latencyMs: elapsed,
        };
        setRace(next);
        if (options.animate !== false) {
          setRaceNonce((n) => n + 1);
        }
        uiSdk.recordEvent(
          'run_swarm_race',
          { prompt: trimmed.slice(0, 64), studentId: targetStudentId },
          `Deterministic board (${next.metrics.tokenSavingRatio.toFixed(1)}x · ${elapsed}ms)`
        );
        return next;
      } finally {
        setIsRacing(false);
      }
    },
    [studentId]
  );

  // Warm-run initial challenge against /api/swarm on mount so live latency pill updates seamlessly
  React.useEffect(() => {
    void executeSwarmRace(initialPreset.prompt, NANO_STUDENTS[0].id, {
      animate: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = React.useCallback(
    (preset: ChallengePreset) => {
      setActivePresetId(preset.id);
      setPrompt(preset.prompt);
      void executeSwarmRace(preset.prompt, studentId, { animate: true });
    },
    [executeSwarmRace, studentId]
  );

  const handleSelectStudent = React.useCallback(
    (nextStudentId: string) => {
      const target =
        NANO_STUDENTS.find((s) => s.id === nextStudentId) || NANO_STUDENTS[0];
      setStudentId(target.id);
      const updated = compileSwarmDeterministic(prompt, { studentId: target.id });
      setRace((prev) => ({
        ...updated,
        latencyMs: prev.latencyMs,
        engine: prev.engine,
      }));
      setRaceNonce((n) => n + 1);
      uiSdk.recordEvent(
        'select_nano_student',
        { studentId: target.id },
        `Selected ${target.shortLabel}`
      );
      showToast(`Switched 4-agent student to ${target.shortLabel}`);
    },
    [prompt, showToast]
  );

  const handleExportTrainScript = React.useCallback(() => {
    const blob = new Blob([DISTILL_BENCHMARK.trainScript], {
      type: 'text/x-python;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'train_smolswarm_nano.py';
    a.click();
    URL.revokeObjectURL(url);

    uiSdk.recordEvent(
      'export_distill_recipe',
      { format: 'python' },
      'Downloaded train_smolswarm_nano.py'
    );
    showToast('Downloaded train_smolswarm_nano.py');
  }, [showToast]);

  const handleExportRecipeBundle = React.useCallback(() => {
    const bundle = buildDistillRecipeBundle(DISTILL_BENCHMARK);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smolswarm-nano-0.6b-recipe.json';
    a.click();
    URL.revokeObjectURL(url);

    uiSdk.recordEvent(
      'export_distill_recipe',
      { format: 'bundle' },
      'Exported smolswarm-nano-0.6b-recipe.json'
    );
    showToast('Exported smolswarm-nano-0.6b-recipe.json');
  }, [showToast]);

  const handleToggleDeepDive = React.useCallback(() => {
    setShowDeepDive((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => {
          deepDiveRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        });
      }
      return next;
    });
  }, []);

  const stateRef = React.useRef({
    prompt,
    studentId,
    race,
    executeSwarmRace,
    handleSelectStudent,
    handleExportTrainScript,
    handleExportRecipeBundle,
  });
  stateRef.current = {
    prompt,
    studentId,
    race,
    executeSwarmRace,
    handleSelectStudent,
    handleExportTrainScript,
    handleExportRecipeBundle,
  };

  // Register the 4 @uisdk / navigator.modelContext tools once
  React.useEffect(() => {
    const cleanups = [
      uiSdk.registerTool({
        name: 'run_swarm_race',
        description:
          'Race 4 self-distilled SmolSwarm-Nano teammates on a shared message board against 16 uncoordinated base agents.',
        inputSchema: {
          type: 'object',
          properties: {
            prompt: {
              type: 'string',
              description: 'Math, consensus, or systems challenge to coordinate.',
            },
          },
        },
        execute: async (args) => {
          const targetPrompt =
            typeof args.prompt === 'string' && args.prompt.trim()
              ? args.prompt.trim()
              : stateRef.current.prompt;
          setPrompt(targetPrompt);
          setActivePresetId(null);
          const result = await stateRef.current.executeSwarmRace(
            targetPrompt,
            stateRef.current.studentId,
            { animate: true }
          );
          return result
            ? `Nano 4-Agent: ${result.metrics.nanoTokens} tok vs Base 16-Agent: ${result.metrics.baseTokens} tok (${result.metrics.tokenSavingRatio.toFixed(1)}x)`
            : 'No prompt supplied';
        },
      }),
      uiSdk.registerTool({
        name: 'select_nano_student',
        description:
          'Switch the active 4-agent student checkpoint between SmolSwarm-Nano-0.6B, Base Qwen3-0.6B (4-Agent), and SmolSwarm-1.7B Ref.',
        inputSchema: {
          type: 'object',
          properties: {
            studentId: {
              type: 'string',
              description: 'Identifier of the student checkpoint.',
              enum: NANO_STUDENTS.map((s) => s.id),
            },
          },
        },
        execute: (args) => {
          const current = stateRef.current.studentId;
          const idx = NANO_STUDENTS.findIndex((s) => s.id === current);
          const fallbackNext =
            NANO_STUDENTS[(idx + 1) % NANO_STUDENTS.length].id;
          const targetId =
            typeof args.studentId === 'string' && args.studentId
              ? args.studentId
              : fallbackNext;
          stateRef.current.handleSelectStudent(targetId);
          return `Active student switched to ${targetId}`;
        },
      }),
      uiSdk.registerTool({
        name: 'inspect_distill_metrics',
        description:
          'Open Layer 2 and return empirical H100 FineSwarms-Math LoRA distillation loss and held-out accuracy metrics.',
        inputSchema: {
          type: 'object',
          properties: {
            section: {
              type: 'string',
              description: 'Optional benchmark focus.',
              enum: ['summary', 'benchmarks', 'loss_curve'],
            },
          },
        },
        execute: () => {
          setShowDeepDive(true);
          const ts = DISTILL_BENCHMARK.trainingSummary;
          return `${DISTILL_BENCHMARK.modelName}: loss ${ts.initialLoss} -> ${ts.finalLoss}, ${ts.tokenCompressionRatio}x token compression`;
        },
      }),
      uiSdk.registerTool({
        name: 'export_distill_recipe',
        description:
          'Download the reproducible train_smolswarm_nano.py TRL LoRA recipe or complete JSON distillation bundle.',
        inputSchema: {
          type: 'object',
          properties: {
            format: {
              type: 'string',
              description: 'Export format (python or bundle).',
              enum: ['python', 'bundle'],
            },
          },
        },
        execute: (args) => {
          if (args.format === 'python') {
            stateRef.current.handleExportTrainScript();
            return 'Downloaded train_smolswarm_nano.py';
          }
          stateRef.current.handleExportRecipeBundle();
          return 'Exported smolswarm-nano-0.6b-recipe.json';
        },
      }),
    ];

    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#fafafa] text-zinc-950">
      <TopBar latencyMs={race.latencyMs} isRacing={isRacing} />

      <main className="flex-1">
        {/* Layer 1 — Centered Hero Stage (max-w-4xl) */}
        <div className="mx-auto max-w-4xl px-4 pt-11 pb-14 sm:px-6 sm:pt-14">
          <ChallengeComposer
            prompt={prompt}
            activePresetId={activePresetId}
            isRacing={isRacing}
            onPromptChange={(val) => {
              setPrompt(val);
              setActivePresetId(null);
            }}
            onSelectPreset={handleSelectPreset}
            onRace={(overridePrompt) => {
              const target =
                typeof overridePrompt === 'string' ? overridePrompt : prompt;
              void executeSwarmRace(target, studentId, { animate: true });
            }}
          />

          <RaceArenaCard
            race={race}
            raceNonce={raceNonce}
            showDeepDive={showDeepDive}
            onToggleDeepDive={handleToggleDeepDive}
            onSelectStudent={handleSelectStudent}
            onReplay={() => setRaceNonce((n) => n + 1)}
          />
        </div>

        {/* Layer 2 — Progressive Disclosure Benchmark, LoRA Recipe & @uisdk (Collapsed by Default) */}
        {showDeepDive && (
          <section
            ref={deepDiveRef}
            className="animate-post border-t border-zinc-200/80 bg-[#f6f6f7]/65"
          >
            <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-zinc-950">
                  Deep Dive · SmolSwarm-Nano-0.6B Distillation &amp; Tooling
                </h3>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Empirical H100 FineSwarms-Math LoRA SFT metrics, held-out message-board transcript
                  diffs, reproducible TRL training script, and @uisdk browser-agent controls.
                </p>
              </div>

              <DistillDeepDive
                benchmark={DISTILL_BENCHMARK}
                selectedStudentId={studentId}
                onSelectStudent={handleSelectStudent}
                onExportScript={handleExportTrainScript}
                onExportBundle={handleExportRecipeBundle}
              />

              <UISDKPanel />
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-zinc-200/70 bg-[#fafafa]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-zinc-400 sm:px-6">
          <span>
            SmolSwarm Nano Arena · Inspired by Hugging Face SmolSwarm &amp; FineSwarms-Math
          </span>
          <div className="flex items-center gap-4">
            <a
              href="https://x.com/_lewtun/status/2133591871108624712"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-zinc-700"
            >
              @_lewtun
            </a>
            <a
              href="https://huggingface.co/blog/smolswarm"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-zinc-700"
            >
              SmolSwarm Blog
            </a>
            <a
              href="https://huggingface.co/datasets/HuggingFaceSwarms/FineSwarms-Math"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-zinc-700"
            >
              FineSwarms-Math
            </a>
          </div>
        </div>
      </footer>

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
