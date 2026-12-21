import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { leadSchema } from "@/lib/schema";
import { getReport, saveLead } from "@/lib/store";
import { formatUSD } from "@/lib/engine";

export const runtime = "nodejs";

const MAX_BODY_CHARS = 4_000;

async function sendReportEmail(
  email: string,
  reportUrl: string,
  annualSavings: number | null,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const from = process.env.EMAIL_FROM ?? "TokenTrim <reports@example.com>";
  const savingsLine =
    annualSavings !== null && annualSavings > 0
      ? `<p>Your report found about <strong>${formatUSD(annualSavings)}/year</strong> of potential savings.</p>`
      : `<p>Your stack already looks efficient — we will email you if a price drop changes that.</p>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Your TokenTrim LLM cost report",
      html: `<p>Here is your saved TokenTrim report:</p><p><a href="${reportUrl}">${reportUrl}</a></p>${savingsLine}<p>Estimates use published list prices checked 21 Dec 2026. Validate quality on your own prompts before switching models.</p>`,
    }),
  });
  return res.ok;
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limit = rateLimit(`leads:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many submissions from this connection. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) {
    return NextResponse.json({ error: "Submission too large." }, { status: 400 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  const lead = parsed.data;
  await saveLead(lead);

  let emailSent = false;
  if (lead.reportId) {
    const stored = await getReport(lead.reportId).catch(() => null);
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
    const reportUrl = `${siteUrl}/r/${lead.reportId}`;
    emailSent = await sendReportEmail(
      lead.email,
      reportUrl,
      stored ? stored.report.annualSavings : null,
    ).catch(() => false);
  }

  return NextResponse.json({ ok: true, emailSent });
}
