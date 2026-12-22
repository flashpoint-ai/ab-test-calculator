# A/B Test Calculator

**Live demo:** [ab-test-calculator-pi.vercel.app](https://ab-test-calculator-pi.vercel.app) (made-up offer to start, free, no keys)

**Your offer has more versions than you could ever A/B test. This works out how many, and gives you a short list of tests to run instead.**

List what you could change: the price, the headline, the offer, who sees it. You get the number of combinations, how many people it would take to test them all, and a designed experiment that covers the same ground with far fewer. It's free, needs no keys, and runs in your browser.

![Three ways to test a made-up offer: 3.13 billion people for every combination, 40,000 one change at a time, 11,650 with a designed experiment](docs/screenshot.png)

Here's a made-up credit card offer: 7 things to change with 5 options each, 8 segments, 5 channels, and 1,000 people per version.

| | Tests | People |
| --- | --- | --- |
| Every combination | 3,125,000 | 3.1 billion |
| One change at a time | 40 | 40,000 |
| **A designed experiment** | **50** | **11,650** |

## Try it

You need Node.js 22.18 or newer. The command line has no dependencies, so there is nothing to install:

```bash
git clone https://github.com/flashpoint-ai/ab-test-calculator
cd ab-test-calculator
node scripts/plan.ts --csv > test-plan.csv
```

That writes the 50 tests for the sample offer. For your own, list what you could change in a file:

```json
[
  { "name": "Price", "levels": ["$9", "$12", "$15"], "kind": "offer" },
  { "name": "Headline", "levels": ["Save time", "Save money"], "kind": "offer" },
  { "name": "Visitor", "levels": ["New", "Returning"], "kind": "audience" }
]
```

```bash
node scripts/plan.ts levers.json --baseline 3 --lift 20
```

`--baseline` is your conversion rate today. `--lift` is the smallest improvement worth catching, both in percent. The output is JSON, so an agent can use it.

To use the app instead:

```bash
npm install
npm run dev
```

## How it works

**The number of combinations** is every option count multiplied together.

**People per version** comes from the standard two-sided test for two conversion rates, at 95% confidence and 80% power. A 3% rate and a 20% lift needs 13,914 people on each side. With only 1,000, the smallest lift you can count on seeing is about 84%.

**The designed experiment** changes many things at once, in a pattern that lets you separate what each one did. That's why it needs fewer people: everyone who sees a test helps answer a question about every lever, not just one. The app searches for a [D-optimal design](https://en.wikipedia.org/wiki/Optimal_experimental_design) and sizes it so that comparing any two options is as precise as a plain A/B test.

### When not to trust the short list

- **It assumes levers mostly work on their own.** If free shipping only matters at a high price, a main-effects design will miss that. The app shows how many more things you'd have to estimate if every pair interacted. Always run the winner against today's version before you roll it out.
- **It needs a few tests to spare.** The default is 25% more tests than effects, up to every combination.
- **It doesn't correct for looking at many levers at once.** With 40 effects at 95% confidence, expect about two false alarms even if nothing works. Check surprising wins again.
- **Some combinations may make no sense** to offer. Read the list before you launch it.

To read the results, fit a regression with one term per option (logistic, if the outcome is yes or no).

## Cut levers before you spend

The cheapest way to shrink a test is to drop the parts nobody notices. A calculator can't tell you which ones those are. Real buyers can.

The app writes a prompt for that from your levers. Paste it into an agent with the Flashpoint MCP. It drafts a short survey and gets you a price to ask real people, then waits for your OK. Drafting and pricing cost about 1 USDC in calls ([prices](https://flashpoint.ai/llms.txt)). The panel is extra, at the price you're quoted. The calculator works without any of this.

What people say isn't always what they do, so use the survey to choose what to test. The experiment is still the proof.

<!-- tagline:start (edit docs/tagline.md in flashpoint-ai/mcp-examples) -->
**[Flashpoint MCP](https://docs.flashpoint.ai):** Survey real people from any AI agent, and pay per call in USDC.

```bash
claude mcp add --transport http flashpoint https://api.flashpoint.ai/mcp
```
<!-- tagline:end -->

## Use it from Claude Code

```bash
mkdir -p .claude/skills && cp -r skills/ab-test-calculator .claude/skills/
```

Then ask: "Plan a test for our pricing page. We could change the headline, the price and the button."

## Deploy your own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fflashpoint-ai%2Fab-test-calculator&project-name=ab-test-calculator&repository-name=ab-test-calculator)

There are no settings and no secrets.

## Change it

| To change | Edit |
| --- | --- |
| The examples | `data/sample.ts` |
| Confidence and power | `peoplePerGroup` in `lib/stats.ts` |
| How designs are found | `lib/design.ts` |
| The survey prompt | `askPrompt` in `lib/plan.ts` |

`npm test` checks the sample sizes against the textbook formula and a simulation, and the designs against known perfect ones.

## License

MIT
