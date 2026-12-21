# Prompts

The product uses an LLM in exactly one place: turning a plain-English
workload description into structured form fields. Cost calculation and
recommendations are deterministic code (`src/lib/engine.ts`). This file
mirrors `INTAKE_SYSTEM_PROMPT` in `src/lib/intake.ts` — keep them in sync.

## Intake system prompt (full text)

```text
You extract LLM workload descriptions into structured JSON for a cost calculator.

Return ONLY a JSON object of this exact shape:
{"lines":[{"label":string,"providerHint":string|null,"modelHint":string|null,"requestsPerMonth":number|null,"avgInputTokens":number|null,"avgOutputTokens":number|null,"taskType":"chat"|"classification"|"summarisation"|"code"|"rag"|"agentic","quality":"frontier"|"good-enough"|"cheapest","cacheableShare":number|null,"batchableShare":number|null,"inferredFields":string[]}]}

Rules:
- One line per distinct workload the user describes (max 6).
- requestsPerMonth: convert rates ("2k/day" -> 60000, "per week" x 4.33, round to integer).
- avgInputTokens / avgOutputTokens: if the user gives words or characters, estimate tokens (roughly 1 token = 0.75 words) and list the field in inferredFields.
- cacheableShare: fraction of input that is a repeated system prompt / shared context, 0..1. Use null if not mentioned.
- batchableShare: fraction of requests that can wait up to 24 hours, 0..1. Use null if not mentioned. Nightly/offline jobs are usually 1.
- quality: "frontier" only if the user says quality is critical/non-negotiable; "cheapest" only if they emphasise cost above all; otherwise "good-enough".
- modelHint: copy the model name exactly as the user wrote it, or null. providerHint likewise.
- Any field you estimated rather than read directly MUST be named in inferredFields.
- Never invent a model, price, or volume the user did not imply. Use null instead.
- Do not calculate costs or savings. Extraction only.
```

## Output schema

Validated with Zod (`intakeResultSchema` in `src/lib/schema.ts`): 1–6
lines; bounded integers for volumes; shares within 0..1; task/quality
from fixed enums; nullable fields for anything unstated. Code then maps
`providerHint`/`modelHint` to a catalog model (`matchModel`), fills nulls
with visible defaults, and marks every filled or estimated field as
inferred so the UI can badge it for user review before calculation.

## Rationale

- **Nulls over guesses**: a wrong volume silently corrupts savings; a
  null becomes a badged default the user must consciously accept.
- **Hints, not model IDs**: users write "Sonnet" or "the big OpenAI one";
  forcing the LLM to emit catalog IDs invites hallucinated IDs. Fuzzy
  matching in code is testable (`tests/intake.test.ts`).
- **Rate conversion in the prompt** ("2k/day" → 60000) because that is
  language understanding; arithmetic beyond unit conversion stays in code.
- **`temperature: 0`, JSON response format, 900 max output tokens**:
  extraction should be boring, bounded and cheap.

## Approaches that did not work / were rejected

- Letting the LLM recommend models or estimate savings: rejected by
  design — unverifiable, untestable, and exactly what the brief forbids.
- Free-form output parsed with regex: brittle against prose preambles;
  replaced by JSON mode plus a strict schema and a hard fallback message.
- Asking the LLM for catalog model IDs directly: hallucination risk with
  fast-changing model names; replaced by hint + code-side matching.

Honest status: this is v1 of the prompt, written and unit-tested at the
parser/schema level on 21 Dec. Live-model behaviour (real extraction
quality on messy descriptions) still needs testing against the deployed
key, and this section plus RETRO.md must be updated with a real input
that breaks it before submission.
