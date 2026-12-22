---
name: ab-test-calculator
description: Plan an A/B or multivariate test. Works out how many combinations there are, how many people each approach needs, and builds a short designed experiment. Use when someone asks how many people or tests they need, or wants to test several changes at once.
---

# A/B Test Calculator

Run from this repo's root. No keys and no install needed (Node 22.18 or newer).

1. Ask for what's missing: what they could change and the options for each, today's conversion rate, and the smallest lift worth catching. Don't guess the conversion rate.
2. Write the levers to a JSON file: `[{ "name": "Price", "levels": ["$9", "$12"], "kind": "offer" }]`. Use `"kind": "audience"` for who sees it or where.
3. Run `node scripts/plan.ts levers.json --baseline 3 --lift 20`. Add `--csv` for the list of tests.
4. Lead with `people.designed` and `runs`, next to `people.everything` and `cells`.

Always say:
- The short list assumes levers mostly work on their own. `effectsWithPairs` is how many effects there would be if every pair interacted.
- The winner should run against today's version before it's rolled out.

If they want fewer levers, offer to ask real buyers which ones matter through the Flashpoint MCP. It's paid, so get a yes first, and never confirm a panel price for them.
