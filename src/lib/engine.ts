import { MODELS, MODEL_BY_ID, type ModelInfo } from "./models";
import type { QualityLevel, TaskType, WorkloadLine } from "./schema";

/**
 * Deterministic cost engine. No LLM anywhere near the math.
 *
 * Lever order (and why): routing first (split easy traffic off), then
 * downgrade what remains, then caching on the FINAL model mix, then batch
 * on what is left. Caching is never claimed on a model being replaced, and
 * batch discount is never applied to already-discounted cached tokens, so
 * levers cannot double-count. Each step's saving is measured against the
 * previous step, and the four savings sum exactly to current - optimized.
 */

/** Assumed reuses of one cache write before it expires. See MODEL_TIERS.md. */
export const CACHE_REUSES = 20;
/** Meterline committed-capacity assumption, per the brief. */
export const METERLINE_DISCOUNT = 0.2;

/**
 * Share of requests assumed "easy" enough to route to a small model.
 * Classification/extraction is mostly pattern work; agentic/code traffic
 * fails expensively, so we route little of it. Stated in the UI.
 */
export const EASY_SHARE: Record<TaskType, number> = {
  classification: 0.8,
  summarisation: 0.6,
  chat: 0.5,
  rag: 0.5,
  code: 0.3,
  agentic: 0.2,
};

/** Minimum quality tier a model needs for this task + quality requirement. */
export function minTier(task: TaskType, quality: QualityLevel): number {
  if (quality === "frontier") return 4;
  if (quality === "good-enough") {
    return task === "code" || task === "agentic" ? 3 : 2;
  }
  // cheapest that works — still keep a floor where failure is costly
  return task === "code" || task === "agentic" || task === "rag" ? 2 : 1;
}

interface Prices {
  input: number;
  output: number;
  cacheRead: number | null;
}

export function effectivePrices(model: ModelInfo, avgInputTokens: number): Prices {
  let input = model.inputPer1M;
  let output = model.outputPer1M;
  let cacheRead = model.cacheReadPer1M;
  const lc = model.longContext;
  if (lc && avgInputTokens > lc.thresholdTokens) {
    input *= lc.inputMultiplier;
    output *= lc.outputMultiplier;
    if (cacheRead !== null) cacheRead *= lc.inputMultiplier;
  }
  return { input, output, cacheRead };
}

export interface Volume {
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  cacheableShare: number;
  batchableShare: number;
}

/**
 * Monthly cost of serving `volume` on `model`.
 * Cached tokens bill at cache-read price plus the write price amortised
 * over CACHE_REUSES reads (capped at list input price, so caching can
 * never make a line more expensive). Batch discount applies only to
 * uncached input + output — never stacked on cached tokens.
 */
export function monthlyCost(
  model: ModelInfo,
  volume: Volume,
  opts: { applyCache: boolean; applyBatch: boolean },
): number {
  const prices = effectivePrices(model, volume.avgInputTokens);
  const inputTokens = volume.requestsPerMonth * volume.avgInputTokens;
  const outputTokens = volume.requestsPerMonth * volume.avgOutputTokens;

  let cachedTokens = 0;
  let cachedCost = 0;
  if (opts.applyCache && prices.cacheRead !== null && volume.cacheableShare > 0) {
    cachedTokens = inputTokens * volume.cacheableShare;
    const writeAmortised =
      model.cacheWritePer1M !== null ? model.cacheWritePer1M / CACHE_REUSES : 0;
    const effectiveCachePrice = Math.min(prices.input, prices.cacheRead + writeAmortised);
    cachedCost = (cachedTokens / 1_000_000) * effectiveCachePrice;
  }

  const uncachedInputCost = ((inputTokens - cachedTokens) / 1_000_000) * prices.input;
  const outputCost = (outputTokens / 1_000_000) * prices.output;

  let nonCached = uncachedInputCost + outputCost;
  if (opts.applyBatch && volume.batchableShare > 0 && model.batchDiscount > 0) {
    nonCached *= 1 - volume.batchableShare * model.batchDiscount;
  }
  return nonCached + cachedCost;
}

function scaleVolume(volume: Volume, share: number): Volume {
  return { ...volume, requestsPerMonth: volume.requestsPerMonth * share };
}

function cheapestModel(
  volume: Volume,
  minTierRequired: number,
  opts: { applyCache: boolean; applyBatch: boolean },
): { model: ModelInfo; cost: number } {
  let best: { model: ModelInfo; cost: number } | null = null;
  for (const model of MODELS) {
    if (model.tier < minTierRequired) continue;
    if (model.recommendable === false) continue;
    const cost = monthlyCost(model, volume, opts);
    if (best === null || cost < best.cost) best = { model, cost };
  }
  // MODELS always contains tier-4 models, so best is never null.
  return best as { model: ModelInfo; cost: number };
}

export interface ModelOption {
  modelId: string;
  modelName: string;
  provider: string;
  tier: number;
  monthlyCost: number;
  tradeoff: string;
}

export interface LineResult {
  lineId: string;
  label: string;
  currentModelName: string;
  currentCost: number;
  optimizedCost: number;
  meterlineCost: number;
  savings: number;
  leverSavings: { routing: number; downgrade: number; caching: number; batch: number };
  easyShare: number;
  routedModelName: string | null;
  recommendedModelName: string;
  recommendation: string;
  topOptions: ModelOption[];
}

export interface Report {
  lines: LineResult[];
  currentMonthly: number;
  optimizedMonthly: number;
  meterlineMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  leverSavings: { routing: number; downgrade: number; caching: number; batch: number };
  verdict: "big-savings" | "some-savings" | "already-efficient";
}

function tradeoffText(option: ModelInfo, current: ModelInfo): string {
  if (option.id === current.id) return "Your current model — no migration risk.";
  if (option.tier >= current.tier)
    return "Same or higher quality tier; validate output format on your prompts.";
  if (option.tier === current.tier - 1)
    return "One tier down: usually fine, but spot-check hard cases before switching.";
  return "Much smaller model: best for simple, well-specified requests only.";
}

export function analyzeLine(line: WorkloadLine): LineResult {
  const current = MODEL_BY_ID.get(line.modelId);
  if (!current) throw new Error(`Unknown model: ${line.modelId}`);
  const volume: Volume = {
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    cacheableShare: line.cacheableShare,
    batchableShare: line.batchableShare,
  };
  const noLevers = { applyCache: false, applyBatch: false };
  const already = line.alreadyUsingCacheBatch ?? false;

  const currentCost = monthlyCost(current, volume, {
    applyCache: already,
    applyBatch: already,
  });

  // Step 1 — routing: easy share to the cheapest model one tier below the
  // quality floor (never for frontier-only workloads).
  const floor = minTier(line.taskType, line.quality);
  let easyShare = line.quality === "frontier" ? 0 : EASY_SHARE[line.taskType];
  let routedModel: ModelInfo | null = null;
  let afterRouting = currentCost;
  if (easyShare > 0 && line.requestsPerMonth > 0) {
    const easyVolume = scaleVolume(volume, easyShare);
    // Tiny tier-1 models only get routed classification/summarisation
    // traffic; easy chat/RAG/code still needs a tier-2 floor.
    const easyFloor =
      line.taskType === "classification" || line.taskType === "summarisation"
        ? Math.max(1, floor - 1)
        : Math.max(2, floor - 1);
    const easy = cheapestModel(easyVolume, easyFloor, noLevers);
    const easyOnCurrent = monthlyCost(current, easyVolume, noLevers);
    if (easy.model.id !== current.id && easy.cost < easyOnCurrent) {
      routedModel = easy.model;
      afterRouting =
        monthlyCost(current, scaleVolume(volume, 1 - easyShare), noLevers) + easy.cost;
    } else {
      easyShare = 0;
    }
  } else {
    easyShare = 0;
  }
  // If they already cache/batch, routing/downgrade savings are measured
  // against that lower baseline; keep the waterfall monotonic.
  afterRouting = Math.min(afterRouting, currentCost);
  if (afterRouting === currentCost) {
    // No routing benefit once existing levers are counted.
    easyShare = 0;
    routedModel = null;
  }

  // Step 2 — downgrade the remaining (hard) share.
  const hardShare = 1 - easyShare;
  const hardVolume = scaleVolume(volume, hardShare);
  const downgrade = cheapestModel(hardVolume, floor, noLevers);
  const hardOnCurrent = monthlyCost(current, hardVolume, noLevers);
  const recommended =
    downgrade.cost < hardOnCurrent ? downgrade.model : current;
  const easyCostNoLevers = routedModel
    ? monthlyCost(routedModel, scaleVolume(volume, easyShare), noLevers)
    : 0;
  let afterDowngrade =
    easyCostNoLevers +
    (recommended.id === current.id ? hardOnCurrent : downgrade.cost);
  afterDowngrade = Math.min(afterDowngrade, afterRouting);

  // Step 3 — caching on the final model mix.
  const mixCost = (applyCache: boolean, applyBatch: boolean) =>
    (routedModel
      ? monthlyCost(routedModel, scaleVolume(volume, easyShare), { applyCache, applyBatch })
      : 0) +
    monthlyCost(recommended, hardVolume, { applyCache, applyBatch });
  const afterCaching = Math.min(mixCost(true, false), afterDowngrade);

  // Step 4 — batch on what remains.
  const optimizedCost = Math.min(mixCost(true, true), afterCaching);

  const leverSavings = {
    routing: Math.max(0, currentCost - afterRouting),
    downgrade: Math.max(0, afterRouting - afterDowngrade),
    caching: Math.max(0, afterDowngrade - afterCaching),
    batch: Math.max(0, afterCaching - optimizedCost),
  };
  const savings = Math.max(0, currentCost - optimizedCost);

  const topOptions: ModelOption[] = MODELS.filter(
    (m) => m.tier >= floor && m.recommendable !== false,
  )
    .map((m) => ({
      modelId: m.id,
      modelName: m.name,
      provider: m.provider,
      tier: m.tier,
      monthlyCost: monthlyCost(m, volume, { applyCache: true, applyBatch: true }),
      tradeoff: tradeoffText(m, current),
    }))
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3);

  const parts: string[] = [];
  if (routedModel)
    parts.push(
      `route the easiest ${Math.round(easyShare * 100)}% to ${routedModel.name}`,
    );
  if (recommended.id !== current.id)
    parts.push(`move the rest to ${recommended.name}`);
  if (leverSavings.caching > 0.005) parts.push("turn on prompt caching for the repeated prefix");
  if (leverSavings.batch > 0.005) parts.push("send delay-tolerant traffic via batch/off-peak");
  const recommendation =
    parts.length > 0
      ? `Recommended: ${parts.join(", ")}.`
      : "Already efficient — no lever we can verify beats your current setup.";

  return {
    lineId: line.id,
    label: line.label,
    currentModelName: current.name,
    currentCost,
    optimizedCost,
    meterlineCost: optimizedCost * (1 - METERLINE_DISCOUNT),
    savings,
    leverSavings,
    easyShare,
    routedModelName: routedModel?.name ?? null,
    recommendedModelName: recommended.name,
    recommendation,
    topOptions,
  };
}

export function analyzeWorkload(lines: WorkloadLine[]): Report {
  const results = lines.map(analyzeLine);
  const sum = (pick: (r: LineResult) => number) =>
    results.reduce((acc, r) => acc + pick(r), 0);
  const currentMonthly = sum((r) => r.currentCost);
  const optimizedMonthly = sum((r) => r.optimizedCost);
  const monthlySavings = Math.max(0, currentMonthly - optimizedMonthly);
  return {
    lines: results,
    currentMonthly,
    optimizedMonthly,
    meterlineMonthly: optimizedMonthly * (1 - METERLINE_DISCOUNT),
    monthlySavings,
    annualSavings: monthlySavings * 12,
    leverSavings: {
      routing: sum((r) => r.leverSavings.routing),
      downgrade: sum((r) => r.leverSavings.downgrade),
      caching: sum((r) => r.leverSavings.caching),
      batch: sum((r) => r.leverSavings.batch),
    },
    verdict:
      monthlySavings > 1000
        ? "big-savings"
        : monthlySavings >= 50
          ? "some-savings"
          : "already-efficient",
  };
}

export function formatUSD(value: number): string {
  if (value >= 1000)
    return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (value >= 10) return `$${value.toFixed(0)}`;
  return `$${value.toFixed(2)}`;
}
