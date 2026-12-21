"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeWorkload, formatUSD } from "@/lib/engine";
import { MODELS, PROVIDERS, modelsForProvider } from "@/lib/models";

/* ---------------- Count-up number ---------------- */

function useAnimatedNumber(value: number, duration = 650): number {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = fromRef.current;
    if (from === value) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      fromRef.current = value;
      rafRef.current = requestAnimationFrame(() => setDisplay(value));
      return () => {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      };
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (value - from) * eased;
      setDisplay(current);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      fromRef.current = value;
    };
  }, [value, duration]);

  return display;
}

export function CountUpUSD({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const animated = useAnimatedNumber(value);
  return (
    <span className={className}>
      {formatUSD(animated)}
      {suffix}
    </span>
  );
}

/* ---------------- Interactive savings simulator ---------------- */

const SIM_DEFAULTS = {
  modelId: "gpt-6.3-astra",
  requests: 200_000,
  inputTokens: 2_500,
  outputTokens: 600,
};

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return `${n}`;
}

export function SavingsSimulator() {
  const [modelId, setModelId] = useState(SIM_DEFAULTS.modelId);
  const [requests, setRequests] = useState(SIM_DEFAULTS.requests);
  const [inputTokens, setInputTokens] = useState(SIM_DEFAULTS.inputTokens);
  const [outputTokens, setOutputTokens] = useState(SIM_DEFAULTS.outputTokens);

  // Same deterministic engine as the full audit. Fixed, disclosed
  // assumptions: chat task, "good enough" quality, 50% repeated prefix,
  // 20% of traffic can wait for batch.
  const report = useMemo(
    () =>
      analyzeWorkload([
        {
          id: "simulator",
          label: "Simulator",
          modelId,
          requestsPerMonth: requests,
          avgInputTokens: inputTokens,
          avgOutputTokens: outputTokens,
          taskType: "chat",
          quality: "good-enough",
          cacheableShare: 0.5,
          batchableShare: 0.2,
          alreadyUsingCacheBatch: false,
          inferredFields: [],
        },
      ]),
    [modelId, requests, inputTokens, outputTokens],
  );

  const current = report.currentMonthly;
  const optimized = report.optimizedMonthly;
  const optimizedPct = current > 0 ? Math.max(2, (optimized / current) * 100) : 100;
  const savingPct = current > 0 ? Math.round((report.monthlySavings / current) * 100) : 0;

  // Donut: optimized share vs saved share of current spend.
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  const savedShare = current > 0 ? report.monthlySavings / current : 0;

  return (
    <div className="sim">
      <div className="sim-controls">
        <div className="sim-field">
          <label htmlFor="sim-model">Current model</label>
          <select id="sim-model" value={modelId} onChange={(e) => setModelId(e.target.value)}>
            {PROVIDERS.map((provider) => (
              <optgroup key={provider} label={provider}>
                {modelsForProvider(provider).map((m) => (
                  <option key={m.id} value={m.id} title={`${m.name} — $${m.inputPer1M} in / $${m.outputPer1M} out per 1M tokens`}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="sim-field">
          <label htmlFor="sim-requests">
            Requests / month <output htmlFor="sim-requests">{formatCount(requests)}</output>
          </label>
          <input
            id="sim-requests"
            type="range"
            min={10_000}
            max={2_000_000}
            step={10_000}
            value={requests}
            aria-valuetext={`${requests.toLocaleString("en-US")} requests per month`}
            onChange={(e) => setRequests(Number(e.target.value))}
          />
          <div className="sim-scale" aria-hidden="true"><span>10k</span><span>2M</span></div>
        </div>

        <div className="sim-field">
          <label htmlFor="sim-input">
            Avg input tokens <output htmlFor="sim-input">{inputTokens.toLocaleString("en-US")}</output>
          </label>
          <input
            id="sim-input"
            type="range"
            min={200}
            max={20_000}
            step={100}
            value={inputTokens}
            aria-valuetext={`${inputTokens.toLocaleString("en-US")} input tokens per request`}
            onChange={(e) => setInputTokens(Number(e.target.value))}
          />
          <div className="sim-scale" aria-hidden="true"><span>200</span><span>20k</span></div>
        </div>

        <div className="sim-field">
          <label htmlFor="sim-output">
            Avg output tokens <output htmlFor="sim-output">{outputTokens.toLocaleString("en-US")}</output>
          </label>
          <input
            id="sim-output"
            type="range"
            min={50}
            max={4_000}
            step={50}
            value={outputTokens}
            aria-valuetext={`${outputTokens.toLocaleString("en-US")} output tokens per request`}
            onChange={(e) => setOutputTokens(Number(e.target.value))}
          />
          <div className="sim-scale" aria-hidden="true"><span>50</span><span>4k</span></div>
        </div>

        <p className="sim-note">
          Instant estimate from the same engine as the full audit. Assumes a chat
          workload, “good enough” quality, 50% repeated prompt prefix and 20%
          batchable traffic. Your real numbers may differ — run the full audit below.
        </p>
      </div>

      <div className="sim-viz">
        <div className="sim-donut-wrap">
          <svg
            className="sim-donut"
            viewBox="0 0 140 140"
            role="img"
            aria-label={`Optimized spend is ${formatUSD(optimized)} per month versus current ${formatUSD(current)} per month, a ${savingPct}% saving`}
          >
            <circle className="donut-track" cx="70" cy="70" r={R} />
            <circle
              className="donut-saved"
              cx="70"
              cy="70"
              r={R}
              strokeDasharray={`${CIRC * savedShare} ${CIRC}`}
            />
            <circle
              className="donut-optimized"
              cx="70"
              cy="70"
              r={R}
              strokeDasharray={`${CIRC * (1 - savedShare)} ${CIRC}`}
              strokeDashoffset={-CIRC * savedShare}
            />
          </svg>
          <div className="sim-donut-center" aria-hidden="true">
            <div className="sim-pct">{savingPct === 0 ? "0%" : `−${savingPct}%`}</div>
            <div className="sim-pct-label">of current bill</div>
          </div>
        </div>

        <div className="sim-bars">
          <div className="sim-bar-row">
            <span className="sim-bar-label">Current</span>
            <span className="sim-bar-track" aria-hidden="true">
              <span className="sim-bar-fill current" style={{ width: "100%" }} />
            </span>
            <span className="sim-bar-amt"><CountUpUSD value={current} suffix="/mo" /></span>
          </div>
          <div className="sim-bar-row">
            <span className="sim-bar-label">Optimized</span>
            <span className="sim-bar-track" aria-hidden="true">
              <span className="sim-bar-fill optimized" style={{ width: `${optimizedPct}%` }} />
            </span>
            <span className="sim-bar-amt"><CountUpUSD value={optimized} suffix="/mo" /></span>
          </div>
          <div className="sim-annual">
            <span>Potential saving</span>
            <strong><CountUpUSD value={report.annualSavings} suffix="/yr" /></strong>
          </div>
          <a className="btn big sim-cta" href="#audit">Run my full audit →</a>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Lever donut for results ---------------- */

const LEVER_COLORS = ["#2ee6c8", "#7c8cff", "#c084fc", "#f472b6"];

/** Compact money for tight spaces (donut hole): $13.8k, $950. */
function formatCompactUSD(value: number): string {
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    return `$${k >= 100 ? Math.round(k) : k.toFixed(1)}k`;
  }
  return formatUSD(value);
}

export function LeverDonut({
  rows,
}: {
  rows: readonly (readonly [string, number])[];
}) {
  const total = rows.reduce((acc, [, v]) => acc + v, 0);
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  const shares = rows.map(([, value]) => (total > 0 ? value / total : 0));
  const segments = rows.map(([label, value], i) => {
    const share = shares[i];
    const before = shares.slice(0, i).reduce((acc, s) => acc + s, 0);
    return { label, value, share, dash: CIRC * share, offset: -CIRC * before, color: LEVER_COLORS[i % LEVER_COLORS.length] };
  });

  return (
    <div className="lever-donut-wrap">
      <div className="lever-donut-chart">
      <svg
        className="lever-donut"
        viewBox="0 0 140 140"
        role="img"
        aria-label={
          total > 0
            ? `Savings share by lever: ${segments.map((s) => `${s.label} ${Math.round(s.share * 100)}%`).join(", ")}`
            : "No lever savings to chart"
        }
      >
        <circle className="donut-track" cx="70" cy="70" r={R} />
        {segments
          .filter((s) => s.share > 0)
          .map((s) => (
            <circle
              key={s.label}
              className="donut-seg"
              cx="70"
              cy="70"
              r={R}
              stroke={s.color}
              strokeDasharray={`${Math.max(0, s.dash - 2)} ${CIRC}`}
              strokeDashoffset={s.offset}
            />
          ))}
      </svg>
        <div className="lever-donut-center" aria-hidden="true">
          <span className="lever-donut-total">{formatCompactUSD(total)}</span>
          <span className="lever-donut-label">/mo total saving</span>
        </div>
      </div>
      <ul className="lever-legend">
        {segments.map((s) => (
          <li key={s.label}>
            <span className="legend-dot" style={{ background: s.color }} aria-hidden="true" />
            <span>{s.label}</span>
            <strong>{total > 0 ? `${Math.round(s.share * 100)}%` : "—"}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Engine pipeline diagram ---------------- */

const PIPELINE = [
  { icon: "⇄", step: "Step 1", title: "Routing", text: "Easy requests split off to a small model first." },
  { icon: "↓", step: "Step 2", title: "Downgrade", text: "Remaining traffic moves to the cheapest model meeting your quality bar." },
  { icon: "⚡", step: "Step 3", title: "Caching", text: "Repeated prefix billed at cached-input price on the final model mix." },
  { icon: "◷", step: "Step 4", title: "Batch", text: "Delay-tolerant traffic gets batch / off-peak pricing, never stacked on cached tokens." },
] as const;

export function EnginePipeline() {
  return (
    <ol className="pipeline" aria-label="How the cost engine applies savings levers, in order">
      {PIPELINE.map((node, i) => (
        <li className="pipe-node reveal" key={node.title} style={{ transitionDelay: `${i * 110}ms` }}>
          <div className="pipe-icon" aria-hidden="true">{node.icon}</div>
          <div className="pipe-step">{node.step}</div>
          <h3>{node.title}</h3>
          <p>{node.text}</p>
          {i < PIPELINE.length - 1 && <span className="pipe-arrow" aria-hidden="true">→</span>}
        </li>
      ))}
    </ol>
  );
}

/* ---------------- Model catalog price visual ---------------- */

function blendedPer1M(input: number, output: number): number {
  // Simple disclosed blend: 3 input tokens per 1 output token is a common
  // chat ratio; used only to size the mini bars, prices shown are exact.
  return (input * 3 + output) / 4;
}

export function CatalogVisual() {
  const rows = PROVIDERS.map((provider) => {
    const models = modelsForProvider(provider);
    const flagship = models.find((m) => m.slot === "flagship") ?? models[0];
    const smallest = models.find((m) => m.slot === "smallest") ?? models[models.length - 1];
    return { provider, flagship, smallest };
  });
  const maxBlended = Math.max(
    ...rows.flatMap((r) => [
      blendedPer1M(r.flagship.inputPer1M, r.flagship.outputPer1M),
      blendedPer1M(r.smallest.inputPer1M, r.smallest.outputPer1M),
    ]),
  );
  // Log scale so tiny-model bars stay visible next to flagship bars.
  const barPct = (v: number) =>
    Math.max(3, (Math.log10(v + 0.01) - Math.log10(0.01)) / (Math.log10(maxBlended + 0.01) - Math.log10(0.01)) * 100);

  return (
    <div className="catalog">
      {rows.map(({ provider, flagship, smallest }, i) => {
        const ratio =
          blendedPer1M(flagship.inputPer1M, flagship.outputPer1M) /
          Math.max(0.0001, blendedPer1M(smallest.inputPer1M, smallest.outputPer1M));
        return (
          <article className="catalog-card reveal" key={provider} style={{ transitionDelay: `${i * 70}ms` }}>
            <header>
              <h3>{provider}</h3>
              <span className="catalog-ratio">{ratio >= 10 ? `${Math.round(ratio)}×` : `${ratio.toFixed(1)}×`} spread</span>
            </header>
            {[
              { m: flagship, tag: "Flagship" },
              { m: smallest, tag: "Smallest" },
            ].map(({ m, tag }) => (
              <div className="catalog-row" key={m.id}>
                <div className="catalog-meta">
                  <span className="catalog-name">{m.name}</span>
                  <span className="catalog-tag">{tag} · tier {m.tier}/4</span>
                </div>
                <span className="catalog-bar" aria-hidden="true">
                  <span
                    className={tag === "Flagship" ? "fill flagship" : "fill smallest"}
                    style={{ width: `${barPct(blendedPer1M(m.inputPer1M, m.outputPer1M))}%` }}
                  />
                </span>
                <span className="catalog-price">
                  ${m.inputPer1M} in / ${m.outputPer1M} out
                  <span className="muted"> per 1M</span>
                </span>
              </div>
            ))}
          </article>
        );
      })}
      <p className="catalog-note">
        Real list prices from the engine catalog ({MODELS.length} models, checked
        21 Dec 2026 — sources in PRICING_SOURCES.md). Bars use a log scale of a
        3:1 input:output blended price so small models stay visible; the dollar
        figures are exact. The spread is why routing and downgrading save so much.
      </p>
    </div>
  );
}
