# Pricing Sources

Every price in the cost engine, in USD per 1M tokens, checked against the
provider's official pricing page on **21 December 2026**. Standard
first-party API list prices; tools, taxes, negotiated discounts and
regional premiums excluded. Where a price could not be verified, the
engine claims no saving for that lever instead of guessing.

## OpenAI

Source: https://developers.openai.com/api/docs/pricing (checked 2026-12-21)

| Model | Input | Output | Cache read | Cache write (30m) | Batch |
|---|---:|---:|---:|---:|---|
| GPT-6.3 Astra (`gpt-6.3-astra`) | 8.00 | 40.00 | 0.40 | 10.00 | 50% off |
| GPT-6.2 Sol (`gpt-6.2-sol`) | 2.00 | 10.00 | 0.10 | 2.50 | 50% off |
| GPT-6 Luna (`gpt-6-luna`) | 0.10 | 0.50 | 0.01 | 0.125 | 50% off |

Notes: requests with over 272K input tokens bill input/cache at 2x and
output at 1.5x — modelled in the engine. Reasoning tokens bill as output.

## Anthropic

Source: https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12-21)

| Model | Input | Output | Cache read | Cache write (5m) | Batch |
|---|---:|---:|---:|---:|---|
| Claude Fable 5.2 (`claude-fable-5-2`) | 8.00 | 40.00 | 0.20 | 10.00 | 50% off |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | 2.00 | 10.00 | 0.10 | 2.50 | 50% off |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | 0.10 | 0.50 | 0.01 | 0.125 | 50% off |

Notes: cache writes are 1.25x input (5m TTL) or 2x (1h); the engine uses
the 5m write price amortised over 20 reads. Haiku prompts over 100K tokens
bill at 5x list — modelled. Anthropic states cache multipliers stack with
Batch; the engine deliberately does **not** stack batch on cached tokens,
so Anthropic caching+batch savings are slightly understated (conservative).

## Google Gemini

Source: https://ai.google.dev/gemini-api/docs/pricing (checked 2026-12-21)

| Model | Input | Output | Cache read | Cache write | Batch |
|---|---:|---:|---:|---:|---|
| Gemini Carbon (`gemini-4-carbon`) | 4.00 | 20.00 | 0.20 | implicit only | 50% off |
| Gemini Helium (`gemini-helium`) | 1.50 | 7.50 | 0.075 | implicit only | 50% off |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | 0.30 | 2.50 | 0.03 | not listed | 50% off |

Notes: output prices include thinking tokens. Flash-Lite explicit-cache
storage is $1.00/1M tokens/hour; storage cost is excluded because it
depends on TTL choices the form does not collect, so Flash-Lite caching
savings are an upper bound. Google has announced cache writes on Gemini 4
models will cost 1.25x input from 12 Jan 2027 — re-check before then.

## Mistral

Sources: https://docs.mistral.ai/inference/pricing and
https://docs.mistral.ai/inference/batch-processing (checked 2026-12-21)

| Model | Input | Output | Cache read | Batch |
|---|---:|---:|---:|---|
| Mistral Large 4 (`mistral-large-4-0`) | 0.70 | 2.10 | 0.07 | 50% off |
| Mistral Small 4 (`mistral-small-2603`) | 0.15 | 0.60 | not published | 50% off |
| Ministral 3 3B (`ministral-3b-2512`) | 0.10 | 0.10 | not published | 50% off |

Notes: Mistral's pricing page shows "-" for Small 4 / Ministral cache
prices while its caching docs say cached tokens are "generally" 10% of
input. That ambiguity is exactly why the engine claims **no** caching
saving for those two models. Whether Mistral batch discount stacks with
cache was not verified; the engine does not stack it.

## DeepSeek

Source: https://api-docs.deepseek.com/quick_start/pricing/ (checked 2026-12-21)

| Model | Input (peak) | Output (peak) | Cache hit input | Batch |
|---|---:|---:|---:|---|
| DeepSeek V4 Pro (`deepseek-v4-pro`) | 1.32 | 3.96 | 0.044 | none — off-peak is 50% |
| DeepSeek V4.1 Flash (`deepseek-flash`) | 0.30 | 1.20 | 0.006 | none — off-peak is 50% |
| DeepSeek Flash 1214 Spot via Together | 0.06 | 0.24 | not listed | none claimed |

Notes: DeepSeek sells only two first-party API models, so there is no
third first-party tier to list; the third row is the same Flash checkpoint
on Together spot capacity (source:
https://docs.together.ai/docs/serverless/models, checked 2026-12-21),
labelled as spot because availability is not guaranteed. DeepSeek has no
batch API in its official docs; off-peak hours bill at 50% of peak, so the
engine treats delay-tolerant DeepSeek traffic as off-peak scheduling.
Current spend uses peak prices — if a team already runs off-peak, they
should tick "already use caching + batch" and savings shrink accordingly.

## Open-weight hosted on Together

Source: https://docs.together.ai/docs/serverless/models (checked 2026-12-21)

| Model | Input | Output | Cache read | Batch |
|---|---:|---:|---:|---|
| Muse Spark Open 816B (`meta-models/Muse-Spark-Open-816B-A42B`) | 1.25 | 4.25 | 0.15 | not verified — none claimed |
| Muse Glimmer 30B (`meta-models/Muse-Glimmer-30B`) | 0.35 | 1.50 | 0.04 | not verified — none claimed |
| Qwen3.5 9B (`Qwen/Qwen3.5-9B`) | 0.17 | 0.25 | not listed | not verified — none claimed |

Notes: the brief suggests Llama on Groq/Together as the open-weight row.
As of 21 Dec 2026 Groq lists its Llama chat models as Enterprise /
contact-sales with no public per-token price, and Together's serverless
catalog lists no Llama chat models. Rather than hardcode stale third-party
Llama prices, this group uses currently priced open-weight models on
Together. Together's batch discount was only verified for selected audio
models, so no batch saving is claimed here.

## Meterline assumption

Committed-capacity savings assume a flat **20% off list price**, per the
brief, applied to the already-optimized spend and shown separately from
the four engineering levers.
