import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  MessageSquareShare,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { NANO_STUDENTS } from '@/lib/swarmEngine';
import type { BaseAgentTile, NanoBoardPost, SwarmRaceResponse } from '@/lib/types';
import { cn } from '@/lib/utils';

interface RaceArenaCardProps {
  race: SwarmRaceResponse;
  raceNonce: number;
  showDeepDive: boolean;
  onToggleDeepDive: () => void;
  onSelectStudent: (studentId: string) => void;
  onReplay: () => void;
}

function roleTagStyle(role: NanoBoardPost['role']): string {
  switch (role) {
    case 'Decomposer':
      return 'border-zinc-200 bg-zinc-100 text-zinc-800';
    case 'Solver':
      return 'border-blue-200 bg-blue-50 text-blue-700';
    case 'Verifier':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'Synthesizer':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  }
}

export function RaceArenaCard({
  race,
  raceNonce,
  showDeepDive,
  onToggleDeepDive,
  onSelectStudent,
  onReplay,
}: RaceArenaCardProps) {
  // playbackStep 1..4 reveals Nano posts #1..#4; 5..6 finishes Base 16-agent churn
  const [playbackStep, setPlaybackStep] = React.useState<number>(6);
  const [selectedTileId, setSelectedTileId] = React.useState<string>('B03');

  React.useEffect(() => {
    if (raceNonce === 0) {
      return;
    }
    setPlaybackStep(1);
    const timers: number[] = [];
    for (let step = 2; step <= 6; step += 1) {
      timers.push(
        window.setTimeout(() => {
          setPlaybackStep(step);
        }, (step - 1) * 190)
      );
    }
    return () => {
      for (const t of timers) {
        window.clearTimeout(t);
      }
    };
  }, [raceNonce]);

  // Default selected base tile to first diverged/looping tile so visitors see the failure mode immediately
  React.useEffect(() => {
    const diverged = race.baseTiles.find((t) => t.status !== 'agreed');
    if (diverged) {
      setSelectedTileId(diverged.id);
    } else if (race.baseTiles[0]) {
      setSelectedTileId(race.baseTiles[0].id);
    }
  }, [race.baseTiles]);

  const visibleNanoPosts = React.useMemo(
    () => race.nanoPosts.slice(0, Math.min(4, playbackStep)),
    [playbackStep, race.nanoPosts]
  );

  const liveNanoTokens = React.useMemo(
    () => visibleNanoPosts.reduce((sum, p) => sum + p.tokens, 0),
    [visibleNanoPosts]
  );

  const baseProgress = Math.min(1, playbackStep / 6);
  const liveBaseTokens = Math.round(race.metrics.baseTokens * baseProgress);
  const nanoFinished = playbackStep >= 4;
  const baseFinished = playbackStep >= 6;

  const selectedTile: BaseAgentTile | undefined =
    race.baseTiles.find((t) => t.id === selectedTileId) || race.baseTiles[0];

  const savingRatioLabel = `${race.metrics.tokenSavingRatio.toFixed(1)}x`;
  const speedupLabel = `${race.metrics.speedupRatio.toFixed(1)}x`;

  return (
    <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs sm:p-6">
      {/* Top Scoreboard Banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Left Score: 4-Agent Nano Board */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>4-Agent Distilled Nano Board</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700 sm:text-[13px]">
            <span>{liveNanoTokens.toLocaleString()} tokens</span>
            <span className="text-zinc-300">·</span>
            <span>{race.metrics.nanoWallSec.toFixed(1)}s</span>
            <span className="text-zinc-300">·</span>
            <span
              className={cn(
                'inline-flex items-center gap-1',
                race.nanoVerified ? 'text-emerald-700' : 'text-amber-700'
              )}
            >
              {nanoFinished
                ? race.nanoVerified
                  ? 'Verified ✓'
                  : 'Uncoordinated'
                : `Posting ${visibleNanoPosts.length}/4…`}
            </span>
          </div>
        </div>

        {/* Center Hero Efficiency Badge */}
        <div className="flex items-center gap-2">
          <Badge
            variant="emerald"
            className="px-3 py-1 font-mono text-xs font-semibold shadow-2xs"
          >
            <Sparkles className="h-3 w-3" />
            <span>
              {savingRatioLabel} Fewer Tokens · {speedupLabel} Faster
            </span>
          </Badge>
          <button
            type="button"
            onClick={onReplay}
            title="Replay step-by-step swarm race"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-950 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Replay</span>
          </button>
        </div>

        {/* Right Score: 16-Agent Base Majority Vote */}
        <div className="space-y-0.5 sm:text-right">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 sm:justify-end">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                baseFinished ? 'bg-amber-500' : 'animate-pulse bg-amber-500'
              )}
            />
            <span>16-Agent Base Majority Vote</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-semibold text-zinc-700 sm:justify-end sm:text-[13px]">
            <span>{liveBaseTokens.toLocaleString()} tokens</span>
            <span className="text-zinc-300">·</span>
            <span>{race.metrics.baseWallSec.toFixed(1)}s</span>
            <span className="text-zinc-300">·</span>
            <span className="text-amber-700">
              {baseFinished
                ? `${race.metrics.agreedCount}/${race.metrics.totalBaseAgents} agreed`
                : '16x churning…'}
            </span>
          </div>
        </div>
      </div>

      {/* Split-Screen Live Race Columns */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: 4 Distilled Nano Teammates · Shared Message Board */}
        <div className="flex flex-col rounded-xl border border-zinc-200/90 bg-white p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
            <div className="flex items-center gap-2">
              <MessageSquareShare className="h-4 w-4 text-emerald-600" />
              <h2 className="text-xs font-semibold tracking-tight text-zinc-950 sm:text-[13px]">
                4 Distilled Nano Teammates · Shared Message Board
              </h2>
            </div>
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-200/70">
              {race.studentLabel}
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {visibleNanoPosts.map((post) => (
              <div
                key={`${post.postNumber}-${raceNonce}`}
                className="animate-post rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 transition-colors hover:border-zinc-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-tight',
                        roleTagStyle(post.role)
                      )}
                    >
                      [{post.actionTag}]
                    </span>
                    <span className="text-xs font-semibold text-zinc-900">
                      {post.agentName} ({post.role})
                    </span>
                    {post.repliesTo.length > 0 && (
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 ring-1 ring-zinc-200/80">
                        ↳ {post.repliesTo.map((n) => `#${n}`).join(', ')}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] font-medium text-zinc-400">
                    {post.tokens} tok
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-700">
                  {post.content}
                </p>
              </div>
            ))}
          </div>

          {/* Consensus Verdict Bar */}
          {nanoFinished && (
            <div className="animate-post mt-3 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3.5 py-2.5 text-xs text-emerald-950">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                  Board Consensus · {race.metrics.nanoTokens} Total Tokens
                </div>
                <p className="mt-0.5 font-medium leading-relaxed text-emerald-950">
                  {race.finalAnswer}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: 16 Base Agents · Redundant Parallel Scratchpads */}
        <div className="flex flex-col justify-between rounded-xl border border-zinc-200/90 bg-zinc-50/40 p-4 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/70 pb-3">
              <h2 className="text-xs font-semibold tracking-tight text-zinc-900 sm:text-[13px]">
                16 Base Agents · Redundant Scratchpads
              </h2>
              <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-medium text-amber-800 ring-1 ring-amber-200/80">
                {race.metrics.redundancyPct}% duplicated setup
              </span>
            </div>

            {/* Compact 4x4 Grid of 16 Pulsing Mini Agent Tiles */}
            <div
              className="mt-3 grid grid-cols-4 gap-1.5"
              role="list"
              aria-label="16 Base Agent Parallel Scratchpads"
            >
              {race.baseTiles.map((tile) => {
                const isSelected = selectedTile?.id === tile.id;
                const tileTokens = Math.round(tile.tokens * baseProgress);
                const isDiverged = tile.status === 'diverged';
                const isLooping = tile.status === 'looping';

                return (
                  <button
                    key={tile.id}
                    type="button"
                    role="listitem"
                    onClick={() => setSelectedTileId(tile.id)}
                    className={cn(
                      'flex flex-col justify-between rounded-lg border p-2 text-left transition-all cursor-pointer',
                      !baseFinished && 'animate-pulse',
                      isDiverged
                        ? 'border-rose-200/90 bg-rose-50/70 text-rose-900'
                        : isLooping
                          ? 'border-amber-200/90 bg-amber-50/70 text-amber-900'
                          : 'border-zinc-200/80 bg-white text-zinc-700',
                      isSelected && 'ring-2 ring-zinc-900 ring-offset-1'
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-semibold">
                        {tile.id}
                      </span>
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          isDiverged
                            ? 'bg-rose-500'
                            : isLooping
                              ? 'bg-amber-500'
                              : 'bg-zinc-400'
                        )}
                      />
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span className="font-mono text-[10px] font-medium opacity-85">
                        {tileTokens}t
                      </span>
                      <span className="font-mono text-[9px] uppercase opacity-70">
                        {isDiverged ? 'err' : isLooping ? 'loop' : 'vote'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Base Scratchpad Inspector */}
          {selectedTile && (
            <div className="mt-3 rounded-xl border border-zinc-200/90 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-900">
                  {selectedTile.status !== 'agreed' && (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  )}
                  <span>
                    Scratchpad {selectedTile.id} (
                    {selectedTile.status === 'agreed'
                      ? 'Isolated Majority Vote'
                      : selectedTile.status === 'looping'
                        ? 'Redundant Self-Loop'
                        : 'Divergent Error'}
                    )
                  </span>
                </div>
                <span className="font-mono text-[10px] text-zinc-400">
                  {selectedTile.tokens} tok · {selectedTile.redundantPct}% dup
                </span>
              </div>
              <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-zinc-600">
                “{selectedTile.scratchpad}”
              </p>
              <div className="mt-2 border-t border-zinc-100 pt-1.5 text-[10px] text-zinc-400">
                Click any tile above · All 16 agents repeat setup independently with zero shared memory.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Row: Student Pill Switcher + Progressive Disclosure Toggle */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-zinc-400">
            4-Agent Student:
          </span>
          {NANO_STUDENTS.slice(0, 2).map((student) => {
            const active = race.studentId === student.id;
            return (
              <button
                key={student.id}
                type="button"
                onClick={() => onSelectStudent(student.id)}
                className={cn(
                  'rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer',
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:text-zinc-950'
                )}
              >
                {student.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleDeepDive}
          aria-expanded={showDeepDive}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer"
        >
          <span>
            Dig deeper: SmolSwarm-Nano-0.6B H100 Distillation Benchmark, LoRA Recipe &amp; @uisdk
          </span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 transition-transform duration-200',
              showDeepDive && 'rotate-180'
            )}
          />
        </button>
      </div>
    </section>
  );
}
