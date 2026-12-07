import { RUNS, draw, seededRandom, type CapstoneProbe } from "@/lib/capstone-helpers";

/**
 * Challenge 5: the simulation behind your decision service and your report.
 * Step 4 of the build guide ("Build Your Capstone", end of Lane 5 in the
 * course book) explains every line. Everything here is complete EXCEPT
 * simulateRun(), which is yours to write for the domain you chose.
 */

export function simulateRun(
    probe: CapstoneProbe,
    rand: () => number,
  ): Record<string, number> | null {
    const days = Number(probe.scenario.params.periodLength);
  
    // Once per run: the four uncertain averages
    const avg1With = draw(probe, rand, "avg-shop-1-with");
    const avg1Without = draw(probe, rand, "avg-shop-1-without");
    const avg2With = draw(probe, rand, "avg-shop-2-with");
    const avg2Without = draw(probe, rand, "avg-shop-2-without");
  
    let shop1 = 0; // Patrick works at Shop 1
    let shop2 = 0; // Patrick works at Shop 2
  
    for (let d = 0; d < days; d++) {
      const c1With = draw(probe, rand, "cars-shop-1-with", avg1With);
      const c1Without = draw(probe, rand, "cars-shop-1-without", avg1Without);
      const c2With = draw(probe, rand, "cars-shop-2-with", avg2With);
      const c2Without = draw(probe, rand, "cars-shop-2-without", avg2Without);
  
      shop1 += c1With + c2Without;
      shop2 += c2With + c1Without;
    }
  
    return { "shop-1": shop1, "shop-2": shop2 };
  }

/**
 * Runs the recipe RUNS times and returns every option's list of results.
 * Seeded with the probe id, so the same problem always gives the same lists
 * (your report and your decide route see identical numbers).
 * Returns null until simulateRun() is written.
 */
export function simulateAll(probe: CapstoneProbe): Record<string, number[]> | null {
  const rand = seededRandom(probe.probeId);
  const results: Record<string, number[]> = {};
  for (const c of probe.candidates) results[c.id] = [];
  for (let i = 0; i < RUNS; i++) {
    const run = simulateRun(probe, rand);
    if (run === null) return null;
    for (const c of probe.candidates) {
      const v = run[c.id];
      if (typeof v !== "number" || !Number.isFinite(v)) {
        throw new Error(`simulateRun() gave no number for ${c.id} (Step 4b of the build guide)`);
      }
      results[c.id].push(v);
    }
  }
  return results;
}