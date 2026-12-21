import { NextResponse } from "next/server";
import { analyzeWorkload } from "@/lib/engine";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { workloadSchema } from "@/lib/schema";
import { saveReport } from "@/lib/store";

export const runtime = "nodejs";

/**
 * Creates a public shareable report. The report is recomputed server-side
 * from the workload lines — client-sent savings figures are never trusted.
 * No email or company data is accepted here, so none can leak into the
 * public page.
 */
export async function POST(request: Request) {
  const ip = clientIp(request);
  const limit = rateLimit(`reports:${ip}`, 30, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many reports from this connection. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = workloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Workload failed validation.", issues: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }

  const report = analyzeWorkload(parsed.data.lines);
  const stored = await saveReport(parsed.data.lines, report);
  return NextResponse.json({ id: stored.id, url: `/r/${stored.id}` });
}
