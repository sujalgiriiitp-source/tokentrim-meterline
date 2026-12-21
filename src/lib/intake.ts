import { MODELS } from "./models";
import {
  intakeResultSchema,
  type IntakeLine,
  type WorkloadLine,
} from "./schema";

/**
 * Plain-English intake. The LLM only extracts structured fields; every
 * value is schema-validated and mapped to the catalog in code, shown to
 * the user for review, and never used for cost math directly.
 * Full prompt + rationale: PROMPTS.md (keep in sync).
 */
export const INTAKE_SYSTEM_PROMPT = `You extract LLM workload descriptions into structured JSON for a cost calculator.

Return ONLY a JSON object of this exact shape:
{"lines":[{"label":string,"providerHint":string|null,"modelHint":string|null,"requestsPerMonth":number|null,"avgInputTokens":number|null,"avgOutputTokens":number|null,"taskType":"chat"|"classification"|"summarisation"|"code"|"rag"|"agentic","quality":"frontier"|"good-enough"|"cheapest","cacheableShare":number|null,"batchableShare":number|null,"inferredFields":string[]}]}

Rules:
- One line per distinct workload the user describes (max 6).
- requestsPerMonth: convert rates ("2k/day" -> 60000, "per week" x 4.33, round to integer).
- avgInputTokens / avgOutputTokens: if the user gives words or characters, estimate tokens (roughly 1 token = 0.75 words) and list the field in inferredFields.
- cacheableShare: fraction of input that is a repeated system prompt / shared context, 0..1. Use null if not mentioned.
- batchableShare: fraction of requests that can wait up to 24 hours, 0..1. Use null if not mentioned. Nightly/offline jobs are usually 1.
- quality: "frontier" only if the user says quality is critical/non-negotiable; "cheapest" only if they emphasise cost above all; otherwise "good-enough".
- modelHint: copy the model name exactly as the user wrote it, or null. providerHint likewise.
- Any field you estimated rather than read directly MUST be named in inferredFields.
- Never invent a model, price, or volume the user did not imply. Use null instead.
- Do not calculate costs or savings. Extraction only.`;

const DEFAULTS = {
  requestsPerMonth: 10_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 300,
  cacheableShare: 0.3,
  batchableShare: 0,
};

/** Find the catalog model a free-text hint most plausibly refers to. */
export function matchModel(providerHint: string | null, modelHint: string | null): string {
  const hint = `${providerHint ?? ""} ${modelHint ?? ""}`.toLowerCase().trim();
  if (!hint) return "gpt-6.2-sol";
  const tokens = hint.split(/[^a-z0-9.]+/).filter((t) => t.length > 2);
  let best: { id: string; score: number } | null = null;
  for (const model of MODELS) {
    const haystack = `${model.provider} ${model.name} ${model.id}`.toLowerCase();
    let score = 0;
    for (const token of tokens) if (haystack.includes(token)) score += token.length;
    if (hint.includes(model.id.toLowerCase())) score += 100;
    if (best === null || score > best.score) best = { id: model.id, score };
  }
  return best && best.score > 0 ? best.id : "gpt-6.2-sol";
}

/** Map one validated intake line to an editable workload line. */
export function intakeLineToWorkload(line: IntakeLine, index: number): WorkloadLine {
  const inferred = new Set(line.inferredFields);
  const fill = <K extends keyof typeof DEFAULTS>(key: K, value: number | null): number => {
    if (value === null) {
      inferred.add(key);
      return DEFAULTS[key];
    }
    return value;
  };
  return {
    id: `line-${Date.now()}-${index}`,
    label: line.label,
    modelId: matchModel(line.providerHint, line.modelHint),
    requestsPerMonth: fill("requestsPerMonth", line.requestsPerMonth),
    avgInputTokens: fill("avgInputTokens", line.avgInputTokens),
    avgOutputTokens: fill("avgOutputTokens", line.avgOutputTokens),
    taskType: line.taskType,
    quality: line.quality,
    cacheableShare: fill("cacheableShare", line.cacheableShare),
    batchableShare: fill("batchableShare", line.batchableShare),
    alreadyUsingCacheBatch: false,
    inferredFields: [...inferred],
  };
}

/** Parse + validate raw LLM output. Throws on anything malformed. */
export function parseIntakeResponse(raw: string): WorkloadLine[] {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("Intake model returned no JSON object");
  const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
  const result = intakeResultSchema.parse(parsed);
  return result.lines.map(intakeLineToWorkload);
}
