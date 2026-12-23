# Retro


## 1. Hardest bug

The hardest bug so far was the dynamic Open Graph image failing silently:
the report page rendered, metadata looked correct, but requesting
`/r/[id]/opengraph-image` returned an empty reply. My first suspects were
storage (the report lookup failing inside the image route) and runtime
configuration, because the page and image share `getReport`. I checked the
server log instead of guessing, and the error was from the OG renderer:
a `div` with more than one child node must have explicit flex display.
The offending JSX mixed an expression and literal text, like
`{annual}/year of savings`, which the renderer counts as multiple
children. The fix was to render single template strings. What made it
hard was the failure mode — no HTTP error, just a dropped response — so
curl showed `000` and the page itself gave no clue. The lesson I am
keeping: for generated-media routes, test the asset endpoint directly,
not just the page that references it, and read server logs before forming
theories. I verified the fix by fetching the image and confirming a
1200x630 PNG with the savings figure.

## 2. A decision I reversed

I started out planning to follow the brief's example exactly for the
open-weight row: Llama models hosted on Groq or Together, with flagship,
mid and small tiers. Pricing research reversed that. As of December 2026
Groq lists its Llama chat models as Enterprise/contact-sales with no
public per-token price, and Together's serverless catalog contains no
Llama chat models at all. The Llama prices still circulating in
third-party guides are stale. I had three options: hardcode stale prices,
show contact-sales placeholders that break the calculator, or use
currently priced open-weight models on Together (Muse Spark Open, Muse
Glimmer, Qwen3.5 9B) and document why. I chose the third. What changed my
mind was the brief's own standard: every number needs a source and may be
spot-checked. A familiar model name with an invented price scores worse
than an unfamiliar model with a verifiable one. The same logic made
DeepSeek's third row a labelled Together spot variant, since DeepSeek
only sells two first-party models.

## 3. Intake prompt evolution

The first prompt design asked the LLM to return catalog model IDs
directly. I rejected that before shipping: model names change fast, users
write "Sonnet" or "the big OpenAI one", and a hallucinated ID would either
crash validation or silently pick the wrong model. The shipped prompt asks
for provider/model hints copied from the user's words, and code fuzzy-matches
hints to the catalog, which is unit-testable. A second change was nulls
over guesses: early drafts let the model estimate missing volumes, but a
silently invented volume corrupts the savings figure, so unstated fields
must be null, get visible defaults, and be badged "inferred" for review.
Live testing on 22–23 Dec then broke it in a different way: free-tier
models returned looser JSON than my strict schema (missing fields, float
volumes), so valid extractions were rejected whole. The fix was a
forgiving schema — safe defaults, rounded numbers, enum fallbacks — plus
retries without JSON mode and fallback models. Switching the production
provider to Gemini exposed one more real failure: every request returned
404 because the configured model name no longer existed; surfacing the
provider status in the error message made that diagnosable, and current
model names fixed it. Intake now extracts correctly in production, and
the manual form still works with AI off.

## 4. AI coding tools: use, limits, and an error caught

I used Muse (Meta's personal AI agent) heavily throughout: reading the
brief, researching official pricing pages, drafting the Next.js app, the
cost engine, tests, the interactive redesign and documentation, with me
directing scope, quality bar and reviewing output. I did not trust it for:
pricing numbers without an official source URL and checked date, customer
conversations (which must be real people), build-log hours, or any claim
about deployment that had not been verified by running the thing. Errors
I caught: the first OG image mixed JSX expressions with literal text and
the renderer threw at request time while the build stayed green; early
catalog drafts treated DeepSeek as if it had a batch API, when official
docs show off-peak pricing instead; and the first deployed design was a
plain scroll page that I rejected and had rebuilt as an interactive
workbench with a live simulator and waterfall chart. The intake wiring
also taught me to verify secrets by name and provider usage, not by
"saved" messages — a key under a slightly wrong env var name silently
disabled the feature. My rule stayed: AI drafts, I verify against
sources and running code, and anything personal is mine.

## 5. Self-ratings (1–10)

- **Discipline: 6/10** — shipped and deployed, with commits on 21, 22 and
  23 Dec, but the first two days were research-only and conversations
  started late.
- **Code quality: 7/10** — typed boundaries, a tested pure engine and
  green CI, with known gaps in route integration tests.
- **Design sense: 8/10** — after rejecting the first plain design, the
  shipped site is an interactive workbench (simulator, waterfall,
  command palette) that I inspected live before accepting.
- **Problem-solving: 8/10** — pricing research findings (Llama, DeepSeek)
  were turned into documented design decisions instead of dead ends.
- **Product thinking: 7/10** — honest-savings verdicts and trust-first
  lead capture fit the business, but customer evidence is still missing.
  The strongest product choices so far are refusing to invent savings for
  already-efficient users and asking for email only after results, because
  both protect the trust that the whole lead-generation model depends on.
  The weakest area is validation: GTM, unit economics and metrics are
  reasoned assumptions until three real customer conversations and a
  deployed link test them against actual users.
