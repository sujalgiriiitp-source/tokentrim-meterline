import { NextResponse } from "next/server";
import { INTAKE_SYSTEM_PROMPT, parseIntakeResponse } from "@/lib/intake";
import { clientIp, rateLimit, reserveLlmSpend } from "@/lib/ratelimit";

export const runtime = "nodejs";

const MAX_INPUT_CHARS = 2_000;
const MAX_OUTPUT_TOKENS = 900;
/**
 * Worst-case cost of one intake call, reserved against the daily cap
 * before calling: ~2,500 input tokens (prompt + user text) and 900 output
 * tokens on a small model. Deliberately over-estimated.
 */
const ESTIMATED_CALL_USD = 0.01;

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limit = rateLimit(`intake:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many intake requests from this connection. Please use the manual form, or try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let text = "";
  try {
    const body = (await request.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (text.length < 10) {
    return NextResponse.json(
      { error: "Describe your workload in a sentence or two first." },
      { status: 400 },
    );
  }
  if (text.length > MAX_INPUT_CHARS) {
    return NextResponse.json(
      { error: `Please keep the description under ${MAX_INPUT_CHARS} characters.` },
      { status: 400 },
    );
  }

  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI intake is not configured on this deployment. The manual form below works fully without it." },
      { status: 503 },
    );
  }
  if (!reserveLlmSpend(ESTIMATED_CALL_USD)) {
    return NextResponse.json(
      { error: "Today's AI intake budget is used up, so intake is paused until tomorrow. The manual form below works fully without it." },
      { status: 503 },
    );
  }

  const configuredBase = process.env.LLM_BASE_URL ?? "";
  const baseUrl = (
    configuredBase.startsWith("http")
      ? configuredBase
      : "https://openrouter.ai/api/v1"
  ).replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "gpt-6-luna";

  // Some free-tier models reject response_format or are rate-limited, so
  // retry once without it and once on a fallback model before giving up.
  const attempts: Array<{ model: string; jsonMode: boolean }> =
    baseUrl.includes("openrouter")
      ? [
          { model: "liquid/lfm-3-1.7b:free", jsonMode: false },
          { model: "google/gemma-4-26b-a4b-it:free", jsonMode: false },
          { model, jsonMode: false },
        ]
      : [
          { model: "gemini-3.5-flash-lite", jsonMode: false },
          { model: "gemini-3-flash", jsonMode: false },
          { model, jsonMode: false },
        ];
  try {
    let lastError: unknown = null;
    for (const attempt of attempts) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 25_000);
        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: attempt.model,
            temperature: 0,
            max_tokens: MAX_OUTPUT_TOKENS,
            ...(baseUrl.includes("openrouter")
              ? { reasoning: { exclude: true } }
              : {}),
            ...(attempt.jsonMode
              ? { response_format: { type: "json_object" } }
              : {}),
            messages: [
              { role: "system", content: INTAKE_SYSTEM_PROMPT },
              { role: "user", content: text },
            ],
          }),
        });
        clearTimeout(timeout);
        if (!res.ok) throw new Error(`LLM provider returned ${res.status}`);
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content ?? "";
        const lines = parseIntakeResponse(content);
        return NextResponse.json({ lines });
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError ?? new Error("Intake failed");
  } catch (error) {
    // Any LLM failure, timeout, or schema-invalid output lands here.
    const detail =
      error instanceof Error ? error.message.slice(0, 120) : "unknown error";
    return NextResponse.json(
      {
        error: `AI intake could not read that reliably (${detail}), so nothing was filled in. Please use the manual form below — it takes about a minute.`,
      },
      { status: 502 },
    );
  }
}
