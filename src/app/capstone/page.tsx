import type { ReactNode } from "react";
import { ComingSoon } from "@/components/ComingSoon";
import type { Outcome } from "@/lib/capstone-helpers";
import { simulateAll } from "@/lib/capstone-simulate";
import { loadLatest } from "@/lib/capstone-store";

export const metadata = { title: "Capstone" };

// Freshness contract: re-render on every request, so the report never serves
// a cached copy from before the decision service answered.
export const dynamic = "force-dynamic";

const BINS = 40;

export default async function CapstonePage() {
  const latest = await loadLatest();

  if (!latest) {
    return (
      <ComingSoon
        lane={5}
        title="Capstone"
        description="The report for which shop to work at next quarter. It appears after my own problem has been answered."
      />
    );
  }

  const { probe, answer } = latest;
  const simulated = simulateAll(probe);
  const params = probe.scenario.params;
  const reader = String(params.reader);
  const unit = String(params.unit);
  const periodName = String(params.periodName);
  const periodLength = Number(params.periodLength);
  const periodUnit = String(params.periodUnit);
  const runs = Number(params.runs);
  const atLeast = probe.limit.atLeast;
  const maxChance = probe.limit.maxChance;

  const chosen = probe.candidates.find((c) => c.id === answer.action) ?? probe.candidates[0];
  const chosenOutcome = answer.outcomes[answer.action] ?? answer.outcomes[chosen.id];

  const shops = probe.candidates.map((c) => ({
    id: c.id,
    label: c.label,
    chosen: c.id === answer.action,
    outcome: answer.outcomes[c.id],
    values: simulated ? simulated[c.id] : null,
  }));

  const histogram =
    simulated && shops.every((s) => s.values)
      ? buildHistogram(
          shops.map((s) => s.values as number[]),
          atLeast,
        )
      : null;

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
        Lane 5 · live decision service
      </p>
      <h1 className="mt-3 text-4xl font-bold">Recommendation</h1>
      {/* TODO(yours): the recommendation, as a sentence the reader could act on. */}
      <SentenceSlot attr="recommendation" />

      <p className="mt-8 text-3xl font-bold tracking-tight">{chosen.label}</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <Stat label="Reader" value={reader} />
        <Stat label="Shop" value={chosen.label} />
        <Stat label="Action" attr="action" value={answer.action} />
        <Stat
          label={periodName.charAt(0).toUpperCase() + periodName.slice(1)}
          value={whole(periodLength)}
          detail={periodUnit}
        />
        <Stat
          label="Typical result"
          attr="typical-result"
          value={whole(chosenOutcome.typical)}
          detail={unit}
        />
        <Stat
          label="Likely range"
          value={`${whole(chosenOutcome.low)} to ${whole(chosenOutcome.high)}`}
          detail={unit}
        />
        <Stat
          label="Chance of falling short"
          attr="chance-short"
          value={percent(chosenOutcome.chanceShort)}
        />
        <Stat label="Allowed chance" value={percent(maxChance)} />
        <Stat label="At least" value={whole(atLeast)} detail={unit} />
        <Stat label="Runs" value={whole(runs)} />
      </dl>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">Why not the other shop</h2>
        {/* TODO(yours): why the other shop is not the one to work at. */}
        <SentenceSlot />

        {histogram ? (
          <figure
            data-capstone="outcome-chart"
            className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface p-4"
          >
            <OutcomeChart
              shops={shops.map((s, i) => ({
                label: s.label,
                chosen: s.chosen,
                counts: histogram.counts[i],
              }))}
              edges={histogram.edges}
              lo={histogram.lo}
              hi={histogram.hi}
              yMax={histogram.yMax}
              atLeast={atLeast}
              unit={unit}
            />
          </figure>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
            TODO: outcome chart
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {shops.map((s) => (
            <ShopNumbers key={s.id} shop={s} unit={unit} />
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">How sure {reader} can be</h2>
        {/* TODO(yours): how sure the reader can be. The sentence needs at least one number. */}
        <SentenceSlot attr="uncertainty" />
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Stat
            label="Ahead of the other shop"
            value={percent(answer.chanceActionBeatsOther)}
          />
          <Stat
            label="Likely range"
            value={`${whole(chosenOutcome.low)} to ${whole(chosenOutcome.high)}`}
            detail={unit}
          />
          <Stat label="Chance of falling short" value={percent(chosenOutcome.chanceShort)} />
          <Stat label="Allowed chance" value={percent(maxChance)} />
        </dl>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">Where the numbers come from</h2>
        {/* TODO(yours): where the history and the recipe come from. */}
        <SentenceSlot />

        <h3 className="mt-8 text-xl font-bold">Past days</h3>
        {/* History chart — next request. */}
        <div className="mt-3 rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          TODO: history chart
        </div>

        <h3 className="mt-8 text-xl font-bold">The recipe</h3>
        {/* Recipe drawing and the numbered list of plain sentences — next request. */}
        <div className="mt-3 rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          TODO: recipe
        </div>
      </section>
    </main>
  );
}

function SentenceSlot({ attr }: { attr?: string }) {
  return (
    <p
      {...(attr ? { "data-capstone": attr } : {})}
      className="mt-4 max-w-prose rounded-lg border border-dashed border-line bg-surface px-4 py-3 text-sm text-muted"
    >
      TODO(yours): write this sentence.
    </p>
  );
}

function Stat({
  label,
  value,
  detail,
  attr,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  attr?: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">
        {attr ? <span data-capstone={attr}>{value}</span> : value}
        {detail ? <span className="ml-2 text-base font-normal text-muted">{detail}</span> : null}
      </dd>
    </div>
  );
}

function ShopNumbers({
  shop,
  unit,
}: {
  shop: { label: string; chosen: boolean; outcome: Outcome };
  unit: string;
}) {
  const { outcome } = shop;
  return (
    <div
      className={`rounded-lg border bg-surface px-4 py-3 ${shop.chosen ? "border-accent" : "border-line"}`}
    >
      <p className={`text-sm font-semibold ${shop.chosen ? "text-accent" : ""}`}>
        <span
          className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle"
          style={{
            background: shop.chosen ? "var(--accent)" : "var(--ink)",
            opacity: shop.chosen ? 1 : 0.4,
          }}
        />
        {shop.label}
        {shop.chosen ? " · chosen" : ""}
      </p>
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">Typical result</dt>
          <dd className="tabular-nums font-semibold">
            {whole(outcome.typical)} <span className="font-normal text-muted">{unit}</span>
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">Likely range</dt>
          <dd className="tabular-nums">
            {whole(outcome.low)} to {whole(outcome.high)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">Chance of falling short</dt>
          <dd className="tabular-nums">{percent(outcome.chanceShort)}</dd>
        </div>
      </dl>
    </div>
  );
}

function OutcomeChart({
  shops,
  edges,
  lo,
  hi,
  yMax,
  atLeast,
  unit,
}: {
  shops: { label: string; chosen: boolean; counts: number[] }[];
  edges: number[];
  lo: number;
  hi: number;
  yMax: number;
  atLeast: number;
  unit: string;
}) {
  const W = 640;
  const m = { l: 68, r: 16, t: 28, b: 48 };
  const barH = 112;
  const nameH = 22;
  const gap = 26;
  const plotW = W - m.l - m.r;

  const panels = shops.map((shop, i) => {
    const top = m.t + i * (nameH + barH + gap);
    return { ...shop, nameY: top + 14, barTop: top + nameH, barBot: top + nameH + barH };
  });
  const last = panels[panels.length - 1];
  const H = last.barBot + m.b;

  const xAt = (v: number) => m.l + ((v - lo) / (hi - lo || 1)) * plotW;
  const yAt = (count: number, barTop: number) => barTop + barH - (count / yMax) * barH;
  const lx = xAt(atLeast);
  const label = `${whole(atLeast)} cars`;
  const labelOnLeft = lx > W - m.r - 130;
  const yTicks = [yMax, yMax / 2, 0];
  const xTicks = axisTicks(lo, hi, 5);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full min-w-[640px] text-ink"
      role="img"
      aria-label={`${shops.map((s) => s.label).join(" and ")}. Line at ${label}.`}
      style={{ fontFamily: "inherit" }}
    >
      {xTicks.map((tick) => (
        <line
          key={tick}
          x1={xAt(tick)}
          x2={xAt(tick)}
          y1={panels[0].barTop}
          y2={last.barBot}
          stroke="var(--line)"
        />
      ))}
      {panels.map((panel) => (
        <g key={panel.label}>
          {panel.counts.map((count, i) => {
            const x0 = xAt(edges[i]);
            const x1 = xAt(edges[i + 1]);
            const y = yAt(count, panel.barTop);
            const h = panel.barBot - y;
            if (h <= 0) return null;
            return (
              <rect
                key={i}
                x={x0}
                y={y}
                width={Math.max(0, x1 - x0 - 1)}
                height={h}
                fill={panel.chosen ? "var(--accent)" : "var(--ink)"}
                fillOpacity={panel.chosen ? 0.9 : 0.4}
              />
            );
          })}
          <line x1={m.l} x2={W - m.r} y1={panel.barBot} y2={panel.barBot} stroke="var(--line)" />
          {yTicks.map((tick) => (
            <text
              key={tick}
              x={m.l - 8}
              y={yAt(tick, panel.barTop) + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.7}
            >
              {whole(tick)}
            </text>
          ))}
        </g>
      ))}
      <line
        x1={lx}
        x2={lx}
        y1={18}
        y2={last.barBot}
        stroke="var(--ink)"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />
      {panels.map((panel) => {
        const name = panel.chosen ? `${panel.label} · chosen` : panel.label;
        return (
          <g key={`${panel.label}-name`}>
            <rect x={m.l} y={panel.nameY - 12} width={name.length * 7.2 + 8} height={16} fill="var(--surface)" />
            <text
              x={m.l}
              y={panel.nameY}
              fontSize={13}
              fontWeight={panel.chosen ? 700 : 500}
              fill={panel.chosen ? "var(--accent)" : "currentColor"}
            >
              {name}
            </text>
          </g>
        );
      })}
      <rect
        x={labelOnLeft ? lx - label.length * 6.6 - 10 : lx + 2}
        y={4}
        width={label.length * 6.6 + 8}
        height={16}
        fill="var(--surface)"
      />
      <text
        x={labelOnLeft ? lx - 6 : lx + 6}
        y={16}
        textAnchor={labelOnLeft ? "end" : "start"}
        fontSize={12}
        fontWeight={700}
        fill="currentColor"
      >
        {label}
      </text>
      {xTicks.map((tick) => (
        <text
          key={tick}
          x={xAt(tick)}
          y={last.barBot + 18}
          textAnchor="middle"
          fontSize={11}
          fill="currentColor"
          opacity={0.7}
        >
          {whole(tick)}
        </text>
      ))}
      <text
        x={m.l + plotW / 2}
        y={H - 8}
        textAnchor="middle"
        fontSize={12}
        fill="currentColor"
      >
        {unit}
      </text>
      <text
        x={16}
        y={(panels[0].barTop + last.barBot) / 2}
        textAnchor="middle"
        fontSize={11}
        fill="currentColor"
        opacity={0.7}
        transform={`rotate(-90 16 ${(panels[0].barTop + last.barBot) / 2})`}
      >
        runs
      </text>
    </svg>
  );
}

function buildHistogram(groups: number[][], atLeast: number) {
  let lo = atLeast;
  let hi = atLeast;
  for (const values of groups) {
    for (const v of values) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  if (!(hi > lo)) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.05;
  lo -= pad;
  hi += pad;
  const width = (hi - lo) / BINS;
  const edges = Array.from({ length: BINS + 1 }, (_, i) => lo + i * width);
  const counts = groups.map((values) => {
    const bins = Array.from({ length: BINS }, () => 0);
    for (const v of values) {
      let i = Math.floor((v - lo) / width);
      if (i < 0) i = 0;
      if (i >= BINS) i = BINS - 1;
      bins[i] += 1;
    }
    return bins;
  });
  let peak = 1;
  for (const bins of counts) {
    for (const n of bins) if (n > peak) peak = n;
  }
  return { lo, hi, edges, counts, yMax: niceCeil(peak) };
}

function niceStep(rough: number): number {
  if (!Number.isFinite(rough) || rough <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const fraction = rough / pow;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * pow;
}

function niceCeil(value: number): number {
  const step = niceStep(value / 4 || 1);
  return Math.max(step, Math.ceil(value / step) * step);
}

function axisTicks(lo: number, hi: number, count: number): number[] {
  const step = niceStep((hi - lo) / Math.max(1, count - 1));
  const start = Math.ceil(lo / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= hi + step * 1e-6; v += step) ticks.push(v);
  return ticks;
}

function whole(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function percent(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
}
