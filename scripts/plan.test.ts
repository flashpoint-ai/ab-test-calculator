import assert from "node:assert/strict";
import { test } from "node:test";
import { landingPage, sample } from "../data/sample.ts";
import { buildDesign, contrasts, parameterCount } from "../lib/design.ts";
import { checkLevers, designCsv, makePlan } from "../lib/plan.ts";
import { peoplePerGroup, smallestLift, zFor } from "../lib/stats.ts";

test("z values match the tables", () => {
  assert.ok(Math.abs(zFor(0.975) - 1.959964) < 1e-5);
  assert.ok(Math.abs(zFor(0.8) - 0.841621) < 1e-5);
  assert.ok(Math.abs(zFor(0.01) + 2.326348) < 1e-5);
});

test("sample size matches the textbook two-proportion formula", () => {
  // 10% to 12%: (1.95996*sqrt(2*.11*.89) + .84162*sqrt(.1*.9+.12*.88))^2 / .02^2 = 3840.8
  assert.equal(peoplePerGroup(0.1, 0.2), 3841);
  assert.ok(peoplePerGroup(0.1, 0.2, { power: 0.9 }) > 3841);
  assert.throws(() => peoplePerGroup(0.6, 1), /outside/);
});

test("sample size holds up in simulation: about 80% of real lifts are caught, 5% of fake ones", () => {
  let seed = 1;
  const next = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const normal = () => Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next());
  const n = peoplePerGroup(0.1, 0.2);
  const draw = (p: number) => p + normal() * Math.sqrt((p * (1 - p)) / n);
  const caught = (p2: number) => {
    let hits = 0;
    for (let i = 0; i < 20000; i++) {
      const a = draw(0.1);
      const b = draw(p2);
      const mean = (a + b) / 2;
      if (Math.abs(b - a) / Math.sqrt((2 * mean * (1 - mean)) / n) > 1.96) hits++;
    }
    return hits / 20000;
  };
  assert.ok(Math.abs(caught(0.12) - 0.8) < 0.015);
  assert.ok(Math.abs(caught(0.1) - 0.05) < 0.01);
});

test("smallest lift is the inverse of sample size", () => {
  const lift = smallestLift(0.03, peoplePerGroup(0.03, 0.2))!;
  assert.ok(Math.abs(lift - 0.2) < 1e-3);
  assert.equal(smallestLift(0.5, 3), null);
});

test("contrasts are balanced and independent", () => {
  for (const n of [2, 3, 5, 8]) {
    const c = contrasts(n);
    for (let a = 0; a < n - 1; a++) {
      assert.ok(Math.abs(c.reduce((t, r) => t + r[a], 0)) < 1e-9);
      for (let b = 0; b < n - 1; b++) assert.ok(Math.abs(c.reduce((t, r) => t + r[a] * r[b], 0) - (a === b ? n : 0)) < 1e-9);
    }
  }
});

test("finds the known perfect designs", () => {
  assert.ok(buildDesign([2, 2, 2, 2, 2, 2, 2], 8).efficiency > 0.999); // 2^(7-4)
  const l9 = buildDesign([3, 3, 3, 3], 9); // Taguchi L9
  assert.ok(l9.efficiency > 0.999);
  assert.ok(Math.abs(l9.inflation - 1) < 1e-6);
});

test("the card offer: 78,125 offers, 3,125,000 cells, 40 effects, 50 experiments", () => {
  const plan = makePlan({ levers: sample, perGroup: 1000, baseline: 0.03 });
  assert.equal(plan.offers, 78125);
  assert.equal(plan.cells, 3125000);
  assert.equal(plan.effects, 40);
  assert.equal(plan.effectsWithPairs, 712);
  assert.equal(plan.runs, 50);
  assert.equal(plan.people.everything, 3_125_000_000);
  assert.equal(plan.people.oneAtATime, 40_000);
  assert.ok(plan.people.designed < 13_000);
  assert.ok(plan.design.efficiency > 0.9);
});

test("the design recovers every lever's effect from its own rows", () => {
  // Give each option a made-up effect, score the 50 rows, then fit them back by least squares.
  const levels = sample.map((l) => l.levels.length);
  const { rows } = buildDesign(levels, 50);
  const truth = levels.map((n, f) => Array.from({ length: n }, (_, i) => Math.sin(f * 7 + i * 3)));
  const y = rows.map((row) => 2 + row.reduce((t, level, f) => t + truth[f][level], 0));
  const p = parameterCount(levels);
  const x = rows.map((row) => [1, ...row.flatMap((level, f) => Array.from({ length: levels[f] - 1 }, (_, k) => (level === k + 1 ? 1 : 0)))]);
  const m = Array.from({ length: p }, (_, i) => [...Array.from({ length: p }, (_, j) => x.reduce((t, r) => t + r[i] * r[j], 0)), x.reduce((t, r, k) => t + r[i] * y[k], 0)]);
  for (let i = 0; i < p; i++) {
    let pivot = i;
    for (let r = i; r < p; r++) if (Math.abs(m[r][i]) > Math.abs(m[pivot][i])) pivot = r;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    for (let r = 0; r < p; r++) if (r !== i) { const k = m[r][i] / m[i][i]; for (let c = i; c <= p; c++) m[r][c] -= k * m[i][c]; }
  }
  let at = 1;
  levels.forEach((n, f) => { for (let k = 1; k < n; k++, at++) assert.ok(Math.abs(m[at][p] / m[at][at] - (truth[f][k] - truth[f][0])) < 1e-6); });
});

test("same input, same design", () => {
  assert.deepEqual(buildDesign([3, 3, 2], 9).rows, buildDesign([3, 3, 2], 9).rows);
});

test("bad input gets a plain message", () => {
  assert.match(checkLevers([{ name: "A", levels: ["x"], kind: "offer" }, sample[0]])!, /two options/);
  assert.throws(() => makePlan({ levers: sample, perGroup: 1000, baseline: 0.03, runs: 20 }), /at least 40/);
});

test("CSV has one row per experiment and can't smuggle a formula", () => {
  const levers = [{ ...landingPage[0], levels: ["=1+1", "a, b", "c"] }, ...landingPage.slice(1)];
  const plan = makePlan({ levers, perGroup: 1000, baseline: 0.03 });
  const csv = designCsv(levers, plan);
  assert.equal(csv.trim().split("\n").length, plan.runs + 1);
  assert.ok(csv.includes("'=1+1") && csv.includes('"a, b"'));
});
