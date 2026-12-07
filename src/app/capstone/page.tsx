import type { ReactNode } from "react";
import { ComingSoon } from "@/components/ComingSoon";
import type { CapstoneProbe, DagNode, Outcome } from "@/lib/capstone-helpers";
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
      <p data-capstone="recommendation" className="mt-4 max-w-prose">
        I think Patrick should work at Shop 2 because it is expected to fix 5,036 cars during the
        quarter. It also only has a 3.8% chance of falling short of the goal, which makes it the
        safer choice.
      </p>

      <table className="mt-4 text-sm text-muted">
        <tbody>
          <tr>
            <th scope="row" className="py-0.5 pr-6 text-left font-normal">
              Action
            </th>
            <td data-capstone="action" className="py-0.5 font-medium text-ink">
              {answer.action}
            </td>
          </tr>
          <tr>
            <th scope="row" className="py-0.5 pr-6 text-left font-normal">
              Typical result
            </th>
            <td data-capstone="typical-result" className="py-0.5 tabular-nums font-medium text-ink">
              {whole(answer.outcomes[answer.action].typical)}
            </td>
          </tr>
          <tr>
            <th scope="row" className="py-0.5 pr-6 text-left font-normal">
              Chance of falling short
            </th>
            <td data-capstone="chance-short" className="py-0.5 tabular-nums font-medium text-ink">
              {Math.round(answer.outcomes[answer.action].chanceShort * 100)} in 100
            </td>
          </tr>
        </tbody>
      </table>

      <p className="mt-8 text-3xl font-bold tracking-tight">{chosen.label}</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <Stat label="Reader" value={reader} />
        <Stat label="Shop" value={chosen.label} />
        <Stat label="Action" value={answer.action} />
        <Stat
          label={periodName.charAt(0).toUpperCase() + periodName.slice(1)}
          value={whole(periodLength)}
          detail={periodUnit}
        />
        <Stat label="Typical result" value={whole(chosenOutcome.typical)} detail={unit} />
        <Stat
          label="Likely range"
          value={`${whole(chosenOutcome.low)} to ${whole(chosenOutcome.high)}`}
          detail={unit}
        />
        <Stat label="Chance of falling short" value={percent(chosenOutcome.chanceShort)} />
        <Stat label="Allowed chance" value={percent(maxChance)} />
        <Stat label="At least" value={whole(atLeast)} detail={unit} />
        <Stat label="Runs" value={whole(runs)} />
      </dl>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">Why not Shop 1</h2>
        <p className="mt-4 max-w-prose">
          Shop 1 has a higher average of 5,112 cars compared to Shop 2&apos;s 5,036. However, Shop 1
          has a 15.6% chance of falling short, which is higher than the 10% allowed. Even though
          Shop 1 could fix more cars, Shop 2 is less risky.
        </p>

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
        <h2 className="text-2xl font-bold">How sure we are</h2>
        <p data-capstone="uncertainty" className="mt-4 max-w-prose">
          Patrick can expect Shop 2 to fix around 4,863 to 5,209 cars this quarter. Shop 1 has a
          wider range of 4,689 to 5,530 cars, which makes its results less predictable. Shop 2 does
          better than Shop 1 about 40 out of 100 times. Shop 1&apos;s results with Patrick are also
          based on only 3 days of information, so more data would help make a better comparison.
        </p>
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
        <h2 className="text-2xl font-bold">What would change this</h2>
        <p className="mt-4 max-w-prose">
          I might change my recommendation if we had more data showing that Patrick does better at
          Shop 1. I would also reconsider if Shop 1&apos;s chances of falling short went down to 10%
          or less.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">Where the numbers come from</h2>

        <h3 className="mt-8 text-xl font-bold">Past days</h3>
        <figure
          data-capstone="all-data-chart"
          data-points={probe.history.length}
          className="mt-3 rounded-lg border border-line bg-surface p-3"
        >
          <HistoryChart history={probe.history} />
        </figure>

        <h3 className="mt-8 text-xl font-bold">The recipe</h3>
        <figure
          data-capstone="dag"
          data-nodes={probe.dag.nodes.length}
          className="mt-3 rounded-lg border border-line bg-surface p-3"
        >
          <RecipeDiagram probe={probe} />
        </figure>
      </section>
    </main>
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

function shopNumber(node: DagNode): number {
  if (node.option) {
    const fromOption = /(\d+)/.exec(node.option);
    if (fromOption) return Number(fromOption[1]);
  }
  const fromPlain = /Shop\s+(\d+)/.exec(node.plain);
  if (!fromPlain) throw new Error("a recipe box does not name a shop");
  return Number(fromPlain[1]);
}

function patrickIsThere(plain: string): boolean {
  if (/without Patrick/i.test(plain)) return false;
  if (/with Patrick/i.test(plain)) return true;
  throw new Error("a recipe box does not say whether Patrick is there");
}

function recipeKind(node: DagNode): "average" | "daily" | "total" {
  if (node.repeat === "result") return "total";
  if (node.repeat === "daily" || node.repeat === "weekly") return "daily";
  return "average";
}

function incoming(probe: CapstoneProbe, id: string): DagNode[] {
  const byId = new Map(probe.dag.nodes.map((node) => [node.id, node]));
  return probe.dag.edges
    .filter(([, to]) => to === id)
    .map(([from]) => {
      const node = byId.get(from);
      if (!node) throw new Error("a recipe arrow points at a missing box");
      return node;
    });
}

type RecipeBox = {
  n: number;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  sentence: string;
};

function layoutRecipe(probe: CapstoneProbe): { boxes: RecipeBox[]; arrows: [string, string][] } {
  const period = String(probe.scenario.params.periodName);
  const periodLength = Number(probe.scenario.params.periodLength);
  const labelFor = (shop: number) =>
    probe.candidates.find((c) => c.id === `shop-${shop}`)?.label ?? `Shop ${shop}`;

  const totals = probe.dag.nodes
    .filter((node) => recipeKind(node) === "total")
    .sort((a, b) => shopNumber(a) - shopNumber(b));
  const middle = totals.flatMap((total) =>
    incoming(probe, total.id).sort((a, b) => shopNumber(a) - shopNumber(b)),
  );
  const top = middle.map((daily) => {
    const averages = incoming(probe, daily.id).filter((node) => recipeKind(node) === "average");
    if (averages.length !== 1) throw new Error("each daily box needs one average above it");
    return averages[0];
  });
  const ordered = [...top, ...middle, ...totals];
  if (ordered.length !== probe.dag.nodes.length) {
    throw new Error("the recipe diagram did not place every box");
  }

  const W = 360;
  const boxW = 80;
  const boxH = 74;
  const gap = (W - boxW * 4) / 5;
  const colX = (i: number) => gap + i * (boxW + gap);
  const topY = 4;
  const midY = topY + boxH + 32;
  const botY = midY + boxH + 40;
  const botW = boxW * 2 + gap - 12;

  const sentences = (node: DagNode): string => {
    const shop = labelFor(shopNumber(node));
    if (recipeKind(node) === "average") {
      const who = patrickIsThere(node.plain) ? "with Patrick" : "without Patrick";
      return `${shop}'s uncertain average of cars per day ${who} rests on ${node.basedOn} past days and stands for the whole ${period}.`;
    }
    if (recipeKind(node) === "daily") {
      const who = patrickIsThere(node.plain) ? "when Patrick is there" : "when Patrick is not there";
      return `On the days of the ${period}, this is how many cars ${shop} fixes ${who}.`;
    }
    return `This total is the cars both shops fix over the ${periodLength} days of the ${period} if Patrick works at ${shop}.`;
  };

  const linesFor = (node: DagNode): string[] => {
    const shop = labelFor(shopNumber(node));
    if (recipeKind(node) === "total") return ["total at", shop];
    if (recipeKind(node) === "average") {
      return [shop, "average", patrickIsThere(node.plain) ? "with him" : "without him"];
    }
    const there = patrickIsThere(node.plain);
    const who = there ? (shopNumber(node) === 1 ? "with Patrick" : "with him") : "without him";
    return [shop, who];
  };

  const place = (node: DagNode, n: number, x: number, y: number, w: number): RecipeBox => ({
    n,
    id: node.id,
    x,
    y,
    w,
    h: boxH,
    lines: linesFor(node),
    sentence: sentences(node),
  });

  const boxes: RecipeBox[] = [
    ...top.map((node, i) => place(node, i + 1, colX(i), topY, boxW)),
    ...middle.map((node, i) => place(node, i + 5, colX(i), midY, boxW)),
    ...totals.map((node, i) =>
      place(node, i + 9, colX(i * 2) + (boxW * 2 + gap - botW) / 2, botY, botW),
    ),
  ];

  return { boxes, arrows: probe.dag.edges };
}

function RecipeDiagram({ probe }: { probe: CapstoneProbe }) {
  const { boxes, arrows } = layoutRecipe(probe);
  const byId = new Map(boxes.map((box) => [box.id, box]));
  const width = 360;
  const height = Math.max(...boxes.map((box) => box.y + box.h)) + 6;

  return (
    <>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label="Recipe of the quarter: ten boxes, with arrows from each average down to the day beneath it, and from those days to the two totals."
        className="block h-auto text-ink"
        style={{ fontFamily: "inherit" }}
      >
        <defs>
          <marker
            id="recipe-arrow"
            viewBox="0 0 10 10"
            markerWidth="7"
            markerHeight="7"
            refX="9"
            refY="5"
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--ink)" />
          </marker>
        </defs>
        {arrows.map(([from, to]) => {
          const source = byId.get(from);
          const target = byId.get(to);
          if (!source || !target) throw new Error("a recipe arrow is missing a box");
          const x1 = source.x + source.w / 2;
          const y1 = source.y + source.h;
          const sameColumn = Math.abs(source.x - target.x) < 1 && source.w === target.w;
          const x2 = sameColumn ? x1 : target.x + (x1 < target.x + target.w / 2 ? target.w * 0.32 : target.w * 0.68);
          const y2 = target.y - 1;
          return (
            <line
              key={`${from}-${to}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--ink)"
              strokeWidth={1.25}
              markerEnd="url(#recipe-arrow)"
            />
          );
        })}
        {boxes.map((box) => {
          const textTop = box.y + (box.lines.length === 3 ? 16 : 22);
          return (
            <g key={box.n}>
              <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                rx={8}
                fill="var(--paper)"
                stroke="var(--line)"
              />
              <text
                x={box.x + box.w / 2}
                y={textTop}
                textAnchor="middle"
                fontSize={13}
                fontWeight={700}
                fill="var(--accent)"
              >
                {box.n}
              </text>
              {box.lines.map((line, i) => (
                <text
                  key={line}
                  x={box.x + box.w / 2}
                  y={textTop + 16 + i * 14}
                  textAnchor="middle"
                  fontSize={10}
                  fill="currentColor"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
        {boxes.map((box) => (
          <li key={box.n}>{box.sentence}</li>
        ))}
      </ol>
    </>
  );
}

const HISTORY_GROUPS = [
  { shop: 1, patrick: 1, lines: ["Shop 1", "with Patrick"] },
  { shop: 1, patrick: 0, lines: ["Shop 1", "without him"] },
  { shop: 2, patrick: 1, lines: ["Shop 2", "with him"] },
  { shop: 2, patrick: 0, lines: ["Shop 2", "without him"] },
] as const;

function HistoryChart({ history }: { history: Array<Record<string, number | string>> }) {
  const W = 360;
  const H = 292;
  const m = { l: 34, r: 8, t: 28, b: 48 };
  const plotW = W - m.l - m.r;
  const plotH = H - m.t - m.b;
  const yLo = 20;
  const yHi = 60;
  const lane = plotW / HISTORY_GROUPS.length;
  const yAt = (cars: number) => m.t + ((yHi - cars) / (yHi - yLo)) * plotH;
  const ticks = [20, 30, 40, 50, 60];

  const perGroup: number[][] = HISTORY_GROUPS.map(() => []);
  for (const row of history) {
    const gi = HISTORY_GROUPS.findIndex(
      (g) => g.shop === Number(row.shop) && g.patrick === Number(row.patrick),
    );
    if (gi < 0) {
      throw new Error("a history row does not belong to Shop 1 or Shop 2");
    }
    perGroup[gi].push(Number(row.cars));
  }

  const dots = perGroup.flatMap((carsList, gi) => {
    const totals = new Map<number, number>();
    for (const cars of carsList) totals.set(cars, (totals.get(cars) ?? 0) + 1);
    const seen = new Map<number, number>();
    const center = m.l + (gi + 0.5) * lane;
    const maxSpread = lane * 0.72;
    return carsList.map((cars, i) => {
      const n = totals.get(cars) ?? 1;
      const slot = seen.get(cars) ?? 0;
      seen.set(cars, slot + 1);
      const gap = 7;
      const raw = (n - 1) * gap;
      const step = n > 1 && raw > maxSpread ? maxSpread / (n - 1) : gap;
      return {
        key: `${gi}-${i}`,
        x: center + (slot - (n - 1) / 2) * step,
        y: yAt(cars),
        withPatrick: HISTORY_GROUPS[gi].patrick === 1,
      };
    });
  });

  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Cars fixed each past day. One dot is one day at one shop."
        className="block h-auto text-ink"
        style={{ fontFamily: "inherit" }}
      >
        <text x={m.l} y={16} fontSize={12} fill="currentColor">
          cars fixed per day
        </text>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={m.l}
              x2={W - m.r}
              y1={yAt(tick)}
              y2={yAt(tick)}
              stroke="var(--line)"
            />
            <text
              x={m.l - 6}
              y={yAt(tick) + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.7}
            >
              {tick}
            </text>
          </g>
        ))}
        {dots.map((dot) => (
          <circle
            key={dot.key}
            cx={dot.x}
            cy={dot.y}
            r={3}
            fill={dot.withPatrick ? "var(--accent)" : "var(--ink)"}
            fillOpacity={dot.withPatrick ? 0.95 : 0.45}
            stroke="var(--surface)"
            strokeWidth={1}
          />
        ))}
        {HISTORY_GROUPS.map((g, gi) => {
          const x = m.l + (gi + 0.5) * lane;
          return (
            <g key={g.lines.join("-")}>
              <text
                x={x}
                y={m.t + plotH + 18}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill={g.patrick === 1 ? "var(--accent)" : "currentColor"}
              >
                {g.lines[0]}
              </text>
              <text
                x={x}
                y={m.t + plotH + 32}
                textAnchor="middle"
                fontSize={11}
                fill={g.patrick === 1 ? "var(--accent)" : "currentColor"}
              >
                {g.lines[1]}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-3 text-sm text-muted">
        Each dot is one day at one shop.{" "}
        {HISTORY_GROUPS.map((g, i) => `${g.lines[0]} ${g.lines[1]}: ${perGroup[i].length}`).join(
          ". ",
        )}
        .
      </figcaption>
    </>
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
