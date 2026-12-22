// Print a test plan as JSON, or the design as CSV.
//   node scripts/plan.ts                                  the sample offer
//   node scripts/plan.ts levers.json --baseline 3 --people 1000 --csv
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { sample } from "../data/sample.ts";
import { designCsv, makePlan, peoplePerGroup, type Lever } from "../lib/plan.ts";

const HELP = `Usage: node scripts/plan.ts [levers.json] [options]

  --baseline <percent>   conversion rate today (default 3)
  --people <number>      people per version (default 1000)
  --lift <percent>       work out people per version from the smallest lift you care about
  --runs <number>        experiments in the design
  --csv                  print the design as CSV instead of JSON

levers.json: [{ "name": "Price", "levels": ["$9", "$19"], "kind": "offer" }, ...]`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      baseline: { type: "string", default: "3" },
      people: { type: "string", default: "1000" },
      lift: { type: "string" },
      runs: { type: "string" },
      csv: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help) {
    console.log(HELP);
  } else {
    const levers = positionals[0] ? readLevers(positionals[0]) : sample;
    const baseline = number(values.baseline, "--baseline") / 100;
    const perGroup = values.lift ? peoplePerGroup(baseline, number(values.lift, "--lift") / 100) : number(values.people, "--people");
    const plan = makePlan({ levers, baseline, perGroup, runs: values.runs ? number(values.runs, "--runs") : undefined });
    if (values.csv) process.stdout.write(designCsv(levers, plan));
    else console.log(JSON.stringify({ ...plan, perGroup, baseline, design: { efficiency: plan.design.efficiency, inflation: plan.design.inflation, experiments: plan.design.rows.map((row) => Object.fromEntries(row.map((level, f) => [levers[f].name, levers[f].levels[level]]))) } }, null, 2));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

function number(text: string, flag: string): number {
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${flag} needs a number above 0.`);
  return n;
}

function readLevers(path: string): Lever[] {
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(data)) throw new Error("levers.json must be a list of levers. See --help.");
  return data.map((item, i) => {
    if (typeof item?.name !== "string" || !Array.isArray(item.levels)) throw new Error(`Lever ${i + 1} needs a "name" and a list of "levels".`);
    return { name: item.name, levels: item.levels.map(String), kind: item.kind === "audience" ? "audience" : "offer" };
  });
}
