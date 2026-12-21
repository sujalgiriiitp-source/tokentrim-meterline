"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { analyzeWorkload, formatUSD, EASY_SHARE } from "@/lib/engine";
import { MODELS, MODEL_BY_ID, PROVIDERS, modelsForProvider, type ProviderGroup } from "@/lib/models";
import {
  CatalogVisual,
  CountUpUSD,
  EnginePipeline,
  LeverDonut,
  SavingsSimulator,
} from "./components/visuals";
import {
  CommandPalette,
  CursorRing,
  EstimateBar,
  HeroCanvas,
  IntakeSkeleton,
  Marquee,
  ShareCardPreview,
  Toasts,
  WaterfallChart,
  type PaletteAction,
  type Toast,
} from "./components/phase3";
import {
  QUALITY_LABELS,
  QUALITY_LEVELS,
  TASK_LABELS,
  TASK_TYPES,
  type QualityLevel,
  type TaskType,
  type WorkloadLine,
} from "@/lib/schema";

const STORAGE_KEY = "tokentrim-workload-v1";

function newLine(partial: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: `line-${Math.random().toString(36).slice(2, 9)}`,
    label: "Chat assistant",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 200_000,
    avgInputTokens: 2_500,
    avgOutputTokens: 600,
    taskType: "chat",
    quality: "good-enough",
    cacheableShare: 0.5,
    batchableShare: 0,
    alreadyUsingCacheBatch: false,
    inferredFields: [],
    ...partial,
  };
}

const EXAMPLE: WorkloadLine[] = [
  newLine({ id: "example-chat", label: "Support chat assistant" }),
  newLine({
    id: "example-nightly",
    label: "Nightly ticket summarisation",
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 60_000,
    avgInputTokens: 4_000,
    avgOutputTokens: 400,
    taskType: "summarisation",
    cacheableShare: 0.2,
    batchableShare: 1,
  }),
];

// Hero preview uses the same pre-filled example workload, computed by the
// same deterministic engine — labelled "Example" wherever shown.
const EXAMPLE_REPORT = analyzeWorkload(EXAMPLE);

// Default intake text matches the pre-filled example workload (support chat +
// nightly summarisation), so the textarea, chips and form all agree.
const DEFAULT_DESCRIPTION =
  "We run a support chatbot on GPT-6.3 Astra, about 200k chats a month, roughly 2,500 tokens in and 600 out, half the prompt is the same system prompt. Plus a nightly summarisation job on Claude Sonnet 5.5, 60k tickets a month, about 4,000 tokens in and 400 out, and it can wait until morning.";

function Inferred({ line, field }: { line: WorkloadLine; field: string }) {
  return line.inferredFields?.includes(field) ? (
    <span className="badge" title="Estimated by AI intake — please check">
      inferred
    </span>
  ) : null;
}

export default function Home() {
  const [lines, setLines] = useState<WorkloadLine[]>(EXAMPLE);
  const [loaded, setLoaded] = useState(false);
  const [description, setDescription] = useState(DEFAULT_DESCRIPTION);
  const [intakeBusy, setIntakeBusy] = useState(false);
  const [intakeMessage, setIntakeMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [lead, setLead] = useState({ email: "", company: "", role: "", spendBand: "unknown" });
  const [leadMessage, setLeadMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [leadBusy, setLeadBusy] = useState(false);
  const [scenarioQuality, setScenarioQuality] = useState<QualityLevel | null>(null);
  const [includeMeterline, setIncludeMeterline] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [formInView, setFormInView] = useState(false);
  const [resultsInView, setResultsInView] = useState(false);
  const toastId = useRef(0);

  const pushToast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  // Restore form state across reloads. localStorage only exists client-side,
  // so this one-time hydration setState in an effect is intentional.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { lines?: WorkloadLine[]; description?: string };
        if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
          setLines(parsed.lines.filter((l) => MODEL_BY_ID.has(l.modelId)));
        }
        if (typeof parsed.description === "string" && parsed.description.trim()) setDescription(parsed.description);
      }
    } catch {
      // Corrupt storage should never block the tool.
    }
    setLoaded(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, description }));
    } catch {
      // Storage full/blocked: the tool still works for this session.
    }
  }, [lines, description, loaded]);

  const report = useMemo(() => {
    try {
      return analyzeWorkload(lines);
    } catch {
      return null;
    }
  }, [lines]);

  // Scenario explorer: same lines, quality requirement overridden for all
  // lines, re-run through the same deterministic engine instantly.
  const scenarioReport = useMemo(() => {
    if (!scenarioQuality) return null;
    try {
      return analyzeWorkload(lines.map((l) => ({ ...l, quality: scenarioQuality })));
    } catch {
      return null;
    }
  }, [lines, scenarioQuality]);
  const displayReport = scenarioReport ?? report;

  const calculate = useCallback(() => {
    setShowResults(true);
    setShareUrl(null);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      document.getElementById("results")?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  }, []);

  const updateLine = (id: string, patch: Partial<WorkloadLine>) =>
    setLines((prev) =>
      prev.map((l) =>
        l.id === id
          ? {
              ...l,
              ...patch,
              inferredFields: (l.inferredFields ?? []).filter(
                (f) => !(f in patch),
              ),
            }
          : l,
      ),
    );

  const resetToExample = () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    setLines(EXAMPLE.map((l) => ({ ...l, inferredFields: [] })));
    setDescription(DEFAULT_DESCRIPTION);
    setIntakeMessage(null);
    setShowResults(false);
    setShareUrl(null);
    setScenarioQuality(null);
    setIncludeMeterline(false);
    pushToast("Reset to the example workload");
  };

  async function runIntake() {
    setIntakeBusy(true);
    setIntakeMessage(null);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: description }),
      });
      const data = (await res.json()) as { lines?: WorkloadLine[]; error?: string };
      if (!res.ok || !data.lines) {
        setIntakeMessage({
          kind: "error",
          text: data.error ?? "AI intake failed. Please use the manual form below.",
        });
        return;
      }
      setLines(data.lines);
      setShareUrl(null);
      pushToast("Workload extracted — check the inferred fields below.");
      setIntakeMessage({
        kind: "ok",
        text: "Filled in below. Fields marked “inferred” were estimated — check them, edit anything, then calculate.",
      });
    } catch {
      setIntakeMessage({
        kind: "error",
        text: "AI intake is unreachable right now. The manual form below works fully without it.",
      });
    } finally {
      setIntakeBusy(false);
    }
  }

  async function createShareLink(): Promise<string | null> {
    setShareBusy(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) return null;
      const absolute = `${window.location.origin}${data.url}`;
      setShareUrl(absolute);
      return absolute;
    } catch {
      return null;
    } finally {
      setShareBusy(false);
    }
  }

  async function submitLead(intent: "report" | "call" | "price-alerts") {
    setLeadBusy(true);
    setLeadMessage(null);
    try {
      const url = shareUrl ?? (await createShareLink());
      const reportId = url ? url.split("/r/")[1] : undefined;
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lead, reportId, intent }),
      });
      const data = (await res.json()) as { ok?: boolean; emailSent?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setLeadMessage({ kind: "error", text: data.error ?? "Something went wrong. Please try again." });
        return;
      }
      pushToast("Report saved.");
      setLeadMessage({
        kind: "ok",
        text: data.emailSent
          ? "Saved — your report link is on its way to your inbox."
          : "Saved. Email sending is not configured on this deployment yet, so keep your share link below.",
      });
    } catch {
      setLeadMessage({ kind: "error", text: "Could not save right now. Please try again." });
    } finally {
      setLeadBusy(false);
    }
  }

  // Scroll-reveal: fade/slide panels in as they enter the viewport.
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".reveal:not(.in)");
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [showResults]);

  // Pointer-tracking glow on buttons (CSS vars consumed in globals.css).
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>(".btn");
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      btn.style.setProperty("--mx", `${((e.clientX - rect.left) / rect.width) * 100}%`);
      btn.style.setProperty("--my", `${((e.clientY - rect.top) / rect.height) * 100}%`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);

  // Magnetic primary CTAs + hero parallax (transform-only, motion-safe).
  useEffect(() => {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(hover: none), (pointer: coarse)").matches
    ) {
      return;
    }
    const cleanups: Array<() => void> = [];
    document
      .querySelectorAll<HTMLElement>(".hero-ctas .btn.big, .sim-cta")
      .forEach((btn) => {
        const onMove = (e: PointerEvent) => {
          const r = btn.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2);
          const dy = e.clientY - (r.top + r.height / 2);
          btn.style.transform = `translate(${dx * 0.14}px, ${dy * 0.22 - 2}px)`;
        };
        const onLeave = () => {
          btn.style.transform = "";
        };
        btn.addEventListener("pointermove", onMove);
        btn.addEventListener("pointerleave", onLeave);
        cleanups.push(() => {
          btn.removeEventListener("pointermove", onMove);
          btn.removeEventListener("pointerleave", onLeave);
        });
      });
    const hero = document.querySelector<HTMLElement>(".hero");
    const preview = document.querySelector<HTMLElement>(".hero .preview");
    const onHeroMove = (e: PointerEvent) => {
      if (!hero || !preview) return;
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      preview.style.translate = `${nx * -12}px ${ny * -9}px`;
      hero.style.setProperty("--parallax-x", `${nx * 22}px`);
    };
    hero?.addEventListener("pointermove", onHeroMove, { passive: true });
    cleanups.push(() => hero?.removeEventListener("pointermove", onHeroMove));
    return () => cleanups.forEach((fn) => fn());
  }, []);

  // Cmd/Ctrl+K command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Live estimate bar: visible while the audit form is on screen, hidden
  // once results are on screen.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const form = document.getElementById("workload");
    const results = document.getElementById("results");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target.id === "workload") setFormInView(entry.isIntersecting && entry.intersectionRatio >= 0.08);
          if (entry.target.id === "results") setResultsInView(entry.isIntersecting);
        }
      },
      { threshold: [0.08, 0.2] },
    );
    if (form) io.observe(form);
    if (results) io.observe(results);
    return () => io.disconnect();
  }, [showResults]);

  const scrollToId = (id: string) => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(id)?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const paletteActions: PaletteAction[] = [
    { id: "simulator", label: "Jump to live simulator", hint: "section", keywords: "slider estimate try", run: () => scrollToId("simulator") },
    { id: "audit", label: "Jump to plain-English intake", hint: "section", keywords: "describe ai form audit", run: () => scrollToId("audit") },
    { id: "workload", label: "Jump to workload lines", hint: "section", keywords: "form models edit lines", run: () => scrollToId("workload") },
    { id: "calculate", label: "Calculate my savings", hint: "action", keywords: "run audit results savings", run: calculate },
    { id: "how", label: "Jump to how it works", hint: "section", keywords: "pipeline levers routing caching batch", run: () => scrollToId("how") },
    { id: "catalog", label: "Jump to model price catalog", hint: "section", keywords: "prices models flagship smallest", run: () => scrollToId("catalog") },
    { id: "faq", label: "Jump to FAQ", hint: "section", keywords: "questions data accuracy", run: () => scrollToId("faq") },
    { id: "example-rag", label: "Load RAG example description", hint: "example", keywords: "rag gemini docs qa example chip", run: () => { setDescription("Our docs Q&A assistant uses Gemini Carbon, 80k questions a month, around 6,000 input tokens with retrieved chunks and 500 output tokens. Most of the prompt repeats."); scrollToId("audit"); } },
    { id: "example-support", label: "Load support + summarisation example", hint: "example", keywords: "support chatbot gpt example chip", run: () => { setDescription(DEFAULT_DESCRIPTION); scrollToId("audit"); } },
  ];

  const leverRows = displayReport
    ? ([
        ["Routing easy traffic", displayReport.leverSavings.routing],
        ["Model downgrade", displayReport.leverSavings.downgrade],
        ["Prompt caching", displayReport.leverSavings.caching],
        ["Batch / off-peak", displayReport.leverSavings.batch],
      ] as const)
    : [];
  const maxLever = Math.max(1, ...leverRows.map(([, v]) => v));

  const estimateVisible = formInView && !resultsInView;

  return (
    <main className={`wrap${estimateVisible ? " estimate-open" : ""}`}>
      <div className="topbar">
        <div className="brand">
          <span className="mark" aria-hidden="true">T</span>
          <span>Token<span className="grad">Trim</span></span>
          <span className="by">by Meterline</span>
        </div>
        <nav aria-label="Page">
          <a href="#audit">Audit</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
          <button type="button" className="palette-btn" onClick={() => setPaletteOpen(true)} aria-label="Open quick actions (Command K)">
            <span aria-hidden="true">⌘K</span> Quick actions
          </button>
          <a className="nav-cta" href="#audit">Run free audit</a>
        </nav>
      </div>

      <section className="hero">
        <HeroCanvas />
        <div className="hero-grid">
          <div>
            <span className="eyebrow"><span className="dot" aria-hidden="true" /> Free LLM cost audit</span>
            <h1 aria-label="Find the waste in your LLM bill">
              {["Find", "the", "waste", "in", "your"].map((w, i) => (
                <span className="word" key={w} aria-hidden="true">
                  <span style={{ "--i": i } as CSSProperties}>{w}&nbsp;</span>
                </span>
              ))}
              <span className="word" aria-hidden="true">
                <span className="grad" style={{ "--i": 5 } as CSSProperties}>LLM&nbsp;bill</span>
              </span>
            </h1>
            <p className="lede">
              Describe your workload and see, in one minute, what routing, a smaller
              model, prompt caching and batch pricing would save — calculated from
              published list prices, not vibes.
            </p>
            <div className="hero-ctas">
              <a className="btn big" href="#audit">Audit my workload →</a>
              <a className="btn secondary big" href="#how">How it works</a>
            </div>
            <p className="trust">
              <strong>No login.</strong> Results first, email only if you want the
              report saved. Prices checked against official provider pages on 21 Dec 2026.
            </p>
          </div>

          <div className="preview" aria-label="Example audit preview">
            <div className="preview-head">
              <span className="t">Audit preview</span>
              <span className="example-tag">Example</span>
            </div>
            <div className="big-save"><span className="grad">{formatUSD(EXAMPLE_REPORT.annualSavings)}/yr</span></div>
            <p className="big-sub">
              potential saving on the pre-filled example workload below
              (support chat + nightly summarisation).
            </p>
            <div className="preview-rows">
              {([
                ["Routing", EXAMPLE_REPORT.leverSavings.routing],
                ["Downgrade", EXAMPLE_REPORT.leverSavings.downgrade],
                ["Caching", EXAMPLE_REPORT.leverSavings.caching],
                ["Batch", EXAMPLE_REPORT.leverSavings.batch],
              ] as const).map(([label, value]) => {
                const max = Math.max(1, EXAMPLE_REPORT.leverSavings.routing, EXAMPLE_REPORT.leverSavings.downgrade, EXAMPLE_REPORT.leverSavings.caching, EXAMPLE_REPORT.leverSavings.batch);
                return (
                  <div className="preview-row" key={label}>
                    <span>{label}</span>
                    <span className="mini-bar" aria-hidden="true">
                      <div style={{ width: `${Math.round((value / max) * 100)}%` }} />
                    </span>
                    <span className="amt">{formatUSD(value)}/mo</span>
                  </div>
                );
              })}
            </div>
            <div className="preview-foot">
              <span>Current <strong className="strike">{formatUSD(EXAMPLE_REPORT.currentMonthly)}/mo</strong></span>
              <span>Optimized <strong>{formatUSD(EXAMPLE_REPORT.optimizedMonthly)}/mo</strong></span>
            </div>
          </div>
        </div>

        <div className="providers">
          <div className="p-label">Prices tracked across</div>
          <ul>
            {PROVIDERS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </section>

      <Marquee />

      <section className="panel sim-panel reveal" id="simulator" aria-labelledby="sim-heading">
        <div className="section-eyebrow"><span>01</span> Live simulator</div>
        <h2 id="sim-heading">Try it live — drag the sliders</h2>
        <p className="sub">
          An instant estimate using the same deterministic engine as the full
          audit. Move a slider and watch current vs optimized spend update.
        </p>
        <SavingsSimulator />
      </section>

      <section className="panel reveal console-panel" id="audit" aria-labelledby="intake-heading">
        <div className="section-eyebrow"><span>02</span> AI intake</div>
        <h2 id="intake-heading">Describe it in plain English</h2>
        <p className="sub">
          Example: “We run a support chatbot on GPT-6.3 Astra, about 200k chats a
          month, roughly 2,500 tokens in and 600 out, half the prompt is the same
          system prompt. Plus a nightly summarisation job on Sonnet that can wait.”
        </p>
        <div className="console-bar" aria-hidden="true">
          <span className="console-dot red" /><span className="console-dot amber" /><span className="console-dot green" />
          <span className="console-title">ai-intake — describe your workload</span>
          <span className={`console-status${intakeBusy ? " busy" : ""}`}>{intakeBusy ? "extracting fields…" : "ready"}</span>
        </div>
        <div className="chip-row" aria-label="Example descriptions">
          {[
            ["Support + summarisation", DEFAULT_DESCRIPTION],
            ["Support chatbot", "We run a support chatbot on GPT-6.3 Astra, about 200k chats a month, roughly 2,500 tokens in and 600 out, half the prompt is the same system prompt."],
            ["Nightly summarisation", "A nightly ticket summarisation job on Claude Sonnet 5.5, 60k tickets a month, about 4,000 tokens in and 400 out. It can wait until morning."],
            ["RAG assistant", "Our docs Q&A assistant uses Gemini Carbon, 80k questions a month, around 6,000 input tokens with retrieved chunks and 500 output tokens. Most of the prompt repeats."],
            ["Code generation", "We generate code with Claude Fable 5.2 for about 30k requests a month, roughly 8,000 tokens in and 1,200 out. Quality matters a lot."],
          ].map(([label, text]) => (
            <button key={label} type="button" className={`chip${description === text ? " active" : ""}`} aria-pressed={description === text} onClick={() => setDescription(text)}>
              {label}
            </button>
          ))}
        </div>
        <label htmlFor="description">Your workload</label>
        <textarea
          className="console-input"
          id="description"
          value={description}
          maxLength={2000}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Which model, how many requests, how big are prompts and replies, what is the task?"
        />
        <div className="row">
          <button className="btn" type="button" onClick={runIntake} disabled={intakeBusy}>
            {intakeBusy ? "Reading…" : "Fill the form for me"}
          </button>
          <span className="muted small">AI only extracts fields. All cost math is deterministic code.</span>
        </div>
        {intakeBusy && <IntakeSkeleton />}
        {intakeMessage && (
          <div className={`notice ${intakeMessage.kind}`} role="status">
            {intakeMessage.text}
          </div>
        )}
      </section>

      <section className="panel reveal" id="workload" aria-labelledby="form-heading">
        <div className="section-eyebrow"><span>03</span> Workbench</div>
        <h2 id="form-heading">Check your workload lines</h2>
        <p className="sub">
          One line per job. Your entries are saved in this browser across reloads.
          The example below is pre-filled so you can see the shape — replace it with yours.
        </p>

        {lines.map((line, index) => {
          const model = MODEL_BY_ID.get(line.modelId) ?? MODELS[0];
          return (
            <div className="line-card" key={line.id}>
              <div className="line-head">
                <h3>Workload {index + 1}
                  <span className="line-cost" title="Estimated current monthly cost at list prices, updates live">
                    {(() => { try { return `${formatUSD(analyzeWorkload([line]).currentMonthly)}/mo now`; } catch { return ""; } })()}
                  </span>
                </h3>
                {lines.length > 1 && (
                  <button
                    className="btn secondary small danger-btn"
                    type="button"
                    onClick={() => setLines(lines.filter((l) => l.id !== line.id))}
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="grid">
                <div>
                  <label htmlFor={`${line.id}-label`}>Name</label>
                  <input
                    id={`${line.id}-label`}
                    value={line.label}
                    maxLength={80}
                    onChange={(e) => updateLine(line.id, { label: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor={`${line.id}-provider`}>Current provider</label>
                  <select
                    id={`${line.id}-provider`}
                    value={model.provider}
                    onChange={(e) => {
                      const first = modelsForProvider(e.target.value as ProviderGroup)[0];
                      updateLine(line.id, { modelId: first.id });
                    }}
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div className="wide">
                  <label htmlFor={`${line.id}-model`}>Current model</label>
                  <select
                    className="model-select"
                    id={`${line.id}-model`}
                    value={line.modelId}
                    onChange={(e) => updateLine(line.id, { modelId: e.target.value })}
                  >
                    {modelsForProvider(model.provider).map((m) => (
                      <option key={m.id} value={m.id} title={`${m.name} — $${m.inputPer1M} in / $${m.outputPer1M} out per 1M tokens`}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <div className="model-chips" aria-label={`Selected model details: ${model.name}`}>
                    <span className={`tier-badge tier-${model.tier}`}>Tier {model.tier}/4</span>
                    <span className="model-chip">{model.provider}</span>
                    <span className="model-chip">${model.inputPer1M} in / ${model.outputPer1M} out per 1M</span>
                    <span className="model-chip">
                      {model.cacheReadPer1M !== null ? `cache $${model.cacheReadPer1M}/1M` : "no published cache price"}
                    </span>
                    <span className="model-chip">
                      {model.batchDiscount > 0 ? `batch −${Math.round(model.batchDiscount * 100)}%` : "no batch discount claimed"}
                    </span>
                  </div>
                </div>
                <div>
                  <label htmlFor={`${line.id}-task`}>Task type</label>
                  <select
                    id={`${line.id}-task`}
                    value={line.taskType}
                    onChange={(e) => updateLine(line.id, { taskType: e.target.value as TaskType })}
                  >
                    {TASK_TYPES.map((t) => (
                      <option key={t} value={t}>{TASK_LABELS[t]}</option>
                    ))}
                  </select>
                </div>
                <div className="wide">
                  <label htmlFor={`${line.id}-quality`}>Quality requirement</label>
                  <select
                    className="quality-select"
                    id={`${line.id}-quality`}
                    value={line.quality}
                    onChange={(e) => updateLine(line.id, { quality: e.target.value as QualityLevel })}
                  >
                    {QUALITY_LEVELS.map((q) => (
                      <option key={q} value={q}>{QUALITY_LABELS[q]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${line.id}-requests`}>
                    Requests / month <Inferred line={line} field="requestsPerMonth" />
                  </label>
                  <input
                    id={`${line.id}-requests`}
                    type="number" min={0} step={1000}
                    value={line.requestsPerMonth}
                    onChange={(e) => updateLine(line.id, { requestsPerMonth: Math.max(0, Number(e.target.value) || 0) })}
                  />
                  <div className="field-hint">{line.requestsPerMonth.toLocaleString("en-US")} requests/month</div>
                </div>
                <div>
                  <label htmlFor={`${line.id}-input`}>
                    Avg input tokens / request <Inferred line={line} field="avgInputTokens" />
                  </label>
                  <input
                    id={`${line.id}-input`}
                    type="number" min={0} step={100}
                    value={line.avgInputTokens}
                    onChange={(e) => updateLine(line.id, { avgInputTokens: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </div>
                <div>
                  <label htmlFor={`${line.id}-output`}>
                    Avg output tokens / request <Inferred line={line} field="avgOutputTokens" />
                  </label>
                  <input
                    id={`${line.id}-output`}
                    type="number" min={0} step={50}
                    value={line.avgOutputTokens}
                    onChange={(e) => updateLine(line.id, { avgOutputTokens: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </div>
                <div>
                  <label htmlFor={`${line.id}-cache`}>
                    Repeated prefix share % <Inferred line={line} field="cacheableShare" />
                  </label>
                  <input
                    id={`${line.id}-cache`}
                    type="number" min={0} max={100} step={5}
                    value={Math.round(line.cacheableShare * 100)}
                    onChange={(e) =>
                      updateLine(line.id, {
                        cacheableShare: Math.min(1, Math.max(0, (Number(e.target.value) || 0) / 100)),
                      })
                    }
                  />
                  <input
                    type="range" min={0} max={100} step={5} className="share-slider"
                    aria-label={`Repeated prefix share slider for workload ${index + 1}`}
                    aria-valuetext={`${Math.round(line.cacheableShare * 100)} percent repeated prefix`}
                    value={Math.round(line.cacheableShare * 100)}
                    onChange={(e) => updateLine(line.id, { cacheableShare: Number(e.target.value) / 100 })}
                  />
                </div>
                <div>
                  <label htmlFor={`${line.id}-batch`}>
                    Can wait 24h (batch) % <Inferred line={line} field="batchableShare" />
                  </label>
                  <input
                    id={`${line.id}-batch`}
                    type="number" min={0} max={100} step={5}
                    value={Math.round(line.batchableShare * 100)}
                    onChange={(e) =>
                      updateLine(line.id, {
                        batchableShare: Math.min(1, Math.max(0, (Number(e.target.value) || 0) / 100)),
                      })
                    }
                  />
                  <input
                    type="range" min={0} max={100} step={5} className="share-slider"
                    aria-label={`Batchable share slider for workload ${index + 1}`}
                    aria-valuetext={`${Math.round(line.batchableShare * 100)} percent can wait for batch`}
                    value={Math.round(line.batchableShare * 100)}
                    onChange={(e) => updateLine(line.id, { batchableShare: Number(e.target.value) / 100 })}
                  />
                </div>
                <div className="checkbox-row">
                  <label className="checkbox" htmlFor={`${line.id}-already`}>
                    <input
                      id={`${line.id}-already`}
                      type="checkbox"
                      checked={line.alreadyUsingCacheBatch ?? false}
                      onChange={(e) => updateLine(line.id, { alreadyUsingCacheBatch: e.target.checked })}
                    />
                    We already use prompt caching + batch on this model
                  </label>
                </div>
              </div>
            </div>
          );
        })}

        <div className="row">
          <button
            className="btn secondary"
            type="button"
            onClick={() => setLines([...lines, newLine({ label: `Workload ${lines.length + 1}` })])}
            disabled={lines.length >= 10}
          >
            + Add workload line
          </button>
          <button className="btn secondary" type="button" onClick={resetToExample}>
            Reset to example
          </button>
          <button className="btn" type="button" onClick={calculate}>
            Calculate my savings
          </button>
        </div>
      </section>

      {showResults && report && displayReport && (
        <section className="panel reveal" id="results" aria-labelledby="results-heading">
          <div className="section-eyebrow"><span>04</span> Results</div>
          <h2 id="results-heading">Your audit</h2>
          <div className="scenario-bar" aria-label="Scenario explorer">
            <span className="scenario-label">Scenario:</span>
            <button type="button" className={`scenario-btn${scenarioQuality === null ? " active" : ""}`} aria-pressed={scenarioQuality === null} onClick={() => setScenarioQuality(null)}>
              As entered
            </button>
            {QUALITY_LEVELS.map((q) => (
              <button key={q} type="button" className={`scenario-btn${scenarioQuality === q ? " active" : ""}`} aria-pressed={scenarioQuality === q} onClick={() => setScenarioQuality(q)}>
                {q === "frontier" ? "Frontier only" : q === "good-enough" ? "Good enough" : "Cheapest that works"}
              </button>
            ))}
            <label className="scenario-toggle">
              <input type="checkbox" checked={includeMeterline} onChange={(e) => setIncludeMeterline(e.target.checked)} />
              Include Meterline −20% in headline
            </label>
          </div>
          {scenarioQuality && (
            <p className="scenario-note" role="status">
              Showing a what-if scenario with quality set to “{QUALITY_LABELS[scenarioQuality]}” for every
              line, recomputed instantly by the same engine. Your entered workload is unchanged —
              switch back to “As entered” for your audit.
            </p>
          )}
          <div className="headline-grid">
            <div className="stat">
              <div className="k">Current spend</div>
              <div className="v"><CountUpUSD value={displayReport.currentMonthly} /><span className="small muted">/mo</span></div>
              <div className="d">At published list prices, before any lever below.</div>
            </div>
            <div className="stat">
              <div className="k">Optimized spend</div>
              <div className="v good"><CountUpUSD value={includeMeterline ? displayReport.meterlineMonthly : displayReport.optimizedMonthly} /><span className="small muted">/mo</span></div>
              <div className="d">{includeMeterline ? "After all levers plus Meterline committed capacity (assumed 20% off list)." : "After routing, downgrade, caching and batch — in that order."}</div>
            </div>
            <div className="stat hero-stat">
              <div className="k">Potential saving</div>
              <div className="v good"><CountUpUSD value={displayReport.annualSavings + (includeMeterline ? (displayReport.optimizedMonthly - displayReport.meterlineMonthly) * 12 : 0)} /><span className="small muted">/yr</span></div>
              <div className="d">{formatUSD(displayReport.monthlySavings + (includeMeterline ? displayReport.optimizedMonthly - displayReport.meterlineMonthly : 0))}/month{includeMeterline ? " including Meterline." : `. With Meterline committed capacity (assumed 20% off list): ${formatUSD(displayReport.meterlineMonthly)}/mo.`}</div>
            </div>
          </div>

          <h3>Where the saving comes from</h3>
          <div className="lever-viz">
            <div className="lever-bars">
              {leverRows.map(([label, value]) => {
                const pct = displayReport.monthlySavings > 0 ? Math.round((value / displayReport.monthlySavings) * 100) : 0;
                return (
                  <div className="lever" key={label}>
                    <div>{label}</div>
                    <div className="bar" role="img" aria-label={`${label} saves ${formatUSD(value)} per month, ${pct}% of total saving`}>
                      <div style={{ width: `${value > 0 ? Math.max(2.5, Math.round((value / maxLever) * 100)) : 0}%` }} />
                    </div>
                    <div className="amt">{formatUSD(value)}/mo <span className="lever-pct">{pct}%</span></div>
                  </div>
                );
              })}
            </div>
            <LeverDonut rows={leverRows} />
          </div>
          {includeMeterline && (
            <p className="muted small" role="status">
              Lever bars and donut sum to {formatUSD(displayReport.monthlySavings)}/mo.
              The headline also includes Meterline committed capacity at 20% off the
              optimized {formatUSD(displayReport.optimizedMonthly)}/mo
              (−{formatUSD(displayReport.optimizedMonthly - displayReport.meterlineMonthly)}/mo),
              giving {formatUSD(displayReport.meterlineMonthly)}/mo — shown as the
              final step in the waterfall below.
            </p>
          )}
          <WaterfallChart report={displayReport} includeMeterline={includeMeterline} />
          <p className="muted small">
            Levers are applied in order and never double-counted: caching is only
            claimed on the final model mix, and batch discount is not stacked on
            already-cached tokens. Routing assumes the easiest{" "}
            {Math.round(EASY_SHARE.classification * 100)}% of classification,{" "}
            {Math.round(EASY_SHARE.chat * 100)}% of chat and{" "}
            {Math.round(EASY_SHARE.agentic * 100)}% of agentic requests can go to a
            small model — validate on your own traffic.
          </p>

          {displayReport.lines.map((line) => (
            <div key={line.lineId}>
              <h3>
                {line.label}: {line.currentModelName} {formatUSD(line.currentCost)}/mo →{" "}
                {formatUSD(line.optimizedCost)}/mo
              </h3>
              <p className="muted">{line.recommendation}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Top model options (single-model, with cache + batch)</th>
                      <th scope="col">Tier</th>
                      <th scope="col" className="num">Est. / month</th>
                      <th scope="col">Trade-off</th>
                    </tr>
                  </thead>
                  <tbody>
                    {line.topOptions.map((option, optionIndex) => (
                      <tr key={option.modelId} className={optionIndex === 0 ? "winner-row" : undefined}>
                        <td>{option.modelName}
                          {optionIndex === 0 && <span className="winner-badge">cheapest fit</span>}
                          <div className="muted small">{option.provider}</div></td>
                        <td><span className={`tier-badge tier-${option.tier}`}>Tier {option.tier}/4</span></td>
                        <td className="num">{formatUSD(option.monthlyCost)}
                          {line.currentCost > 0 && (
                            <span className={`delta-badge${option.monthlyCost < line.currentCost ? " down" : " up"}`}>
                              {option.monthlyCost < line.currentCost
                                ? Math.round((1 - option.monthlyCost / line.currentCost) * 100) === 0
                                  ? "0%"
                                  : `−${Math.round((1 - option.monthlyCost / line.currentCost) * 100)}%`
                                : `+${Math.round((option.monthlyCost / line.currentCost - 1) * 100)}%`}
                            </span>
                          )}
                        </td>
                        <td className="muted">{option.tradeoff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {report.verdict === "big-savings" && (
            <div className="cta-box">
              <h3>Saving over $1,000/month? Meterline can capture more.</h3>
              <p className="muted">
                At this scale, committed-use capacity (modelled here at 20% off
                list) is worth a conversation. Save your report below and tick
                “book a call” — no obligation, and the report is yours either way.
              </p>
            </div>
          )}
          {report.verdict === "already-efficient" && (
            <div className="cta-box">
              <h3>Honestly? Your setup already looks efficient.</h3>
              <p className="muted">
                We found under $50/month of verifiable savings, so we will not
                invent a bigger number. Leave your email below for price-drop
                alerts on your stack instead — if a cheaper model lands, we rerun
                your numbers and tell you.
              </p>
            </div>
          )}

          <h3 style={{ marginTop: 26 }}>Save &amp; share this report</h3>
          <p className="muted small">
            The public link shows models, volumes and savings — never your email
            or company. Email is only asked now, after your results.
          </p>
          <div className="share-layout">
            <ShareCardPreview report={displayReport} includeMeterline={includeMeterline} scenario={scenarioQuality !== null} />
            <div>
          <div className="grid">
            <div>
              <label htmlFor="lead-email">Email</label>
              <input
                id="lead-email" type="email" autoComplete="email"
                value={lead.email}
                onChange={(e) => setLead({ ...lead, email: e.target.value })}
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label htmlFor="lead-company">Company (optional)</label>
              <input
                id="lead-company" autoComplete="organization"
                value={lead.company}
                onChange={(e) => setLead({ ...lead, company: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="lead-role">Role (optional)</label>
              <input
                id="lead-role"
                value={lead.role}
                onChange={(e) => setLead({ ...lead, role: e.target.value })}
                placeholder="e.g. Founding engineer"
              />
            </div>
            <div>
              <label htmlFor="lead-band">Monthly LLM spend</label>
              <select
                id="lead-band"
                value={lead.spendBand}
                onChange={(e) => setLead({ ...lead, spendBand: e.target.value })}
              >
                <option value="unknown">Prefer not to say</option>
                <option value="under-500">Under $500</option>
                <option value="500-5000">$500 – $5,000</option>
                <option value="5000-25000">$5,000 – $25,000</option>
                <option value="25000-plus">$25,000+</option>
              </select>
            </div>
          </div>
            </div>
          </div>
          <div className="row">
            <button className="btn" type="button" disabled={leadBusy} onClick={() => submitLead("report")}>
              {leadBusy ? "Saving…" : "Email me this report"}
            </button>
            {report.verdict === "big-savings" && (
              <button className="btn secondary" type="button" disabled={leadBusy} onClick={() => submitLead("call")}>
                Save + book a Meterline call
              </button>
            )}
            {report.verdict === "already-efficient" && (
              <button className="btn secondary" type="button" disabled={leadBusy} onClick={() => submitLead("price-alerts")}>
                Alert me on price drops
              </button>
            )}
            <button className="btn secondary" type="button" disabled={shareBusy} onClick={() => void createShareLink()}>
              {shareBusy ? "Creating link…" : "Create share link"}
            </button>
          </div>
          {leadMessage && (
            <div className={`notice ${leadMessage.kind}`} role="status">{leadMessage.text}</div>
          )}
          {shareUrl && (
            <div className="notice ok" role="status">
              Public report: <a href={shareUrl}>{shareUrl}</a>{" "}
              <button
                className="btn secondary small"
                type="button"
                onClick={() => { void navigator.clipboard?.writeText(shareUrl); pushToast("Report link copied."); }}
              >
                Copy
              </button>
            </div>
          )}
        </section>
      )}

      <section className="panel reveal" id="how">
        <div className="section-eyebrow"><span>{showResults && report ? "05" : "04"}</span> Method</div>
        <h2>How it works</h2>
        <p className="sub">
          The engine decides in a fixed order, so savings never double-count.
          Each step is measured against the previous one.
        </p>
        <EnginePipeline />
        <p className="muted" style={{ marginTop: 22 }}>
          TokenTrim checks four levers in a fixed order — route easy requests to a
          small model, downgrade what remains to the cheapest model that meets
          your quality bar, cache the repeated prefix, then batch what can wait.
          Every price traces to an official provider pricing page checked on
          21 Dec 2026; where a provider does not publish a cache price, we claim
          no caching saving rather than guessing. Meterline savings assume a flat
          20% off list for committed capacity and are shown separately.
        </p>
      </section>

      <section className="panel reveal" id="catalog" aria-labelledby="catalog-heading">
        <div className="section-eyebrow"><span>{showResults && report ? "06" : "05"}</span> Model catalog</div>
        <h2 id="catalog-heading">The price spread is the opportunity</h2>
        <p className="sub">
          Flagship vs smallest model in every provider group we track. When the
          small model is 10–80× cheaper per token, sending it the easy traffic
          is where the money is.
        </p>
        <CatalogVisual />
      </section>

      <section className="panel faq reveal" id="faq">
        <div className="section-eyebrow"><span>{showResults && report ? "07" : "06"}</span> Questions</div>
        <h2>FAQ</h2>
        <div className="faq-grid">
          <details className="faq-item" open>
            <summary>How accurate are these numbers?</summary>
            <p>They are list-price estimates from your volumes, not a bill prediction. Token counts vary by tokenizer, and quality must be validated on your prompts before switching.</p>
          </details>
          <details className="faq-item">
            <summary>What data do you store?</summary>
            <p>Only what you submit: workload lines for a shareable report, and your email/company if you ask us to save it. The public link strips email and company.</p>
          </details>
          <details className="faq-item">
            <summary>Does the AI decide my savings?</summary>
            <p>No. AI only turns your description into form fields. Every calculation is deterministic code you can audit in the repository.</p>
          </details>
          <details className="faq-item">
            <summary>What if I already optimise?</summary>
            <p>Tell us per workload line, and we measure savings against that baseline. If there is little left, we say so.</p>
          </details>
          <details className="faq-item">
            <summary>Will a cheaper model hurt quality?</summary>
            <p>It can. That is why every line has a quality requirement, recommendations respect a tier floor per task, and routing only sends the easiest share to a small model. Treat the audit as a shortlist to validate on your own prompts — run your eval set against the recommended model before switching production traffic.</p>
          </details>
          <details className="faq-item">
            <summary>What is Meterline?</summary>
            <p>A fictional company in this assignment brief, selling discounted committed-use LLM capacity with a routing gateway. TokenTrim is the free audit tool that finds teams who would benefit.</p>
          </details>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-brand">
          <div className="brand">
            <span className="mark" aria-hidden="true">T</span>
            <span>Token<span className="grad">Trim</span></span>
            <span className="by">by Meterline</span>
          </div>
          <p>Free LLM cost audit: routing, model downgrades, prompt caching and batch pricing from published list prices.</p>
        </div>
        <nav className="footer-col" aria-label="Product">
          <h3>Product</h3>
          <a href="#simulator">Live simulator</a>
          <a href="#audit">Run the audit</a>
          <a href="#how">How it works</a>
          <a href="#catalog">Model prices</a>
        </nav>
        <div className="footer-col">
          <h3>Method</h3>
          <span>Deterministic engine, no LLM math</span>
          <span>Prices checked 21 Dec 2026</span>
          <span>Meterline modelled at 20% off list</span>
          <span>No login; email after results</span>
        </div>
        <div className="footer-col">
          <h3>Disclosure</h3>
          <span>Meterline is a fictional company in the Credex Web Development Intern Assignment (Round 1) brief.</span>
          <span>Re-verify prices before committing spend.</span>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Meterline (fictional company — Credex assignment)</span>
          <nav aria-label="Footer">
            <a href="#simulator">Simulator</a>
            <a href="#audit">Run the audit</a>
            <a href="#catalog">Model prices</a>
            <a href="#faq">FAQ</a>
          </nav>
        </div>
      </footer>
      <div className="grain" aria-hidden="true" />
      <CursorRing />
      <EstimateBar
        report={report}
        visible={estimateVisible}
        onCalculate={calculate}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions} />
      <Toasts toasts={toasts} />
    </main>
  );
}
