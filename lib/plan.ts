import { buildDesign, parameterCount, peopleForDesign, type Design } from "./design.ts";
import { peoplePerGroup, smallestLift } from "./stats.ts";

export interface Lever {
  name: string;
  levels: string[];
  /** "offer" is something you change. "audience" is who sees it or where. */
  kind: "offer" | "audience";
}

export interface PlanInput {
  levers: Lever[];
  /** People who see each version in a plain A/B test. */
  perGroup: number;
  /** Today's conversion rate, 0 to 1. */
  baseline: number;
  /** Experiments to run. Defaults to 25% more than the number of effects. */
  runs?: number;
}

export interface Plan {
  offers: number;
  cells: number;
  effects: number;
  /** Effects you'd need to estimate if every pair of levers also interacted. */
  effectsWithPairs: number;
  runs: number;
  design: Design;
  /** Smallest relative lift this many people per group can catch (95% confidence, 80% power). */
  lift: number | null;
  people: {
    /** Every combination gets its own group. */
    everything: number;
    /** One shared control, then one group per changed level. */
    oneAtATime: number;
    /** The short list, sized for the same precision on any two levels. */
    designed: number;
  };
}

export const LIMITS = { levers: 12, levels: 10, runs: 150 };

export function suggestedRuns(levels: number[]): number {
  const everything = levels.reduce((a, b) => a * b, 1);
  return Math.min(everything, Math.ceil(parameterCount(levels) * 1.25));
}

export function checkLevers(levers: Lever[]): string | null {
  if (levers.length < 2) return "Add at least two levers.";
  if (levers.length > LIMITS.levers) return `Keep it to ${LIMITS.levers} levers.`;
  for (const lever of levers) {
    const name = lever.name.trim();
    if (!name) return "Give every lever a name.";
    if (lever.levels.length < 2) return `${name} needs at least two options.`;
    if (lever.levels.length > LIMITS.levels) return `Keep ${name} to ${LIMITS.levels} options.`;
    if (new Set(lever.levels.map((l) => l.toLowerCase())).size < lever.levels.length) return `${name} lists the same option twice.`;
  }
  if (new Set(levers.map((l) => l.name.trim().toLowerCase())).size < levers.length) return "Two levers have the same name.";
  return null;
}

export function makePlan({ levers, perGroup, baseline, runs }: PlanInput): Plan {
  const problem = checkLevers(levers);
  if (problem) throw new Error(problem);
  if (!(perGroup >= 10)) throw new Error("Use at least 10 people per version.");
  if (!(baseline > 0 && baseline < 1)) throw new Error("The conversion rate must be between 0% and 100%.");
  const levels = levers.map((l) => l.levels.length);
  const product = (list: Lever[]) => list.reduce((total, l) => total * l.levels.length, 1);
  const cells = product(levers);
  const effects = parameterCount(levels);
  let pairs = 0;
  levels.forEach((a, i) => levels.slice(i + 1).forEach((b) => (pairs += (a - 1) * (b - 1))));
  const count = runs ?? suggestedRuns(levels);
  if (count > LIMITS.runs) throw new Error(`That needs ${count} experiments. This tool stops at ${LIMITS.runs}. Trim some options.`);
  const design = buildDesign(levels, count);
  return {
    offers: product(levers.filter((l) => l.kind === "offer")),
    cells,
    effects,
    effectsWithPairs: effects + pairs,
    runs: count,
    design,
    lift: smallestLift(baseline, perGroup),
    people: {
      everything: cells * perGroup,
      oneAtATime: effects * perGroup,
      designed: peopleForDesign(levels, design, perGroup),
    },
  };
}

const cell = (value: string) => {
  // A leading = + - or @ would run as a formula in a spreadsheet.
  const safe = /^[=+@-]/.test(value) && Number.isNaN(Number(value.replace("%", ""))) ? `'${value}` : value;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

export function designCsv(levers: Lever[], plan: Plan): string {
  const each = plan.people.designed / plan.runs;
  const head = ["Experiment", ...levers.map((l) => l.name), "People"];
  const rows = plan.design.rows.map((row, i) => [String(i + 1), ...row.map((level, f) => levers[f].levels[level]), String(each)]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

/** What to paste into an agent that has the Flashpoint MCP. */
export function askPrompt(levers: Lever[], audience = "[describe your buyers, e.g. US adults who opened a credit card in the last year]"): string {
  const offer = levers.filter((l) => l.kind === "offer");
  return `Use the Flashpoint MCP to find out which parts of our offer real buyers care about, so we can drop the rest before we run experiments.

Who to ask: ${audience}

What we could change:
${offer.map((l) => `- ${l.name}: ${l.levels.join(", ")}`).join("\n")}

1. Draft a survey of 5 minutes or less with tool_survey. Ask people to pick between realistic offers, not to rate each part. Add one open question: what would make you say no?
2. Show me the questions and fix what I flag.
3. Get a price for 200 real people with panel, action "recruit". Do not use synthetic respondents.
4. Stop there. Don't confirm the price or pay for the panel until I say so. Tell me what each call cost.

When the answers are in, tell me which levers changed people's choices, which didn't, and how sure we can be. What people say isn't always what they do, so treat this as a way to pick what to test, not as the result.`;
}

export { peoplePerGroup, smallestLift };
