# SmolSwarm Nano Arena (`smolswarm-nano-arena`)

**Train small, swarm big:** interactive arena comparing **4 self-distilled `SmolSwarm-Nano-0.6B` teammates** coordinating on a shared message board against **16 uncoordinated base agents** burning ~4.7x the token budget in isolated parallel scratchpads.

Inspired by Hugging Face's [**SmolSwarm: learning to collaborate through self-distillation**](https://huggingface.co/blog/smolswarm) ([`@_lewtun` announcement](https://x.com/_lewtun/status/2133591871108624712)) and the [`HuggingFaceSwarms/FineSwarms-Math`](https://huggingface.co/datasets/HuggingFaceSwarms/FineSwarms-Math) collaborative trajectory dataset.

**Live Demo:** https://smolswarm-nano-arena.vercel.app

## Highlights

- **4-Agent Nano Shared Message Board vs. 16-Agent Base Arena**: Step-by-step animated playback contrasting causal `[POST #1] → [SOLVE #2] → [VERIFY #3] → [CONVERGE #4]` message-board coordination against a 4x4 grid of 16 isolated scratchpads with live token-burn and error-mode inspection.
- **Voice-to-Swarm (`Transcribe 2.0 Nano Voice`)**: Speak math proofs, Byzantine quorum bounds, or lock-free concurrency bugs directly into the swarm via Web Speech / instant voice waveform dictation.
- **Empirical `SmolSwarm-Nano-0.6B` Distillation Benchmark & LoRA Recipe**: Progressive-disclosure deep dive featuring masked SFT loss curves (`Qwen/Qwen3-0.6B` on `FineSwarms-Math`), held-out accuracy vs. token-redundancy benchmarks, side-by-side message-board transcript diffs, and 1-click export of `train_smolswarm_nano.py`.
- **`@uisdk` (`navigator.modelContext`) Integration**: Exposes `run_swarm_race`, `select_nano_student`, `inspect_distill_metrics`, and `export_distill_recipe` for programmatic browser agents.
- **Zero-Key Fallback + Server-Side OpenAI-Compatible API (`/api/swarm`)**: Connects to any server-side OpenAI-compatible `/v1/chat/completions` endpoint when configured, and falls back seamlessly to a deterministic message-board trace compiler when unconfigured or rate-limited.

## Environment Variables (Server-Side Only)

Copy `.env.example` to `.env.local` (or configure in Vercel Project Settings):

| Variable | Required | Description |
| --- | --- | --- |
| `LLM_BASE_URL` | Optional | OpenAI-compatible `/v1` base URL (e.g. `https://api.openai.com/v1` or vLLM/Ollama) |
| `LLM_MODEL` | Optional | Model identifier (e.g. `gpt-4.1-mini`) |
| `LLM_API_KEY` | Optional | Server-side Bearer token (never exposed to the client) |
| `LLM_JSON_PREFILL` | Optional | Set to `1` to enable assistant `{` prefill for reasoning vLLM endpoints |

## Development & Verification

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

## License

MIT
