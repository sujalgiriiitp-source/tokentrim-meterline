# Devlog

Technical notes, newest first. The day-by-day record required by the brief
is BUILD_LOG.md; this file keeps implementation detail that does not fit
there.

## 2026-12-21 — Day 3 build

- Stack: Next.js 16 App Router, React 19, TypeScript strict, Zod at every
  external boundary, Vitest. Custom CSS (no Tailwind) for bundle size.
- Engine (`src/lib/engine.ts`) is pure and shared client/server. Lever
  waterfall: routing (easy share by task type) → downgrade hard remainder
  → caching on final mix (cache write amortised over 20 reads, capped at
  list price) → batch on uncached remainder only. Lever savings telescope
  exactly to total savings; there is a test for it.
- Catalog (`src/lib/models.ts`): 18 models, 6 provider groups, flagship/
  mid/smallest each, with long-context multipliers (OpenAI >272K, Haiku
  >100K), null cache price = no caching claim, batchDiscount 0 = no batch
  claim. DeepSeek batch lever is off-peak scheduling; Together open-weight
  batch unverified, so none claimed.
- Intake (`/api/intake`): per-IP 10/hour, 2,000-char cap, $0.01 reserved
  per call against a daily cap (default $4, ceiling $4.50), 20s timeout,
  JSON mode, Zod schema, hint-to-catalog matching in code, inferred-field
  badging, graceful 502/503 fallback to manual form.
- Reports: server recomputes from workload lines; public payload excludes
  email/company by construction (separate endpoints/tables). OG image via
  `next/og`. Bug found and fixed: OG JSX text nodes mixing expressions and
  literals need single template strings or the renderer throws.
- Storage adapter: Supabase REST when env vars exist, local `.data/` JSON
  otherwise (dev only). Leads identical pattern. Resend email when keyed.
- Verified locally on a production build: home 200, report creation,
  public report page title/savings, OG PNG 1200x630, lead capture,
  intake-without-key fallback message. 11/12 tests, lint, typecheck, build
  green.
- Known gaps: no live LLM key test yet, no deployment, no screenshots,
  in-memory rate limiting is per-instance (documented in ARCHITECTURE.md).
- Screenshots taken from local production build (public/screenshots/).
  Lighthouse mobile on local build: Performance 92, Accessibility 96,
  Best Practices 96 — above brief minimums; must re-measure on deployed URL.
- Engine guardrail: spot-capacity model is never recommended, and tier-1
  tiny models only receive routed classification/summarisation traffic.
