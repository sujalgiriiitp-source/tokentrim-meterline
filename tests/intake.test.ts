import { describe, expect, it } from "vitest";
import { matchModel, parseIntakeResponse } from "@/lib/intake";

const valid = JSON.stringify({
  lines: [
    {
      label: "Support chatbot",
      providerHint: "OpenAI",
      modelHint: "GPT-6.3 Astra",
      requestsPerMonth: 200000,
      avgInputTokens: 2500,
      avgOutputTokens: 600,
      taskType: "chat",
      quality: "good-enough",
      cacheableShare: 0.5,
      batchableShare: null,
      inferredFields: ["avgInputTokens"],
    },
  ],
});

describe("intake validation", () => {
  it("parses schema-valid LLM output into workload lines", () => {
    const lines = parseIntakeResponse(valid);
    expect(lines).toHaveLength(1);
    expect(lines[0].modelId).toBe("gpt-6.3-astra");
    expect(lines[0].requestsPerMonth).toBe(200000);
    // Null batchableShare is defaulted and marked inferred for user review.
    expect(lines[0].batchableShare).toBe(0);
    expect(lines[0].inferredFields).toContain("batchableShare");
    expect(lines[0].inferredFields).toContain("avgInputTokens");
  });

  it("rejects malformed JSON and out-of-range output, coerces unknown enums", () => {
    expect(() => parseIntakeResponse("sorry, I cannot help")).toThrow();
    // Free models sometimes invent enum values; those fall back to safe
    // defaults instead of failing the whole intake.
    const coerced = parseIntakeResponse(
      JSON.stringify({
        lines: [{ label: "x", taskType: "banana", quality: "good-enough" }],
      }),
    );
    expect(coerced).toHaveLength(1);
    expect(coerced[0].taskType).toBe("chat");
    expect(() =>
      parseIntakeResponse(
        JSON.stringify({
          lines: [
            {
              label: "x",
              providerHint: null,
              modelHint: null,
              requestsPerMonth: -5,
              avgInputTokens: null,
              avgOutputTokens: null,
              taskType: "chat",
              quality: "good-enough",
              cacheableShare: 2,
              batchableShare: null,
              inferredFields: [],
            },
          ],
        }),
      ),
    ).toThrow();
  });

  it("matches free-text model hints to catalog models", () => {
    expect(matchModel("Anthropic", "Claude Sonnet 5.5")).toBe("claude-sonnet-5-5");
    expect(matchModel(null, "gemini helium")).toBe("gemini-helium");
    expect(matchModel(null, null)).toBe("gpt-6.2-sol");
  });
});
