import { ArrowUpRight, Network } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TopBarProps {
  latencyMs: number;
  isRacing: boolean;
}

export function TopBar({ latencyMs, isRacing }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-[#fafafa]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-950 text-white">
            <Network className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-zinc-950">
            SmolSwarm Nano
          </span>
          <a
            href="https://x.com/_lewtun/status/2133591871108624712"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 text-xs text-zinc-400 transition-colors hover:text-zinc-700"
          >
            <span>@_lewtun · @huggingface</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-2.5 py-1 text-xs text-zinc-600 shadow-2xs">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              isRacing ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'
            )}
          />
          <span className="font-mono text-[11px] tracking-tight">
            {isRacing
              ? '4-Agent Nano Board · Racing…'
              : `4-Agent Nano Board · ${latencyMs}ms`}
          </span>
        </div>
      </div>
    </header>
  );
}
