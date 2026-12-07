const p = require("./my-problem.json");
const R = p.scenario.params.runs, D = p.scenario.params.periodLength;

const normal = (m, sd) => {
  const u = 1 - Math.random(), v = Math.random();
  return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const draw = (n, vals) => {
  const m = typeof n.draw.mean === "string" ? vals[n.draw.mean] : n.draw.mean;
  return normal(m, n.draw.sd);
};

const q = (a, f) => a[Math.min(a.length - 1, Math.floor(f * a.length))];
const totals = { "shop-1": [], "shop-2": [] };

for (let r = 0; r < R; r++) {
  const vals = {};
  for (const n of p.dag.nodes) if (n.repeat === "once") vals[n.id] = draw(n, vals);
  const sum = { "shop-1": 0, "shop-2": 0 };
  for (let d = 0; d < D; d++) {
    const day = {};
    for (const n of p.dag.nodes) if (n.repeat === "daily") day[n.id] = draw(n, vals);
    sum["shop-1"] += day["cars-shop-1-with"] + day["cars-shop-2-without"];
    sum["shop-2"] += day["cars-shop-2-with"] + day["cars-shop-1-without"];
  }
  totals["shop-1"].push(sum["shop-1"]);
  totals["shop-2"].push(sum["shop-2"]);
}

const { atLeast, maxChance } = p.limit;
const outcomes = {};
for (const id in totals) {
  const s = [...totals[id]].sort((a, b) => a - b);
  outcomes[id] = {
    typical: Math.round(q(s, 0.5)),
    low: Math.round(q(s, 0.05)),
    high: Math.round(q(s, 0.95)),
    chanceShort: totals[id].filter(x => x < atLeast).length / R,
  };
}
const ok = Object.keys(outcomes).filter(id => outcomes[id].chanceShort <= maxChance);
const action = ok.sort((a, b) => outcomes[b].typical - outcomes[a].typical)[0];
const other = action === "shop-1" ? "shop-2" : "shop-1";
const beats = totals[action].filter((x, i) => x > totals[other][i]).length / R;
console.log(JSON.stringify({ action, outcomes, chanceActionBeatsOther: beats }, null, 2));