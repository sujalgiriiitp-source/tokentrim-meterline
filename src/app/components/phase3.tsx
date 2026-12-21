"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatUSD, type Report } from "@/lib/engine";

/* ---------------- Hero canvas particle network ---------------- */

export function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = true;
    let visible = true;
    let w = 0;
    let h = 0;
    const mouse = { x: -9999, y: -9999 };
    type Node = { x: number; y: number; vx: number; vy: number; r: number; hue: number };
    let nodes: Node[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.max(36, Math.round((w * h) / 16000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: 1 + Math.random() * 1.8,
        hue: Math.random(),
      }));
    };

    const LINK = 130;
    const draw = () => {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      ctx.clearRect(0, 0, w, h);
      for (const n of nodes) {
        // Gentle mouse attraction/repulsion blend: nodes drift toward cursor slightly.
        const dx = mouse.x - n.x;
        const dy = mouse.y - n.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 180 && dist > 1) {
          n.vx += (dx / dist) * 0.012;
          n.vy += (dy / dist) * 0.012;
        }
        n.vx *= 0.985;
        n.vy *= 0.985;
        // Keep a minimum drift so the field never freezes.
        if (Math.abs(n.vx) < 0.05) n.vx += (Math.random() - 0.5) * 0.02;
        if (Math.abs(n.vy) < 0.05) n.vy += (Math.random() - 0.5) * 0.02;
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -10) n.x = w + 10;
        if (n.x > w + 10) n.x = -10;
        if (n.y < -10) n.y = h + 10;
        if (n.y > h + 10) n.y = -10;
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < LINK * LINK) {
            const alpha = (1 - Math.sqrt(d2) / LINK) * 0.28;
            ctx.strokeStyle = `rgba(94, 234, 212, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (const n of nodes) {
        const color =
          n.hue < 0.45
            ? "rgba(46,230,200,0.9)"
            : n.hue < 0.8
              ? "rgba(124,140,255,0.9)"
              : "rgba(192,132,252,0.9)";
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    };

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    resize();
    draw();
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    io.observe(canvas);
    window.addEventListener("resize", resize);
    canvas.parentElement?.addEventListener("pointermove", onPointer, { passive: true });
    canvas.parentElement?.addEventListener("pointerleave", onLeave);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
      canvas.parentElement?.removeEventListener("pointermove", onPointer);
      canvas.parentElement?.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="hero-canvas" aria-hidden="true" />;
}

/* ---------------- Waterfall chart ---------------- */

export function WaterfallChart({ report, includeMeterline = false }: { report: Report; includeMeterline?: boolean }) {
  const steps = useMemo(() => {
    const { routing, downgrade, caching, batch } = report.leverSavings;
    const start = report.currentMonthly;
    const values = [
      { label: "Current", value: start, kind: "total" as const },
      { label: "Routing", value: -routing, kind: "down" as const },
      { label: "Downgrade", value: -downgrade, kind: "down" as const },
      { label: "Caching", value: -caching, kind: "down" as const },
      { label: "Batch", value: -batch, kind: "down" as const },
      ...(includeMeterline
        ? [
            { label: "Meterline −20%", value: -(report.optimizedMonthly - report.meterlineMonthly), kind: "down" as const },
            { label: "With Meterline", value: report.meterlineMonthly, kind: "total" as const },
          ]
        : [{ label: "Optimized", value: report.optimizedMonthly, kind: "total" as const }]),
    ];
    let running = start;
    return values.map((s, i) => {
      if (i === 0) return { ...s, from: 0, to: start };
      if (s.kind === "total") return { ...s, from: 0, to: s.value };
      const from = running;
      running += s.value;
      return { ...s, from: running, to: from };
    });
  }, [report, includeMeterline]);

  const max = Math.max(1, report.currentMonthly);
  const W = 720;
  const H = 260;
  const padL = 8;
  const padR = 8;
  const padT = 34;
  const padB = 40;
  const plotH = H - padT - padB;
  const slot = (W - padL - padR) / steps.length;
  const barW = Math.min(84, slot * 0.62);
  const y = (v: number) => padT + plotH * (1 - v / max);
  const colors = ["#fb7185", "#2ee6c8", "#7c8cff", "#c084fc", "#f472b6", "#fbbf24", "#2ee6c8"];

  return (
    <figure className="waterfall">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Waterfall from current ${formatUSD(report.currentMonthly)} per month to ${includeMeterline ? `with Meterline ${formatUSD(report.meterlineMonthly)}` : `optimized ${formatUSD(report.optimizedMonthly)}`} per month: routing saves ${formatUSD(report.leverSavings.routing)}, downgrade ${formatUSD(report.leverSavings.downgrade)}, caching ${formatUSD(report.leverSavings.caching)}, batch ${formatUSD(report.leverSavings.batch)}${includeMeterline ? `, Meterline minus 20 percent saves a further ${formatUSD(report.optimizedMonthly - report.meterlineMonthly)}` : ""} per month.`}
      >
        <defs>
          <linearGradient id="wf-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={padL}
            x2={W - padR}
            y1={y(max * f)}
            y2={y(max * f)}
            className="wf-grid"
          />
        ))}
        {steps.map((s, i) => {
          const x = padL + slot * i + (slot - barW) / 2;
          const top = y(Math.max(s.from, s.to));
          const height = Math.max(3, Math.abs(y(s.from) - y(s.to)));
          const next = steps[i + 1];
          const label =
            s.kind === "total"
              ? `${formatUSD(s.value)}/mo`
              : s.value === 0
                ? "$0"
                : `−${formatUSD(Math.abs(s.value))}`;
          return (
            <g key={s.label} className="wf-step" style={{ animationDelay: `${i * 120}ms` }}>
              {next && (
                <line
                  x1={x + barW}
                  x2={padL + slot * (i + 1) + (slot - barW) / 2}
                  y1={s.kind === "total" && i === 0 ? y(s.to) : y(s.from)}
                  y2={s.kind === "total" && i === 0 ? y(s.to) : y(s.from)}
                  className="wf-connector"
                />
              )}
              <rect
                x={x}
                y={top}
                width={barW}
                height={height}
                rx={7}
                fill={colors[i]}
                opacity={s.kind === "total" ? 0.95 : 0.88}
              />
              <rect x={x} y={top} width={barW} height={height} rx={7} fill="url(#wf-grad)" />
              <text x={x + barW / 2} y={top - 9} textAnchor="middle" className="wf-value">
                {label}
              </text>
              <text x={x + barW / 2} y={H - 16} textAnchor="middle" className="wf-label">
                {s.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="muted small">
        Waterfall: each lever is measured against the previous step, so the four
        savings sum exactly to current − optimized. No double-counting.
        {includeMeterline &&
          ` The final Meterline step is 20% off the optimized ${formatUSD(report.optimizedMonthly)}/mo, reaching ${formatUSD(report.meterlineMonthly)}/mo.`}
      </figcaption>
    </figure>
  );
}

/* ---------------- Sticky live estimate bar ---------------- */

export function EstimateBar({
  report,
  visible,
  onCalculate,
}: {
  report: Report | null;
  visible: boolean;
  onCalculate: () => void;
}) {
  if (!report) return null;
  return (
    <div
      className={`estimate-bar${visible ? " show" : ""}`}
      role="region"
      aria-label="Live estimate from your current workload lines"
      aria-hidden={!visible}
    >
      <div className="estimate-inner">
        <span className="estimate-live"><span className="dot" aria-hidden="true" /> Live estimate</span>
        <span className="estimate-item">
          <span className="k">Current</span>
          <strong>{formatUSD(report.currentMonthly)}/mo</strong>
        </span>
        <span className="estimate-arrow" aria-hidden="true">→</span>
        <span className="estimate-item">
          <span className="k">Optimized</span>
          <strong className="good">{formatUSD(report.optimizedMonthly)}/mo</strong>
        </span>
        <span className="estimate-item save">
          <span className="k">Saving</span>
          <strong>{formatUSD(report.annualSavings)}/yr</strong>
        </span>
        <button
          className="btn small"
          type="button"
          onClick={onCalculate}
          tabIndex={visible ? 0 : -1}
        >
          Full audit →
        </button>
      </div>
    </div>
  );
}

/* ---------------- Command palette ---------------- */

export interface PaletteAction {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: PaletteAction[];
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<Element | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q),
    );
  }, [actions, query]);

  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setActive(0);
    }
  }

  useEffect(() => {
    if (open) {
      restoreRef.current = document.activeElement;
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (restoreRef.current instanceof HTMLElement) {
      restoreRef.current.focus();
      restoreRef.current = null;
    }
  }, [open ]);

  if (!open) return null;

  const choose = (action: PaletteAction | undefined) => {
    if (!action) return;
    onClose();
    // Let the dialog unmount before scrolling/focusing targets.
    requestAnimationFrame(() => action.run());
  };

  return (
    <div
      className="palette-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Quick actions"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(filtered.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            choose(filtered[active]);
          } else if (e.key === "Tab") {
            // Keep focus inside the palette (single input + listbox pattern).
            e.preventDefault();
            inputRef.current?.focus();
          }
        }}
      >
        <div className="palette-input-row">
          <span aria-hidden="true">⌘</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            placeholder="Jump to simulator, audit, catalog… or run an action"
            aria-label="Search quick actions"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={filtered[active] ? `palette-${filtered[active].id}` : undefined}
          />
          <kbd>esc</kbd>
        </div>
        <ul className="palette-list" id="palette-list" role="listbox" aria-label="Quick actions">
          {filtered.length === 0 && <li className="palette-empty">No matching action.</li>}
          {filtered.map((action, i) => (
            <li
              key={action.id}
              id={`palette-${action.id}`}
              role="option"
              aria-selected={i === active}
              className={`palette-item${i === active ? " active" : ""}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(action)}
            >
              <span>{action.label}</span>
              <span className="palette-hint">{action.hint}</span>
            </li>
          ))}
        </ul>
        <div className="palette-foot" aria-hidden="true">
          <span>↑↓ navigate</span><span>↵ select</span><span>esc close</span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Toasts ---------------- */

export interface Toast {
  id: number;
  text: string;
}

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div className="toast" key={t.id} role="status">
          <span className="toast-check" aria-hidden="true">✓</span>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Intake skeleton ---------------- */

export function IntakeSkeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Extracting workload fields">
      <div className="skeleton-line w40" />
      <div className="skeleton-grid">
        <div className="skeleton-box" />
        <div className="skeleton-box" />
        <div className="skeleton-box" />
        <div className="skeleton-box" />
      </div>
      <p className="muted small">Reading your description and extracting workload fields…</p>
    </div>
  );
}

/* ---------------- Share report-card preview ---------------- */

export function ShareCardPreview({
  report,
  includeMeterline = false,
  scenario = false,
}: {
  report: Report;
  includeMeterline?: boolean;
  scenario?: boolean;
}) {
  // Numbers sync with the headline above (scenario + Meterline toggle), so
  // the whole screen reconciles; the note below clarifies what the actual
  // public link contains.
  const optimized = includeMeterline ? report.meterlineMonthly : report.optimizedMonthly;
  const monthlySaving = Math.max(0, report.currentMonthly - optimized);
  const annualSaving = monthlySaving * 12;
  const pct =
    report.currentMonthly > 0
      ? Math.round((monthlySaving / report.currentMonthly) * 100)
      : 0;
  return (
    <div className="share-card" aria-label="Preview of the public report card that will be shared">
      <div className="share-card-head">
        <span className="share-brand">TokenTrim <span>by Meterline</span></span>
        <span className="share-badge">{scenario || includeMeterline ? "Scenario preview" : "Public report"}</span>
      </div>
      <div className="share-save">{formatUSD(annualSaving)}/yr</div>
      <p className="share-sub">potential LLM saving found ({pct === 0 ? "0%" : `−${pct}%`} of current bill)</p>
      <div className="share-rows">
        <span>Current <strong className="strike">{formatUSD(report.currentMonthly)}/mo</strong></span>
        <span>{includeMeterline ? "With Meterline −20%" : "Optimized"} <strong>{formatUSD(optimized)}/mo</strong></span>
      </div>
      <div className="share-models">
        {report.lines.slice(0, 3).map((l) => (
          <span key={l.lineId} className="share-chip">
            {l.label}: {l.currentModelName} → {l.recommendedModelName}
          </span>
        ))}
      </div>
      <p className="share-note">
        {scenario || includeMeterline
          ? "Preview synced to the scenario/toggle above so the numbers match the headline. The public link itself shows your as-entered audit (models, volumes, savings) — never your email or company."
          : "This is what the public link shows: models, volumes and savings. Your email and company are never on it."}
      </p>
    </div>
  );
}

/* ---------------- Cursor follower ring ---------------- */

export function CursorRing() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(hover: none), (pointer: coarse)").matches
    ) {
      el.style.display = "none";
      return;
    }
    let x = -100;
    let y = -100;
    let tx = -100;
    let ty = -100;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    };
    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      el.classList.add("on");
      const interactive = (e.target as HTMLElement).closest(
        "a, button, input, select, textarea, summary, .chip, .scenario-btn, [role='option']",
      );
      el.classList.toggle("grow", Boolean(interactive));
    };
    const onLeave = () => el.classList.remove("on");
    raf = requestAnimationFrame(loop);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <div ref={ref} className="cursor-ring" aria-hidden="true" />;
}

/* ---------------- Keyword marquee ---------------- */

const MARQUEE_ITEMS = [
  "Routing",
  "Model downgrade",
  "Prompt caching",
  "Batch pricing",
  "OpenAI",
  "Anthropic",
  "Gemini",
  "Mistral",
  "DeepSeek",
  "Open-weight",
  "No double-counting",
  "List-price math",
] as const;

export function Marquee() {
  const row = (hidden: boolean) => (
    <span aria-hidden={hidden || undefined}>
      {MARQUEE_ITEMS.map((item) => (
        <span key={item}>
          {item} <b aria-hidden="true">✦</b>
        </span>
      ))}
    </span>
  );
  return (
    <div className="marquee" aria-label="Savings levers and providers covered">
      <div className="marquee-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
