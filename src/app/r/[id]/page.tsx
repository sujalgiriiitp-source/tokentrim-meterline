import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatUSD } from "@/lib/engine";
import { getReport } from "@/lib/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const stored = await getReport(id).catch(() => null);
  if (!stored) return { title: "Report not found — TokenTrim" };
  const { report } = stored;
  const title = `TokenTrim audit: ${formatUSD(report.annualSavings)}/year of potential LLM savings`;
  const description = `Current ${formatUSD(report.currentMonthly)}/mo → optimized ${formatUSD(report.optimizedMonthly)}/mo across ${report.lines.length} workload(s), from published list prices.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ReportPage({ params }: Props) {
  const { id } = await params;
  const stored = await getReport(id).catch(() => null);
  if (!stored) notFound();
  const { report } = stored;
  const leverRows = [
    ["Routing easy traffic", report.leverSavings.routing],
    ["Model downgrade", report.leverSavings.downgrade],
    ["Prompt caching", report.leverSavings.caching],
    ["Batch / off-peak", report.leverSavings.batch],
  ] as const;
  const maxLever = Math.max(1, ...leverRows.map(([, v]) => v));

  return (
    <main className="wrap">
      <div className="topbar">
        <div className="brand">
          <span className="mark" aria-hidden="true">T</span>
          <span>Token<span className="grad">Trim</span></span>
          <span className="by">by Meterline</span>
        </div>
        <nav aria-label="Page">
          <Link className="nav-cta" href="/">Run your own audit</Link>
        </nav>
      </div>

      <section className="hero report-hero">
        <span className="eyebrow"><span className="dot" aria-hidden="true" /> Shared audit report</span>
        <h1><span className="grad">{formatUSD(report.annualSavings)}/year</span> hiding in this LLM bill</h1>
        <p className="lede">
          A shared TokenTrim audit. Models, volumes and savings are public here;
          the owner&apos;s email and company are not.
        </p>
      </section>

      <section className="panel" aria-label="Audit results">
        <div className="headline-grid">
          <div className="stat">
            <div className="k">Current spend</div>
            <div className="v">{formatUSD(report.currentMonthly)}<span className="small muted">/mo</span></div>
          </div>
          <div className="stat">
            <div className="k">Optimized spend</div>
            <div className="v good">{formatUSD(report.optimizedMonthly)}<span className="small muted">/mo</span></div>
          </div>
          <div className="stat hero-stat">
            <div className="k">Potential saving</div>
            <div className="v good">{formatUSD(report.annualSavings)}<span className="small muted">/yr</span></div>
            <div className="d">With Meterline committed capacity (assumed 20% off list): {formatUSD(report.meterlineMonthly)}/mo.</div>
          </div>
        </div>

        <h2>Where the saving comes from</h2>
        {leverRows.map(([label, value]) => (
          <div className="lever" key={label}>
            <div>{label}</div>
            <div className="bar" role="img" aria-label={`${label} saves ${formatUSD(value)} per month`}>
              <div style={{ width: `${Math.round((value / maxLever) * 100)}%` }} />
            </div>
            <div className="amt">{formatUSD(value)}/mo</div>
          </div>
        ))}

        {report.lines.map((line) => (
          <div key={line.lineId}>
            <h3>
              {line.label}: {line.currentModelName} {formatUSD(line.currentCost)}/mo →{" "}
              {formatUSD(line.optimizedCost)}/mo
            </h3>
            <p className="muted">{line.recommendation}</p>
          </div>
        ))}

        <div className="row">
          <Link className="btn" href="/">Audit your own LLM bill — free</Link>
        </div>
        <p className="muted small">
          Estimates from published list prices checked 21 Dec 2026. Validate
          quality on your own prompts before switching models.
        </p>
      </section>
    </main>
  );
}
