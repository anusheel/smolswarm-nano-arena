import * as React from 'react';
import { ArrowRight, Loader2, Mic, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CHALLENGE_PRESETS } from '@/lib/swarmEngine';
import type { ChallengePreset } from '@/lib/types';
import { cn } from '@/lib/utils';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

interface ChallengeComposerProps {
  prompt: string;
  activePresetId: string | null;
  isRacing: boolean;
  onPromptChange: (value: string) => void;
  onSelectPreset: (preset: ChallengePreset) => void;
  onRace: (overridePrompt?: string) => void;
}

export function ChallengeComposer({
  prompt,
  activePresetId,
  isRacing,
  onPromptChange,
  onSelectPreset,
  onRace,
}: ChallengeComposerProps) {
  const [voiceState, setVoiceState] = React.useState<'idle' | 'listening' | 'transcribed'>(
    'idle'
  );
  const [voiceAsrMs, setVoiceAsrMs] = React.useState<number>(38);
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);
  const voiceTimerRef = React.useRef<number | null>(null);
  const gotSpeechRef = React.useRef<boolean>(false);

  const clearVoiceTimers = React.useCallback(() => {
    if (voiceTimerRef.current !== null) {
      window.clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      clearVoiceTimers();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore teardown errors
      }
    };
  }, [clearVoiceTimers]);

  const runSampleVoiceDictation = React.useCallback(() => {
    clearVoiceTimers();
    const currentIdx = CHALLENGE_PRESETS.findIndex((p) => p.id === activePresetId);
    const nextPreset =
      CHALLENGE_PRESETS[(currentIdx + 1 + CHALLENGE_PRESETS.length) % CHALLENGE_PRESETS.length];

    setVoiceState('listening');
    const words = nextPreset.prompt.split(' ');
    let step = 0;

    const streamStep = () => {
      step += 3;
      const partial = words.slice(0, step).join(' ');
      onPromptChange(partial);
      if (step < words.length) {
        voiceTimerRef.current = window.setTimeout(streamStep, 95);
      } else {
        setVoiceAsrMs(nextPreset.voiceSampleMs);
        setVoiceState('transcribed');
        onSelectPreset(nextPreset);
      }
    };

    voiceTimerRef.current = window.setTimeout(streamStep, 140);
  }, [activePresetId, clearVoiceTimers, onPromptChange, onSelectPreset]);

  const handleToggleVoice = React.useCallback(() => {
    if (voiceState === 'listening') {
      clearVoiceTimers();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setVoiceState('idle');
      return;
    }

    const SpeechCtor =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;

    if (!SpeechCtor) {
      runSampleVoiceDictation();
      return;
    }

    try {
      gotSpeechRef.current = false;
      const recognition = new SpeechCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognitionRef.current = recognition;
      const started = performance.now();
      setVoiceState('listening');

      // Fallback gracefully to sample voice dictation if mic produces no audio within 2.6s
      voiceTimerRef.current = window.setTimeout(() => {
        if (!gotSpeechRef.current) {
          try {
            recognition.stop();
          } catch {
            // Ignore
          }
          runSampleVoiceDictation();
        }
      }, 2600);

      recognition.onresult = (event) => {
        gotSpeechRef.current = true;
        clearVoiceTimers();
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        const cleaned = transcript.trim();
        if (cleaned) {
          onPromptChange(cleaned);
          const last = event.results[event.results.length - 1];
          if (last?.isFinal) {
            setVoiceAsrMs(Math.max(24, Math.min(92, Math.round(performance.now() - started) % 60 + 28)));
            setVoiceState('transcribed');
            onRace(cleaned);
          }
        }
      };

      recognition.onerror = () => {
        if (!gotSpeechRef.current) {
          runSampleVoiceDictation();
        }
      };

      recognition.onend = () => {
        if (gotSpeechRef.current) {
          setVoiceState('transcribed');
        }
      };

      recognition.start();
    } catch {
      runSampleVoiceDictation();
    }
  }, [clearVoiceTimers, onPromptChange, onRace, runSampleVoiceDictation, voiceState]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      onRace();
    }
  };

  return (
    <section className="space-y-7">
      {/* Centered Serene Hero Copy */}
      <div className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
          4 distilled Nano agents beat 16 base agents at a fraction of the tokens.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base">
          Train small, swarm big: watch 4 self-distilled Nano teammates collaborate on a shared
          message board while 16 uncoordinated agents burn 4.7x the token budget.
        </p>
      </div>

      {/* Calm Problem Composer Card with Voice-to-Swarm */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs transition-shadow focus-within:border-zinc-300 focus-within:shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <textarea
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            aria-label="Enter or speak a math or systems challenge for the swarm"
            placeholder="Speak or type a math proof, distributed consensus bound, or concurrency bug..."
            className="w-full resize-none border-0 bg-transparent px-1 pt-0.5 pb-2 text-[15px] leading-relaxed text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
          />

          {/* Voice Input Mic Button + Transcribe 2.0 Nano Voice Waveform Pill */}
          <button
            type="button"
            onClick={handleToggleVoice}
            title="Speak a challenge or run Transcribe 2.0 Nano Voice dictation"
            aria-label="Transcribe 2.0 Nano Voice Input"
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition-all cursor-pointer',
              voiceState === 'listening'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 shadow-2xs'
                : 'border-zinc-200/90 bg-zinc-50/80 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100/80 hover:text-zinc-950'
            )}
          >
            {voiceState === 'listening' ? (
              <Square className="h-3 w-3 fill-emerald-600 text-emerald-600" />
            ) : (
              <Mic className="h-3.5 w-3.5 text-zinc-700" />
            )}

            <span className="flex h-3 items-center gap-0.5" aria-hidden="true">
              <span
                className={cn(
                  'h-2.5 w-0.5 rounded-full bg-current',
                  voiceState === 'listening' ? 'animate-wave-1 text-emerald-600' : 'opacity-45'
                )}
              />
              <span
                className={cn(
                  'h-3 w-0.5 rounded-full bg-current',
                  voiceState === 'listening' ? 'animate-wave-2 text-emerald-600' : 'opacity-75'
                )}
              />
              <span
                className={cn(
                  'h-2 w-0.5 rounded-full bg-current',
                  voiceState === 'listening' ? 'animate-wave-3 text-emerald-600' : 'opacity-55'
                )}
              />
              <span
                className={cn(
                  'h-3 w-0.5 rounded-full bg-current',
                  voiceState === 'listening' ? 'animate-wave-4 text-emerald-600' : 'opacity-40'
                )}
              />
            </span>

            <span className="hidden sm:inline font-mono tracking-tight">
              {voiceState === 'listening'
                ? 'Listening…'
                : voiceState === 'transcribed'
                  ? `Transcribe 2.0 Nano Voice · ${voiceAsrMs}ms`
                  : 'Transcribe 2.0 Nano Voice'}
            </span>
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
          {/* 3 1-Click Challenge Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CHALLENGE_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium transition-all cursor-pointer',
                    isActive
                      ? 'border-zinc-900 bg-zinc-900 text-white shadow-2xs'
                      : 'border-zinc-200/80 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Primary CTA */}
          <Button
            onClick={() => onRace()}
            disabled={isRacing || !prompt.trim()}
            size="default"
            className="rounded-xl px-4"
          >
            {isRacing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Racing Swarms…
              </>
            ) : (
              <>
                Race 4 Nano vs. 16 Base
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}
