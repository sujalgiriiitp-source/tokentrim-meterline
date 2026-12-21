# Tests

Run everything with:

```bash
npm install
npm test
```

Vitest, Node environment, no network or API keys required. 12 tests in
2 files. CI runs them on every push to `main`, together with lint,
type-check and build.

## tests/engine.test.ts — cost engine (9 tests)

| Test | What it proves |
|---|---|
| computes current monthly cost from list prices | Hand-checked arithmetic: 100k requests on GPT-6.3 Astra = $3,600/month |
| lever savings sum exactly to total savings (no double-counting) | Routing + downgrade + caching + batch = current − optimized, exactly |
| does not claim caching savings on a model with no published cache price | Mistral Small 4 (cache price unpublished) gets zero caching benefit |
| batch discount never stacks on cached tokens | Fully-cached traffic gains nothing extra from batch |
| frontier-only workloads are never routed or downgraded below tier 4 | Quality floor is respected; top options are all tier 4 |
| already-efficient setups report small savings and the honest verdict | Tiny-model workload yields under $50/month and `already-efficient` |
| applies long-context price multipliers per request | Haiku crossing 100K input tokens bills at 5x |
| Meterline price is exactly 20% below optimized list | Committed-capacity assumption and annualisation are exact |
| never recommends spot capacity with no availability guarantee | Together spot model can be a current model but never a recommendation |

## tests/intake.test.ts — LLM output validation (3 tests)

| Test | What it proves |
|---|---|
| parses schema-valid LLM output into workload lines | Valid JSON maps to catalog models; null fields default and are marked inferred |
| rejects malformed JSON and schema-invalid output | Prose replies, bad enums, negative volumes and shares over 1 all throw, triggering the manual-form fallback |
| matches free-text model hints to catalog models | "Claude Sonnet 5.5" and "gemini helium" resolve correctly; empty hint defaults safely |

## Not yet covered (honest gaps)

- Live LLM extraction quality against a real provider key (needs the
  deployed key; parser/schema behaviour is covered above).
- API route integration tests (rate limits, lead storage) — verified
  manually against a local production build on 21 Dec; automated route
  tests are a 22–23 Dec task in BUILD_LOG.md.
- Lighthouse scores on the deployed URL (must be measured post-deploy:
  Performance ≥85, Accessibility ≥90, Best Practices ≥90).
