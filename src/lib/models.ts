/**
 * Model catalog. Every price is USD per 1M tokens, checked against the
 * provider's official pricing page on 2026-12-21. See PRICING_SOURCES.md.
 *
 * cacheReadPer1M = null means "no verified published cache price" — the
 * engine claims NO caching savings for that model rather than guessing.
 * batchDiscount = 0 means no verified batch/off-peak discount is claimed.
 */
export type ProviderGroup =
  | "OpenAI"
  | "Anthropic"
  | "Google Gemini"
  | "Mistral"
  | "DeepSeek"
  | "Open-weight (Together)";

export interface ModelInfo {
  id: string;
  name: string;
  provider: ProviderGroup;
  /** flagship | mid | smallest — position inside its provider group */
  slot: "flagship" | "mid" | "smallest";
  /** Quality tier 1 (tiny) .. 4 (frontier). See MODEL_TIERS.md. */
  tier: 1 | 2 | 3 | 4;
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M: number | null;
  /** Shortest-TTL cache write price, if published. Amortised in the engine. */
  cacheWritePer1M: number | null;
  /** 0.5 = batch traffic costs half of list. */
  batchDiscount: number;
  /** Per-request input-token threshold above which list prices change. */
  longContext?: { thresholdTokens: number; inputMultiplier: number; outputMultiplier: number };
  note: string;
  /**
   * False for models that may be a user's current model but should never be
   * recommended (e.g. spot capacity with no availability guarantee).
   */
  recommendable?: boolean;
}

export const MODELS: ModelInfo[] = [
  // ---- OpenAI (developers.openai.com/api/docs/pricing) ----
  { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", provider: "OpenAI", slot: "flagship", tier: 4, inputPer1M: 8, outputPer1M: 40, cacheReadPer1M: 0.4, cacheWritePer1M: 10, batchDiscount: 0.5, longContext: { thresholdTokens: 272_000, inputMultiplier: 2, outputMultiplier: 1.5 }, note: "Frontier flagship." },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", provider: "OpenAI", slot: "mid", tier: 3, inputPer1M: 2, outputPer1M: 10, cacheReadPer1M: 0.1, cacheWritePer1M: 2.5, batchDiscount: 0.5, longContext: { thresholdTokens: 272_000, inputMultiplier: 2, outputMultiplier: 1.5 }, note: "Everyday price/performance tier." },
  { id: "gpt-6-luna", name: "GPT-6 Luna", provider: "OpenAI", slot: "smallest", tier: 2, inputPer1M: 0.1, outputPer1M: 0.5, cacheReadPer1M: 0.01, cacheWritePer1M: 0.125, batchDiscount: 0.5, longContext: { thresholdTokens: 272_000, inputMultiplier: 2, outputMultiplier: 1.5 }, note: "Most efficient OpenAI model; strong for extraction and routing." },

  // ---- Anthropic (platform.claude.com/docs/en/about-claude/pricing) ----
  { id: "claude-fable-5-2", name: "Claude Fable 5.2", provider: "Anthropic", slot: "flagship", tier: 4, inputPer1M: 8, outputPer1M: 40, cacheReadPer1M: 0.2, cacheWritePer1M: 10, batchDiscount: 0.5, note: "Step-up frontier model, full 1M context at list price." },
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", provider: "Anthropic", slot: "mid", tier: 3, inputPer1M: 2, outputPer1M: 10, cacheReadPer1M: 0.1, cacheWritePer1M: 2.5, batchDiscount: 0.5, note: "Balanced mid-tier; cache multipliers stack with Batch." },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", provider: "Anthropic", slot: "smallest", tier: 2, inputPer1M: 0.1, outputPer1M: 0.5, cacheReadPer1M: 0.01, cacheWritePer1M: 0.125, batchDiscount: 0.5, longContext: { thresholdTokens: 100_000, inputMultiplier: 5, outputMultiplier: 5 }, note: "Small/fast tier. Prompts over 100K tokens bill at 5x — modelled." },

  // ---- Google Gemini (ai.google.dev/gemini-api/docs/pricing) ----
  { id: "gemini-4-carbon", name: "Gemini Carbon", provider: "Google Gemini", slot: "flagship", tier: 4, inputPer1M: 4, outputPer1M: 20, cacheReadPer1M: 0.2, cacheWritePer1M: null, batchDiscount: 0.5, note: "Most capable Gemini reasoning model; implicit caching only." },
  { id: "gemini-helium", name: "Gemini Helium", provider: "Google Gemini", slot: "mid", tier: 3, inputPer1M: 1.5, outputPer1M: 7.5, cacheReadPer1M: 0.075, cacheWritePer1M: null, batchDiscount: 0.5, note: "High-volume efficiency tier below Carbon." },
  { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite", provider: "Google Gemini", slot: "smallest", tier: 2, inputPer1M: 0.3, outputPer1M: 2.5, cacheReadPer1M: 0.03, cacheWritePer1M: null, batchDiscount: 0.5, note: "Smallest Gemini tier. Cache storage ($1/1M/hr) excluded — see PRICING_SOURCES.md." },

  // ---- Mistral (docs.mistral.ai/inference/pricing) ----
  { id: "mistral-large-4-0", name: "Mistral Large 4", provider: "Mistral", slot: "flagship", tier: 3, inputPer1M: 0.7, outputPer1M: 2.1, cacheReadPer1M: 0.07, cacheWritePer1M: null, batchDiscount: 0.5, note: "Flagship value pick: near-frontier tasks at a fraction of frontier price." },
  { id: "mistral-small-2603", name: "Mistral Small 4", provider: "Mistral", slot: "mid", tier: 2, inputPer1M: 0.15, outputPer1M: 0.6, cacheReadPer1M: null, cacheWritePer1M: null, batchDiscount: 0.5, note: "Cache price not published ('-' on pricing page) — no cache savings claimed." },
  { id: "ministral-3b-2512", name: "Ministral 3 (3B)", provider: "Mistral", slot: "smallest", tier: 1, inputPer1M: 0.1, outputPer1M: 0.1, cacheReadPer1M: null, cacheWritePer1M: null, batchDiscount: 0.5, note: "Tiny model for classification/tagging. No cache price published." },

  // ---- DeepSeek (api-docs.deepseek.com/quick_start/pricing) ----
  // DeepSeek sells only two first-party API models; the third row is the same
  // Flash checkpoint on Together spot capacity, labelled as such.
  { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", provider: "DeepSeek", slot: "flagship", tier: 3, inputPer1M: 1.32, outputPer1M: 3.96, cacheReadPer1M: 0.044, cacheWritePer1M: null, batchDiscount: 0.5, note: "Peak list price. 'Batch' lever = off-peak scheduling (50% off-peak, no batch API)." },
  { id: "deepseek-flash", name: "DeepSeek V4.1 Flash", provider: "DeepSeek", slot: "mid", tier: 2, inputPer1M: 0.3, outputPer1M: 1.2, cacheReadPer1M: 0.006, cacheWritePer1M: null, batchDiscount: 0.5, note: "Peak list price; automatic prefix cache at ~2% of miss price." },
  { id: "deepseek-flash-spot-together", name: "DeepSeek Flash 1214 Spot (Together)", provider: "DeepSeek", slot: "smallest", tier: 2, inputPer1M: 0.06, outputPer1M: 0.24, cacheReadPer1M: null, cacheWritePer1M: null, batchDiscount: 0, recommendable: false, note: "Spot capacity via Together: cheapest, but availability is not guaranteed, so it is never recommended." },

  // ---- Open-weight hosted on Together (docs.together.ai/docs/serverless/models) ----
  { id: "meta-models/Muse-Spark-Open-816B-A42B", name: "Muse Spark Open 816B (Together)", provider: "Open-weight (Together)", slot: "flagship", tier: 4, inputPer1M: 1.25, outputPer1M: 4.25, cacheReadPer1M: 0.15, cacheWritePer1M: null, batchDiscount: 0, note: "Open-weight frontier-scale model. Together batch discount not verified for chat — none claimed." },
  { id: "meta-models/Muse-Glimmer-30B", name: "Muse Glimmer 30B (Together)", provider: "Open-weight (Together)", slot: "mid", tier: 2, inputPer1M: 0.35, outputPer1M: 1.5, cacheReadPer1M: 0.04, cacheWritePer1M: null, batchDiscount: 0, note: "Open-weight mid tier." },
  { id: "Qwen/Qwen3.5-9B", name: "Qwen3.5 9B (Together)", provider: "Open-weight (Together)", slot: "smallest", tier: 1, inputPer1M: 0.17, outputPer1M: 0.25, cacheReadPer1M: null, cacheWritePer1M: null, batchDiscount: 0, note: "Small open-weight model; no cached-input price listed." },
];

export const MODEL_BY_ID = new Map(MODELS.map((m) => [m.id, m]));

export const PROVIDERS: ProviderGroup[] = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "Mistral",
  "DeepSeek",
  "Open-weight (Together)",
];

export function modelsForProvider(provider: ProviderGroup): ModelInfo[] {
  return MODELS.filter((m) => m.provider === provider);
}
