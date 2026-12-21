# Retro

_Draft written from 21 Dec evidence. Candidate: edit into your own words,
confirm the self-ratings, and update the prompt-evolution section after
live intake testing. Each answer must stay within 150–400 words._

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
Parser tests cover malformed JSON, bad enums and out-of-range shares.
Honest gap: live extraction quality against a real model key is not tested
yet, so I do not yet have a real user input that broke the prompt. That
test, and updating this section with the actual breaking input and fix,
is scheduled before submission rather than invented here.

## 4. AI coding tools: use, limits, and an error caught

I used Muse (Meta's personal AI agent) heavily on 21 Dec: reading the
brief, researching official pricing pages, drafting the Next.js app, the
cost engine, tests and documentation, with me directing scope and
reviewing output. I did not trust it for: pricing numbers without an
official source URL and checked date, customer conversations (which must
be real people), build-log hours, or any claim about deployment that had
not been verified by running the thing. One concrete AI error I caught:
the first OG image implementation mixed JSX expressions with literal text
and the renderer threw at request time while the build stayed green —
caught only by actually fetching the image endpoint. A subtler one: early
catalog drafts treated DeepSeek as if it had a batch API; official docs
show off-peak pricing instead, and the engine now models it that way.
My rule for the remaining days: AI drafts, I verify against sources and
running code, and anything personal (conversations, ratings, hours) is
mine to write.

## 5. Self-ratings (1–10)

_[Candidate: confirm or change each number and keep one sentence of
reasoning per rating.]_

- **Discipline: 6/10** — 21 Dec shipped a working MVP, but the six-day
  rhythm (daily commits, conversations, deployment) is still unproven.
- **Code quality: 7/10** — typed boundaries, a tested pure engine and
  green CI, with known gaps in route integration tests.
- **Design sense: 6/10** — clean, accessible results page, but no real
  user has seen it yet and screenshots are pending.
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
