import { describe, expect, it } from "vitest";
import {
  analyzeLine,
  analyzeWorkload,
  minTier,
  monthlyCost,
} from "@/lib/engine";
import { MODEL_BY_ID } from "@/lib/models";
import type { WorkloadLine } from "@/lib/schema";

function line(partial: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "test-line",
    label: "Test workload",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    quality: "good-enough",
    cacheableShare: 0.5,
    batchableShare: 0.4,
    alreadyUsingCacheBatch: false,
    ...partial,
  };
}

describe("cost engine", () => {
  it("computes current monthly cost from list prices", () => {
    const model = MODEL_BY_ID.get("gpt-6.3-astra")!;
    // 100k * (2000 in @ $8/1M + 500 out @ $40/1M) = 100k * (0.016 + 0.02)
    const cost = monthlyCost(
      model,
      {
        requestsPerMonth: 100_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        cacheableShare: 0,
        batchableShare: 0,
      },
      { applyCache: false, applyBatch: false },
    );
    expect(cost).toBeCloseTo(3_600, 6);
  });

  it("lever savings sum exactly to total savings (no double-counting)", () => {
    const result = analyzeLine(line());
    const leverTotal =
      result.leverSavings.routing +
      result.leverSavings.downgrade +
      result.leverSavings.caching +
      result.leverSavings.batch;
    expect(leverTotal).toBeCloseTo(result.savings, 6);
    expect(result.currentCost - result.optimizedCost).toBeCloseTo(result.savings, 6);
    expect(result.optimizedCost).toBeGreaterThan(0);
  });

  it("does not claim caching savings on a model with no published cache price", () => {
    const model = MODEL_BY_ID.get("mistral-small-2603")!;
    expect(model.cacheReadPer1M).toBeNull();
    const volume = {
      requestsPerMonth: 50_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      cacheableShare: 0.9,
      batchableShare: 0,
    };
    const withCache = monthlyCost(model, volume, { applyCache: true, applyBatch: false });
    const without = monthlyCost(model, volume, { applyCache: false, applyBatch: false });
    expect(withCache).toBeCloseTo(without, 9);
  });

  it("batch discount never stacks on cached tokens", () => {
    const model = MODEL_BY_ID.get("claude-sonnet-5-5")!;
    const volume = {
      requestsPerMonth: 10_000,
      avgInputTokens: 10_000,
      avgOutputTokens: 0,
      cacheableShare: 1,
      batchableShare: 1,
    };
    const cacheOnly = monthlyCost(model, volume, { applyCache: true, applyBatch: false });
    const cacheAndBatch = monthlyCost(model, volume, { applyCache: true, applyBatch: true });
    // All input is cached, so batch has nothing left to discount.
    expect(cacheAndBatch).toBeCloseTo(cacheOnly, 9);
  });

  it("frontier-only workloads are never routed or downgraded below tier 4", () => {
    const result = analyzeLine(line({ quality: "frontier", taskType: "agentic" }));
    expect(result.leverSavings.routing).toBe(0);
    expect(result.easyShare).toBe(0);
    for (const option of result.topOptions) expect(option.tier).toBe(4);
    expect(minTier("agentic", "frontier")).toBe(4);
  });

  it("already-efficient setups report small savings and the honest verdict", () => {
    const report = analyzeWorkload([
      line({
        modelId: "ministral-3b-2512",
        requestsPerMonth: 5_000,
        avgInputTokens: 500,
        avgOutputTokens: 100,
        taskType: "classification",
        quality: "cheapest",
        cacheableShare: 0,
        batchableShare: 0,
      }),
    ]);
    expect(report.monthlySavings).toBeLessThan(50);
    expect(report.verdict).toBe("already-efficient");
  });

  it("applies long-context price multipliers per request", () => {
    const haiku = MODEL_BY_ID.get("claude-haiku-5-5")!;
    const base = {
      requestsPerMonth: 1_000,
      avgOutputTokens: 0,
      cacheableShare: 0,
      batchableShare: 0,
    };
    const short = monthlyCost(
      haiku,
      { ...base, avgInputTokens: 100_000 },
      { applyCache: false, applyBatch: false },
    );
    const long = monthlyCost(
      haiku,
      { ...base, avgInputTokens: 100_001 },
      { applyCache: false, applyBatch: false },
    );
    // Crossing 100K input tokens multiplies Haiku list prices by 5.
    expect(long / short).toBeGreaterThan(4.9);
  });

  it("never recommends spot capacity with no availability guarantee", () => {
    const result = analyzeLine(line({ quality: "cheapest", taskType: "classification" }));
    expect(result.recommendedModelName).not.toContain("Spot");
    expect(result.routedModelName ?? "").not.toContain("Spot");
    for (const option of result.topOptions) {
      expect(option.modelName).not.toContain("Spot");
    }
  });

  it("Meterline price is exactly 20% below optimized list", () => {
    const report = analyzeWorkload([line()]);
    expect(report.meterlineMonthly).toBeCloseTo(report.optimizedMonthly * 0.8, 6);
    expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12, 6);
  });
});
