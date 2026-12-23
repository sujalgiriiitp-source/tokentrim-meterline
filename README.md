<div align="center">

# TokenTrim by Meterline

### Find the waste in your LLM bill.

A free, no-login LLM cost audit. Describe your workload in plain English —
or fill the form — and see current spend, optimized spend, and exactly
which lever saves what: **routing → model downgrade → prompt caching →
batch pricing**, calculated deterministically from published list prices.

[![CI](https://github.com/sujalgiriiitp-source/tokentrim-meterline/actions/workflows/ci.yml/badge.svg)](https://github.com/sujalgiriiitp-source/tokentrim-meterline/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![Tests](https://img.shields.io/badge/tests-12%20passing-brightgreen)

**[▶ Live demo](https://tokentrim-meterline-ten.vercel.app)** ·
**[GitHub repo](https://github.com/sujalgiriiitp-source/tokentrim-meterline)**

**Demo video:** [Watch the 2-minute walkthrough](https://drive.google.com/file/d/1cEKNF81Z8ytDC-k9Ra-XsGm74ev8tP0c/view?usp=sharing)

</div>

![TokenTrim landing — hero with live audit preview](public/screenshots/landing.png)

## Why TokenTrim

Most teams pay frontier-model prices on every request, including the easy
ones. TokenTrim audits a workload line by line and prices four savings
levers against official provider list prices — no vibes, no LLM-estimated
numbers. It exists to generate qualified leads for Meterline (fictional,
per the brief), a seller of discounted committed-use LLM capacity: when
savings are large, Meterline's assumed flat 20%-off-list committed
capacity is surfaced; when savings are under $50/month, the tool says so
honestly instead of inventing a number.

## Features

- **Plain-English intake (live)** — describe your workload in a sentence;
  an LLM (Gemini via its OpenAI-compatible endpoint, server-side only)
  extracts structured workload lines. Output is schema-validated in code,
  inferred fields are badged for review, and any failure falls back to the
  manual form with a clear message. Per-IP rate limit, input cap, and a
  hard daily spend cap protect the key.
- **Multi-line workload form** — 18 models across 6 provider groups
  (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, open-weight via
  Together), flagship/mid/smallest per provider, with task type, quality
  requirement, cacheable and batchable share per line. State persists
  across reloads.
- **Interactive savings simulator** — sliders and model picker recompute
  the audit live in the hero, driven by the same engine as the results.
- **Deterministic cost engine** — routing, downgrade, caching, and batch
  levers applied in a fixed order with no double-counting; an automated
  test proves lever savings telescope exactly to current − optimized.
- **Results that explain themselves** — headline spend/savings, lever
  waterfall and donut, scenario toggles (frontier only / good enough /
  cheapest), per-line recommendation with reason, and top-3 model options
  with price, quality tier, and trade-off.
- **Shareable reports** — every audit gets a public `/r/[id]` URL with
  email/company stripped, a dynamic Open Graph preview image showing the
  saving, and Twitter/X card tags.
- **Lead capture after results** — email only once value is shown;
  high-savings users are offered a Meterline call, already-efficient
  users a price-drop alert. No login anywhere.

![Workload intake and form](public/screenshots/form.png)

![Results — lever breakdown](public/screenshots/results.png)

## How it works

```
Plain English ──▶ LLM extraction (schema-validated, inferred = badged)
                        │  user reviews / edits
Manual form ────────────┘
                        ▼
              Deterministic cost engine
              1. Route easy traffic to a smaller model
              2. Downgrade the remaining hard traffic
              3. Prompt caching on the final model mix
              4. Batch / off-peak on uncached cost only
              5. Meterline −20% shown separately
                        ▼
        Results · shareable report · lead capture
```

The LLM never does cost math. Every price traces to an official provider
pricing page in [PRICING_SOURCES.md](PRICING_SOURCES.md) (checked
21 Dec 2026); quality tiers by task are justified in
[MODEL_TIERS.md](MODEL_TIERS.md); full intake prompts live in
[PROMPTS.md](PROMPTS.md). Where a provider does not publish cache or
batch terms, the engine claims **no** saving rather than guessing.

## Architecture snapshot

Next.js 16 App Router + React 19 + TypeScript (strict), Zod at every
external boundary, Vitest, hand-written CSS (no utility framework — small
bundle, Lighthouse-friendly). API routes: `/api/intake` (LLM extraction),
`/api/reports` (server recomputes savings; client numbers are never
trusted), `/api/leads`. Storage is Supabase REST when configured, with a
clearly-fenced local JSON fallback for development. Full diagram, data
flow, and scaling notes in [ARCHITECTURE.md](ARCHITECTURE.md).

## Quick start

```bash
npm install
cp .env.example .env.local   # optional locally; see below
npm run dev                  # http://localhost:3000
```

Without any env vars the app runs fully: manual form, cost engine,
results, share links and lead capture work against a local JSON store in
`.data/`. Plain-English intake needs an LLM key; production needs a real
database and email provider.

### Environment variables

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public base URL, used in metadata and email links |
| `LLM_API_KEY` | Key for plain-English intake (server-side only) |
| `LLM_BASE_URL` | OpenAI-compatible base URL (production: Gemini) |
| `LLM_MODEL` | Small extraction model |
| `LLM_DAILY_BUDGET_USD` | Daily intake spend cap (default 4, hard ceiling 4.5) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Production storage for reports + leads |
| `RESEND_API_KEY` / `EMAIL_FROM` | Transactional report email |

### Deploy

Deploy to Vercel (or Netlify/Cloudflare Pages/Render): import the repo,
set the env vars above, create the Supabase tables from ARCHITECTURE.md,
and verify the deployed URL in an incognito window. Never commit secrets;
`.env.local` is gitignored.

### Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

CI (`.github/workflows/ci.yml`) runs all four on every push to `main`.

## Decisions

1. **Deterministic engine, LLM only for intake.** Savings numbers must be
   auditable and testable; an LLM estimating costs would be neither. The
   LLM extracts fields, Zod validates them, code does all math.
2. **Lever order: routing → downgrade → caching → batch.** Caching is only
   claimed on the final model mix and batch never stacks on cached
   tokens, so savings cannot double-count. A test proves the four lever
   savings sum exactly to the total.
3. **No published price, no claimed saving.** Mistral does not publish
   cache prices for two models and Together batch terms were unverified,
   so the engine claims nothing there. Understating savings beats
   inventing them for a trust-based lead tool.
4. **Custom CSS over Tailwind.** One page plus a report page does not need
   a utility framework; hand-written CSS keeps the bundle small for
   Lighthouse. The cost is more verbose styling code.
5. **Supabase with a local-file dev fallback.** Production needs a real
   backend for share links and leads; local development should not need
   accounts. The fallback is clearly fenced off and documented as
   unsuitable for serverless production.

## Honest status (23 Dec 2026)

Built for the Credex Web Development Intern Assignment, Round 1.
**Live:** deployed on Vercel, plain-English AI intake working in
production (Gemini, server-side key, rate limit + daily cap), cost
engine, simulator, results, shareable reports with dynamic OG images,
lead capture, CI green. **Not yet configured:** Supabase/Resend
production storage and email are implemented but their env vars are not
set, so production uses the local-store fallback until they are.
Customer conversations and the six-day build log are
tracked in their own files and completed truthfully — nothing in this
repo claims customers, metrics, or results that have not happened.
Pricing checked against official provider pages on 21 Dec 2026
(PRICING_SOURCES.md). Screenshots above are from the current build.
