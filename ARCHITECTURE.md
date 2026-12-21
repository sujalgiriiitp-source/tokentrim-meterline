# Architecture

TokenTrim is a Next.js (App Router) + TypeScript app. The cost engine is
pure deterministic TypeScript shared by the browser (instant results) and
the server (shareable reports are recomputed server-side, never trusting
client-sent savings). The only LLM call in the product is plain-English
intake extraction, behind a server route with rate limits and a daily
spend cap.

```mermaid
flowchart TD
    V[Visitor] -->|plain English| I[/api/intake/]
    I -->|schema-validated JSON| F[Workload form<br/>localStorage-persisted]
    V -->|manual entry| F
    F --> E[Deterministic cost engine<br/>src/lib/engine.ts]
    E --> R[Results: headline, lever chart,<br/>per-line top-3 models]
    R -->|create share link| RP[/api/reports/]
    RP --> DB[(Supabase Postgres<br/>reports + leads)]
    RP --> S[Public /r/id page<br/>+ dynamic OG image]
    R -->|email after results| L[/api/leads/]
    L --> DB
    L --> EM[Resend transactional email<br/>with report link]
    I -.->|server-side key only| LLM[Small LLM<br/>extraction only]
```

## Data flow: plain English to final report

1. Visitor describes the workload. `POST /api/intake` checks per-IP rate
   limit (10/hour), input length (2,000 chars), and reserves estimated
   spend against a hard daily cap (default $4, ceiling $4.50 — under the
   brief's $5/day visitor limit) before calling the LLM.
2. The LLM must return JSON matching `intakeResultSchema` (Zod). Output is
   parsed, validated, and mapped to catalog models in code
   (`src/lib/intake.ts`). Inferred fields are badged in the UI. Any
   failure — timeout, provider error, invalid JSON, cap reached — returns
   a clear message and the manual form works fully without AI.
3. The user reviews/edits workload lines (persisted in `localStorage`
   across reloads) and calculates. `analyzeWorkload` applies levers in
   order — routing, downgrade, caching on the final mix, batch on the
   remainder — so savings cannot double-count.
4. Results render instantly client-side. Email is requested only below
   the results. Creating a share link posts the workload lines to
   `/api/reports`, which recomputes the report server-side and stores a
   public payload containing no email/company. `/r/[id]` renders it with
   Open Graph + Twitter card tags and a dynamic OG image showing savings.
5. Lead capture posts to `/api/leads` (rate-limited, size-capped), stores
   the lead, and sends the report link via Resend when configured.

## Stack rationale

- **Next.js + TypeScript**: one deployable unit for UI, API routes and OG
  image generation; strong types across the engine/schema boundary, which
  is where correctness matters. Deploys cleanly to Vercel/Netlify.
- **Custom CSS instead of Tailwind**: the design is one page plus a report
  page; hand-written CSS keeps the bundle small (Lighthouse) and avoids a
  utility-framework build step. Trade-off recorded in README decisions.
- **Zod** for every external boundary: intake LLM output, report creation,
  lead capture.
- **Supabase (Postgres)** for reports/leads via REST with the service-role
  key server-side only. A local JSON-file fallback exists for development
  without env vars; it is explicitly not used in production because
  serverless filesystems are ephemeral.
- **Resend** for transactional email (free tier), behind env config.

## Bounding LLM cost and latency

- Small model by default (`LLM_MODEL`, default a Luna-class model),
  `temperature: 0`, `max_tokens: 900`, 20s timeout, JSON response format.
- Input capped at 2,000 characters; per-IP limit 10 intake calls/hour.
- Each call reserves a deliberately over-estimated $0.01 against a daily
  budget (`LLM_DAILY_BUDGET_USD`, default $4, hard ceiling $4.50). When
  the cap is hit, intake returns 503 with a manual-form message; the rest
  of the product is unaffected.
- Honest limit: counters are in-memory per instance, so on serverless
  they reset on cold start. The backstop is a provider-side budget alert
  on the key. See scaling notes.

## Storage schema (Supabase)

```sql
create table reports (
  id text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
create table leads (
  id text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
-- Service-role key is used server-side only; enable RLS with no public
-- policies so anon clients cannot read leads.
alter table reports enable row level security;
alter table leads enable row level security;
```

## What changes at 10,000 reports/day

1. **Rate limiting and spend cap move to shared state** (Upstash Redis or
   a Postgres counter table) so limits hold across instances; add a
   provider-side hard budget as the final backstop.
2. **Reports become rows with indexed columns** (savings, verdict,
   created_at) instead of pure JSONB, enabling price-drop reruns and
   funnel metrics without full scans.
3. **Email becomes a queue** (e.g. QStash + worker) with retries and
   bounce handling instead of inline sends.
4. **OG images are cached at the CDN** with immutable cache headers per
   report id; report pages get ISR instead of force-dynamic.
5. **Abuse controls**: CAPTCHA/Turnstile on lead capture after a threshold,
   disposable-email checks, and per-report view throttling.
6. **Pricing catalog becomes data with an effective-date**, updated by a
   scheduled job that diffs official pricing pages and opens a PR for
   human review — never auto-publishing price changes.
