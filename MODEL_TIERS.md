# Model Tiers

The engine groups models into quality tiers 1 (tiny) to 4 (frontier) and,
per task type and quality requirement, only recommends models at or above
a minimum tier. Tiers are a judgment aid, not a guarantee: the UI tells
users to validate on their own prompts before switching.

## Tier assignments

| Tier | Models | Intended use |
|---|---|---|
| 4 — Frontier | GPT-6.3 Astra, Claude Fable 5.2, Gemini Carbon, Muse Spark Open 816B | Hard reasoning, agentic work, quality-critical generation |
| 3 — Strong | GPT-6.2 Sol, Claude Sonnet 5.5, Gemini Helium, Mistral Large 4, DeepSeek V4 Pro | Default production chat/RAG/code for most teams |
| 2 — Efficient | GPT-6 Luna, Claude Haiku 5.5, Gemini 3.5 Flash-Lite, Mistral Small 4, DeepSeek V4.1 Flash (+ Spot), Muse Glimmer 30B | Classification, extraction, summarisation, routed easy traffic |
| 1 — Tiny | Ministral 3 (3B), Qwen3.5 9B | Tagging, routing decisions, simple extraction at volume |

## Minimum tier by task and quality requirement

| Task | Frontier only | Good enough | Cheapest that works |
|---|---:|---:|---:|
| Chat | 4 | 2 | 1 |
| Classification / extraction | 4 | 2 | 1 |
| Summarisation | 4 | 2 | 1 |
| RAG / Q&A | 4 | 2 | 2 |
| Code generation | 4 | 3 | 2 |
| Agentic / multi-step | 4 | 3 | 2 |

Routing sends an assumed easy share to the cheapest model one tier below
the floor (never for frontier-only): classification 80%, summarisation
60%, chat 50%, RAG 50%, code 30%, agentic 20%. These shares are stated
assumptions in the UI, chosen because classification failures are cheap
and detectable while agentic failures compound across steps.

## Sources for placements

- Provider positioning: OpenAI describes Astra as flagship, Sol as the
  everyday price/performance model and Luna as most efficient
  (https://developers.openai.com/api/docs/pricing). Anthropic positions
  Fable as the step-up above Sonnet/Haiku
  (https://platform.claude.com/docs/en/models/overview). Google describes
  Carbon as its most capable reasoning model and Helium as the high-volume
  efficiency tier (https://ai.google.dev/gemini-api/docs/pricing).
- Independent cost/quality comparison: Artificial Analysis leaderboard
  (https://artificialanalysis.ai/leaderboards/models) — used to sanity-check
  that tier-2 models are genuinely competitive on intelligence-per-dollar
  for simple tasks rather than merely cheap.
- Human-preference chat quality: Arena text leaderboard
  (https://arena.ai/leaderboard/text) — relevant for chat tiering, not for
  correctness-critical tasks.
- Open-weight size/quality evidence: provider model cards, e.g. Groq's
  Llama pages reporting MMLU/HumanEval gaps between 70B and 8B classes
  (https://console.groq.com/docs/models), which support keeping tiny
  models out of code/agentic floors.

## Judgment calls (where sources do not decide it)

1. **Mistral Large 4 is tier 3, not 4**, despite being Mistral's flagship:
   its price and positioning are value-tier, and calling it frontier would
   let "frontier only" users be downgraded to it, which breaks trust.
2. **DeepSeek V4 Pro is tier 3** for the same reason; Flash is tier 2 even
   though it is strong for its price, because its failure modes on
   multi-step tasks are the risk the floor exists for.
3. **Muse Spark Open 816B is tier 4** on scale and positioning, but it is
   the least independently benchmarked placement here; if a reviewer
   disagrees, moving it to tier 3 changes only frontier-only
   recommendations.
4. **Cache-write amortisation assumes 20 reads per write.** With fewer
   reuses, caching savings shrink; the engine caps effective cache price
   at list input price so caching can never show a loss.
5. Token counts are **not interchangeable across providers** (tokenizers
   differ; Anthropic notes its newer tokenizer produces ~30% more tokens
   for the same text). The engine uses the user's token counts for every
   model, which is the standard simplification for an audit tool and is
   disclosed in the FAQ.
