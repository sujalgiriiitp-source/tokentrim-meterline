import { z } from "zod";
import { MODEL_BY_ID } from "./models";

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat assistant",
  classification: "Classification / extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG / Q&A over documents",
  agentic: "Agentic / multi-step",
};

export const QUALITY_LEVELS = ["frontier", "good-enough", "cheapest"] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];

export const QUALITY_LABELS: Record<QualityLevel, string> = {
  frontier: "Frontier only — quality is non-negotiable",
  "good-enough": "Good enough — small quality trade-off is fine",
  cheapest: "Cheapest that works",
};

const share = z.number().min(0).max(1);

export const workloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(80),
  modelId: z
    .string()
    .refine((id) => MODEL_BY_ID.has(id), "Unknown model id"),
  requestsPerMonth: z.number().int().min(0).max(1_000_000_000),
  avgInputTokens: z.number().int().min(0).max(2_000_000),
  avgOutputTokens: z.number().int().min(0).max(500_000),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_LEVELS),
  /** Share of input tokens that are a repeated prefix (cacheable). 0..1 */
  cacheableShare: share,
  /** Share of requests that can wait up to 24h (batchable). 0..1 */
  batchableShare: share,
  /** True if they already use prompt caching + batch on the current model. */
  alreadyUsingCacheBatch: z.boolean().optional().default(false),
  /** Fields the intake LLM inferred rather than the user stating. UI only. */
  inferredFields: z.array(z.string()).max(12).optional(),
});
export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export const workloadSchema = z.object({
  lines: z.array(workloadLineSchema).min(1).max(10),
});
export type Workload = z.infer<typeof workloadSchema>;

/**
 * What the plain-English intake LLM must return. Deliberately looser than
 * WorkloadLine (no id, model may be named in words) — code maps and
 * validates it into real workload lines; the LLM never does cost math.
 */
const intakeNumber = (max: number) =>
  z
    .number()
    .min(0)
    .max(max)
    .transform((value) => Math.round(value))
    .nullable()
    .optional()
    .default(null);

export const intakeLineSchema = z.object({
  label: z.string().min(1).max(80).catch("Workload"),
  providerHint: z.string().max(40).nullable().optional().default(null),
  modelHint: z.string().max(80).nullable().optional().default(null),
  requestsPerMonth: intakeNumber(1_000_000_000),
  avgInputTokens: intakeNumber(2_000_000),
  avgOutputTokens: intakeNumber(500_000),
  taskType: z.enum(TASK_TYPES).catch("chat"),
  quality: z.enum(QUALITY_LEVELS).catch("good-enough"),
  cacheableShare: share.nullable().optional().default(null),
  batchableShare: share.nullable().optional().default(null),
  inferredFields: z.array(z.string().max(40)).max(12).optional().default([]),
});
export type IntakeLine = z.infer<typeof intakeLineSchema>;

export const intakeResultSchema = z.object({
  lines: z.array(intakeLineSchema).min(1).max(6),
});
export type IntakeResult = z.infer<typeof intakeResultSchema>;

export const leadSchema = z.object({
  email: z.string().email().max(254),
  company: z.string().max(120).optional().default(""),
  role: z.string().max(80).optional().default(""),
  spendBand: z
    .enum(["under-500", "500-5000", "5000-25000", "25000-plus", "unknown"])
    .optional()
    .default("unknown"),
  reportId: z.string().max(64).optional(),
  intent: z.enum(["report", "call", "price-alerts"]).default("report"),
});
export type Lead = z.infer<typeof leadSchema>;
