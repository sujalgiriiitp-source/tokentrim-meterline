# TokenTrim by Meterline

TokenTrim is a free LLM cost audit tool for engineering teams who suspect
their model bill is larger than it needs to be. Describe a workload in
plain English (or fill the form), and it shows current spend, optimized
spend, and exactly which lever — routing, model downgrade, prompt caching,
or batch pricing — saves what, calculated deterministically from published
list prices. It exists to generate qualified leads for Meterline, a
(fictional, per the brief) seller of discounted committed-use LLM capacity.

**Deployed URL:** https://tokentrim-meterline-ten.vercel.app

**Demo video:** _TODO before submission — add a 2–3 minute walkthrough link here._

**Status (23 Dec 2026):** Deployed and live on Vercel. Plain-English AI
intake is live in production (Gemini via its OpenAI-compatible endpoint,
server-side key, per-IP rate limit and daily spend cap; manual form works
without it). Cost engine, results with lever waterfall, shareable report
URLs with dynamic OG images, and lead capture are working. Production
storage/email (Supabase/Resend) are implemented but not yet configured, so
leads/reports use the local store fallback in production until those env
vars are set.

## Screenshots

Taken from the local production build on 21 Dec; retake from the deployed
URL before submission.

![Landing and plain-English intake](public/screenshots/landing.png)
![Workload form with inferred fields](public/screenshots/form.png)
![Results with lever breakdown](public/screenshots/results.png)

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
| `LLM_BASE_URL` | OpenAI-compatible base URL (default `https://api.openai.com/v1`) |
| `LLM_MODEL` | Small extraction model (default `gpt-6-luna`) |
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

## Honest status

Built for the Credex Web Development Intern Assignment, Round 1. Pricing
checked against official provider pages on 21 Dec 2026
(PRICING_SOURCES.md). Customer conversations, screenshots, demo video,
deployment and the six-day build log are tracked in their own files and
must be completed truthfully before submission — nothing in this repo
claims results that have not happened.
