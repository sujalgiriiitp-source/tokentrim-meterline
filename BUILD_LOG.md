# Build Log

Assignment received 18 December 2026; deadline 24 December 2026, 11:59 PM
IST (release date + 6 days). One entry per day for all six days
(19–24 December), in the exact required format. Compare with `git log`.

## Day 1 — 2026-12-19

- **Hours worked:** _[Candidate: confirm your real hours — research/reading only, no code.]_
- **Shipped today:** No code. Read the assignment brief and researched the problem space — what an LLM cost optimizer needs to cover (model pricing, caching, batch pricing, routing) and how similar tools present savings.
- **Learned:** The assignment is judged as much on entrepreneurial thinking, documentation and discipline as on code, so the 14 markdown files and daily build log need planning from the start, not at the end.
- **Stuck on:** Deciding the product angle and stack before writing any code.
- **Tomorrow:** Continue research; look at provider pricing pages and existing cost-calculator tools.

## Day 2 — 2026-12-20

- **Hours worked:** _[Candidate: confirm your real hours — research/reading only, no code.]_
- **Shipped today:** No code. Continued research — went through provider/model options and the required deliverables (shareable report, lead capture, abuse protection, Lighthouse minimums) to scope the build.
- **Learned:** Pricing and model line-ups change fast, so every price in the engine needs an official source and a checked date, and the catalog has to be easy to update.
- **Stuck on:** Still no build started; the scope (6 MVP features plus 14 documents in 6 days) is large for the remaining time.
- **Tomorrow:** Start building: pricing research with sources, cost engine, and the app.

## Day 3 — 2026-12-21

- **Hours worked:** _[Candidate: fill in your real hours for today before submission. Session started 23:37 IST.]_
- **Shipped today:** Read the full 8-page brief and the submission form. Researched official pricing for OpenAI, Anthropic, Gemini, Mistral, DeepSeek and open-weight models on Together (all checked 21 Dec 2026, recorded in PRICING_SOURCES.md). Built the TokenTrim MVP end to end: multi-line workload form with localStorage persistence, plain-English intake route with schema validation/rate limit/daily spend cap and manual fallback, deterministic cost engine (routing → downgrade → caching → batch, no double-counting), results page with lever chart and top-3 models per line, lead capture, shareable `/r/[id]` reports with dynamic OG image and Twitter tags. 12 automated tests passing; lint, type-check and production build green; verified home, report creation, lead capture and OG image against a local production server. Drafted ARCHITECTURE, PRICING_SOURCES, MODEL_TIERS, PROMPTS, GTM, UNIT_ECONOMICS, METRICS, LANDING_COPY, TESTS and README.
- **Learned:** The brief's suggested open-weight row (Llama on Groq/Together) no longer has public per-token pricing as of Dec 2026 — Groq lists Llama chat as Enterprise/contact-sales and Together's serverless catalog has no Llama chat models. DeepSeek also has only two first-party API models and no batch API (off-peak pricing instead). Both findings changed the catalog design.
- **Stuck on:** No GitHub login, deployment account, Supabase, Resend or LLM key configured yet, so intake email/backend are code-complete but not live. Customer conversations (3 real people) not started — these cannot be faked and need outreach tomorrow.
- **Tomorrow:** Confirm assignment receipt date/deadline. Create public GitHub repo and push the repo. Deploy to Vercel, wire Supabase + Resend + LLM key, test intake live, take screenshots, start customer-conversation outreach.

## Day 4 — 2026-12-22

- **Hours worked:** _[Candidate: fill in your real hours at end of day.]_
- **Shipped today:** Created the public GitHub repo (late 21 Dec, finishing after midnight), pushed the full codebase, uploaded the CI workflow and screenshots, and verified CI run #1 green (lint, type-check, tests, build). Deployed to Vercel (Hobby): https://tokentrim-meterline-ten.vercel.app — live and returning 200. Recorded the honest research-only Days 1–2 in this log.
- **Learned:** The GitHub connector cannot push workflow files (403, missing workflows permission), so `.github/workflows/ci.yml` had to be uploaded through the GitHub web UI. Vercel also required authenticator verification twice during import/deploy.
- **Stuck on:** Supabase, Resend and LLM API keys are not configured yet, so production intake/email/storage are not live. Customer conversations still need 3 real people. Demo video not recorded.
- **Tomorrow:** Wire Supabase + Resend + LLM key into Vercel env vars, test intake and lead email live, run Lighthouse on the deployed URL, retake screenshots from production, record the demo video, and complete the customer conversations.

<!--
Days 5-6 (23-24 Dec): add one entry per day in the same format, on the day.
A day off still gets an entry with 0 hours and a one-line reason.
Do not backfill or invent entries; git history is compared with this log.
-->

## Day 5 — 2026-12-23

- **Hours worked:** _[Candidate: fill in your real hours.]_
- **Shipped today:** Hardened plain-English intake: retry without JSON mode, fallback models, forgiving schema validation for free-tier model output, and support for Gemini's OpenAI-compatible endpoint. Configured Gemini intake in Vercel production env vars (key saved by candidate; base URL/model set to Gemini). Verified env var names/times in Vercel before testing.
- **Learned:** A key saved under a slightly wrong env var name silently disables intake, and free-tier models often return looser JSON than a strict schema expects — validation should coerce safe defaults instead of rejecting the whole extraction.
- **Stuck on:** Customer conversations still need 3 real people; Supabase/Resend, demo video link, and final submission remain.
- **Tomorrow:** Final checks (Lighthouse, screenshots, CI), complete remaining docs honestly, and submit before the 24 Dec 11:59 PM IST deadline.

## Day 6 — 2026-12-24

- **Hours worked:** _[Candidate: fill in your real hours.]_
- **Shipped today:** Premium README with fresh screenshots from the
  redesigned site, demo video (2m22s) uploaded with a public link in the
  README, RETRO updated with live intake-testing evidence, final
  submission checks and Google Form submission.
- **Learned:** A demo video is part of the product — the first render
  had a robotic voice and weak visuals and had to be remade with a
  natural voice and real site screenshots before it was shareable.
- **Stuck on:** Customer conversation notes and exact build-log hours
  are the last personal inputs; production storage/email (Supabase,
  Resend) remain implemented but not live-configured.
- **Tomorrow:** Assignment submitted; watch for the confirmation email
  and prepare to explain the engine, intake fallback and honest
  limitations in an interview.
