import * as React from 'react';
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Download,
  FlaskConical,
  GitCompare,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { DistillBenchmarkData, LossPoint } from '@/lib/distillBenchmark';
import { NANO_STUDENTS } from '@/lib/swarmEngine';
import { cn } from '@/lib/utils';

interface DistillDeepDiveProps {
  benchmark: DistillBenchmarkData;
  selectedStudentId: string;
  onSelectStudent: (studentId: string) => void;
  onExportScript: () => void;
  onExportBundle: () => void;
}

function LossSparkline({ points }: { points: LossPoint[] }) {
  if (points.length < 2) return null;
  const width = 340;
  const height = 88;
  const padX = 12;
  const padY = 12;

  const losses = points.map((p) => p.loss);
  const minLoss = Math.min(...losses) * 0.94;
  const maxLoss = Math.max(...losses) * 1.03;
  const maxStep = Math.max(...points.map((p) => p.step), 1);

  const coords = points.map((pt) => {
    const x = padX + (pt.step / maxStep) * (width - padX * 2);
    const y =
      padY +
      (1 - (pt.loss - minLoss) / Math.max(0.05, maxLoss - minLoss)) *
        (height - padY * 2);
    return { x, y, pt };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaD = `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-24 w-full overflow-visible"
      role="img"
      aria-label="SmolSwarm-Nano-0.6B LoRA SFT loss curve"
    >
      <defs>
        <linearGradient id="nanoLossFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill="url(#nanoLossFill)" />
      <path
        d={pathD}
        fill="none"
        stroke="#059669"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coords.map(({ x, y, pt }) => (
        <circle
          key={pt.step}
          cx={x}
          cy={y}
          r="2.8"
          fill="#ffffff"
          stroke="#059669"
          strokeWidth="1.8"
        />
      ))}
    </svg>
  );
}

export function DistillDeepDive({
  benchmark,
  selectedStudentId,
  onSelectStudent,
  onExportScript,
  onExportBundle,
}: DistillDeepDiveProps) {
  const [activeCodeTab, setActiveCodeTab] = React.useState<'script' | 'trajectory'>('script');
  const [activeDiffId, setActiveDiffId] = React.useState<string>(
    benchmark.transcriptDiffs[0]?.id || ''
  );
  const [copied, setCopied] = React.useState<boolean>(false);

  const activeDiff =
    benchmark.transcriptDiffs.find((d) => d.id === activeDiffId) ||
    benchmark.transcriptDiffs[0];

  const codeContent =
    activeCodeTab === 'script'
      ? benchmark.trainScript
      : JSON.stringify(benchmark.sampleTrajectory, null, 2);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Empirical H100 Nano Distillation Benchmark Card */}
      <Card>
        <CardHeader className="border-b border-zinc-100 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <FlaskConical className="h-4 w-4 text-emerald-600" />
                <CardTitle>
                  Empirical Nano Self-Distillation · {benchmark.modelName}
                </CardTitle>
                <Badge variant="emerald" className="font-mono text-[10px]">
                  {benchmark.baseModel}
                </Badge>
              </div>
              <CardDescription className="mt-1">
                Fine-tuned on{' '}
                <a
                  href="https://huggingface.co/datasets/HuggingFaceSwarms/FineSwarms-Math"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950"
                >
                  {benchmark.dataset}
                </a>{' '}
                ({benchmark.trainingSummary.trajectoriesFiltered.toLocaleString()} trajectories ·{' '}
                {benchmark.trainingSummary.uniqueProblems.toLocaleString()} problems) via{' '}
                {benchmark.method} on {benchmark.hardware}.
              </CardDescription>
            </div>

            <a
              href="https://huggingface.co/blog/smolswarm"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950"
            >
              <span>Read SmolSwarm Blog</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Interactive Nano Student Selector */}
          <div className="mt-3 flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-medium text-zinc-500">
              Active Arena Student:
            </span>
            {NANO_STUDENTS.map((student) => (
              <button
                key={student.id}
                type="button"
                onClick={() => onSelectStudent(student.id)}
                className={cn(
                  'rounded-lg border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer',
                  selectedStudentId === student.id
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-950'
                )}
              >
                {student.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-5">
          {/* Loss Curve Sparkline + Training Summary Metrics */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900">
                  Masked SFT Loss Curve
                </span>
                <span className="font-mono text-[11px] font-semibold text-emerald-700">
                  {benchmark.trainingSummary.initialLoss.toFixed(3)} →{' '}
                  {benchmark.trainingSummary.finalLoss.toFixed(3)}
                </span>
              </div>
              <div className="mt-2">
                <LossSparkline points={benchmark.lossCurve} />
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 border-t border-zinc-200/70 pt-2.5 font-mono text-[11px]">
                <div>
                  <div className="text-[10px] text-zinc-400">LoRA r / α</div>
                  <div className="font-semibold text-zinc-900">
                    {benchmark.trainingSummary.loraRank} / {benchmark.trainingSummary.loraAlpha}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Trainable</div>
                  <div className="font-semibold text-zinc-900">
                    {benchmark.trainingSummary.trainableParamsPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Token Ratio</div>
                  <div className="font-semibold text-emerald-700">
                    {benchmark.trainingSummary.tokenCompressionRatio}x
                  </div>
                </div>
              </div>
            </div>

            {/* Held-Out Benchmark Table */}
            <div className="overflow-x-auto rounded-xl border border-zinc-200/80 bg-white lg:col-span-7">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/80 text-[11px] font-semibold text-zinc-500">
                    <th className="px-3.5 py-2.5">Swarm Configuration</th>
                    <th className="px-3 py-2.5 text-right">Accuracy</th>
                    <th className="px-3 py-2.5 text-right">Output Tok</th>
                    <th className="px-3 py-2.5 text-right">Redundancy</th>
                    <th className="px-3.5 py-2.5 text-right">Teamwork</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {benchmark.benchmarks.map((row) => (
                    <tr
                      key={row.id}
                      className={cn(
                        row.isDistilled ? 'bg-emerald-50/45 font-medium' : 'bg-white'
                      )}
                    >
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-zinc-900">{row.label}</span>
                          {row.isDistilled && (
                            <Badge variant="emerald" className="text-[10px]">
                              Best
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-zinc-900">
                        {row.accuracyPct.toFixed(1)}%
                      </td>
                      <td
                        className={cn(
                          'px-3 py-3 text-right font-mono',
                          row.isDistilled
                            ? 'font-semibold text-emerald-700'
                            : 'text-zinc-700'
                        )}
                      >
                        {row.avgOutputTokens.toLocaleString()}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-zinc-600">
                        {row.redundancyPct.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono text-zinc-700">
                        {row.boardCollaborationPct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Side-by-Side Message-Board Transcript Diffs */}
          {activeDiff && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitCompare className="h-4 w-4 text-zinc-700" />
                  <h4 className="text-xs font-semibold text-zinc-950">
                    Held-Out Message-Board Transcript Diff (Before vs. After LoRA SFT)
                  </h4>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {benchmark.transcriptDiffs.map((diff) => (
                    <button
                      key={diff.id}
                      type="button"
                      onClick={() => setActiveDiffId(diff.id)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                        activeDiff.id === diff.id
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300'
                      )}
                    >
                      {diff.problemTitle.split('(')[0].trim()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/40 p-3.5">
                <div className="text-xs font-medium text-zinc-900">
                  {activeDiff.problemTitle}:{' '}
                  <span className="font-normal text-zinc-600">
                    “{activeDiff.problemPrompt}”
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-rose-200/80 bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-rose-800">
                        Before · {activeDiff.beforeRole}
                      </span>
                      <Badge variant="rose" className="font-mono text-[10px]">
                        {activeDiff.beforeTokens} tok
                      </Badge>
                    </div>
                    <p className="mt-2 font-mono text-[11px] leading-relaxed text-zinc-600">
                      {activeDiff.beforeExcerpt}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-emerald-900">
                        After · {activeDiff.afterRole}
                      </span>
                      <Badge variant="emerald" className="font-mono text-[10px]">
                        {activeDiff.afterTokens} tok (
                        {(activeDiff.beforeTokens / Math.max(1, activeDiff.afterTokens)).toFixed(
                          1
                        )}
                        x leaner)
                      </Badge>
                    </div>
                    <p className="mt-2 font-mono text-[11px] leading-relaxed text-zinc-800">
                      {activeDiff.afterExcerpt}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Reproducible train_smolswarm_nano.py & Masked SFT Trajectory Exporter */}
      <Card>
        <CardHeader className="border-b border-zinc-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-zinc-800" />
              <div>
                <CardTitle>Reproducible LoRA Self-Distillation Recipe</CardTitle>
                <CardDescription>
                  TRL <code className="font-mono">SFTTrainer</code> with{' '}
                  <code className="font-mono">completion_only_loss=True</code> masking out teammate
                  chatter on <code className="font-mono">FineSwarms-Math</code>.
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleCopyCode}>
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </Button>
              <Button variant="outline" size="sm" onClick={onExportScript}>
                <Download className="h-3.5 w-3.5" />
                Download <code className="font-mono text-[11px]">train_smolswarm_nano.py</code>
              </Button>
              <Button variant="default" size="sm" onClick={onExportBundle}>
                <Download className="h-3.5 w-3.5" />
                Export Recipe Bundle (.json)
              </Button>
            </div>
          </div>

          <div className="mt-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCodeTab('script')}
              className={cn(
                'rounded-lg px-2.5 py-1 font-mono text-xs font-medium transition-colors cursor-pointer',
                activeCodeTab === 'script'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:text-zinc-950'
              )}
            >
              train_smolswarm_nano.py
            </button>
            <button
              type="button"
              onClick={() => setActiveCodeTab('trajectory')}
              className={cn(
                'rounded-lg px-2.5 py-1 font-mono text-xs font-medium transition-colors cursor-pointer',
                activeCodeTab === 'trajectory'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:text-zinc-950'
              )}
            >
              fineswarms_sft_sample.json
            </button>
          </div>
        </CardHeader>

        <CardContent className="pt-3">
          <pre className="max-h-80 overflow-auto rounded-xl border border-zinc-200/80 bg-zinc-950 p-4 font-mono text-[11px] leading-relaxed text-zinc-100">
            <code>{codeContent}</code>
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
