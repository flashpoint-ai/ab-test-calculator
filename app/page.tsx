"use client";

import { useMemo, useState } from "react";
import { emailCampaign, landingPage, sample } from "../data/sample.ts";
import { askPrompt, checkLevers, designCsv, LIMITS, makePlan, peoplePerGroup, type Lever, type Plan } from "../lib/plan.ts";
import { AskPeople, download, Foot, TopBar } from "./shell.tsx";

const EXAMPLES: [string, Lever[]][] = [["Credit card offer", sample], ["Landing page", landingPage], ["Email", emailCampaign]];
const whole = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

function big(n: number): string {
  for (const [size, word] of [[1e15, "quadrillion"], [1e12, "trillion"], [1e9, "billion"], [1e6, "million"]] as const) {
    if (n >= size) return `${(n / size).toFixed(n / size < 10 ? 2 : 1).replace(/\.?0+$/, "")} ${word}`;
  }
  return whole.format(n);
}

function wait(people: number, perDay: number): string {
  const days = Math.ceil(people / perDay);
  if (days < 14) return `${days} ${days === 1 ? "day" : "days"}`;
  if (days < 90) return `${Math.round(days / 7)} weeks`;
  if (days < 730) return `${Math.round(days / 30.4)} months`;
  return `${big(Math.round(days / 365))} years`;
}

export default function Page() {
  const [levers, setLevers] = useState(sample);
  const [example, setExample] = useState(EXAMPLES[0][0]);
  const [baseline, setBaseline] = useState("3");
  const [perGroup, setPerGroup] = useState("1000");
  const [perDay, setPerDay] = useState("10000");
  const [lift, setLift] = useState("20");

  const daily = Math.max(1, Number(perDay) || 1);
  const result = useMemo((): { plan: Plan; error?: undefined } | { error: string; plan?: undefined } => {
    try {
      return { plan: makePlan({ levers, perGroup: Number(perGroup), baseline: Number(baseline) / 100 }) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Check your numbers." };
    }
  }, [levers, perGroup, baseline]);
  const simple = useMemo(() => {
    try {
      return peoplePerGroup(Number(baseline) / 100, Number(lift) / 100);
    } catch {
      return null;
    }
  }, [baseline, lift]);

  const change = (index: number, next: Lever) => {
    setExample("");
    setLevers(levers.map((l, i) => (i === index ? next : l)));
  };
  const { plan } = result;

  return (
    <main className="board" id="top">
      <TopBar name="A/B Test Calculator" links={[["#levers", "Levers"], ["#math", "The math"], ["#design", "Your tests"], ["#ask", "Ask people"]]} />

      <section className="panel hero">
        <h1>{plan ? <>Testing every version would take <span className="hot">{big(plan.people.everything)}</span> people.</> : "How many tests would you really need?"}</h1>
        <p>{plan ? <>You can learn what each part does with {plan.runs} experiments and {whole.format(plan.people.designed)} people.</> : result.error}</p>
        <div className="row examples">
          {EXAMPLES.map(([name, list]) => (
            <button key={name} type="button" className="ghost" aria-pressed={example === name} onClick={() => { setExample(name); setLevers(list); }}>{name}</button>
          ))}
        </div>
      </section>

      <section className="panel" id="levers">
        <h2>What could you change?</h2>
        <div className="levers">
          {levers.map((lever, i) => <LeverCard key={i} lever={lever} onChange={(l) => change(i, l)} onRemove={levers.length > 2 ? () => { setExample(""); setLevers(levers.filter((_, k) => k !== i)); } : undefined} />)}
          {levers.length < LIMITS.levers && (
            <button type="button" className="add" onClick={() => { setExample(""); setLevers([...levers, { name: `Lever ${levers.length + 1}`, levels: ["Now", "New"], kind: "offer" }]); }}>Add a lever</button>
          )}
        </div>
        <div className="card knobs">
          <Knob label="Conversion rate today" value={baseline} set={setBaseline} unit="%" />
          <Knob label="People per version" value={perGroup} set={setPerGroup} />
          <Knob label="People you can reach a day" value={perDay} set={setPerDay} />
        </div>
        {plan && <p className="reach">With {whole.format(Number(perGroup))} people per version, {plan.lift ? <>the smallest lift you can count on seeing is <strong>{percent.format(plan.lift)}</strong> ({baseline}% to {(Number(baseline) * (1 + plan.lift)).toFixed(2)}%).</> : <>you can&apos;t count on seeing any lift. Add people.</>}</p>}
        {result.error && <p className="error reach" role="alert">{result.error}</p>}
      </section>

      {plan && (
        <>
          <section className="panel" id="math">
            <h2>Three ways to test it</h2>
            <div className="ways">
              <Way name="Every combination" tests={plan.cells} people={plan.people.everything} daily={daily} note="Finds everything, including which parts only work together." />
              <Way name="One change at a time" tests={plan.effects} people={plan.people.oneAtATime} daily={daily} note="One control, then one group for each changed option." />
              <Way best name="A designed experiment" tests={plan.runs} people={plan.people.designed} daily={daily} note="Every test changes many levers at once, so every person helps answer every question." />
            </div>
            <div className="card catch">
              <h3>The catch</h3>
              <p>The short list works when each part does roughly the same job whatever it&apos;s paired with. That&apos;s {plan.effects} things to estimate. If every pair of levers also affected each other, it would be {whole.format(plan.effectsWithPairs)}. Run your winner against today&apos;s version before you roll it out.</p>
            </div>
          </section>

          <section className="panel" id="design">
            <div className="head">
              <h2>Your {plan.runs} tests</h2>
              <button type="button" className="go" onClick={() => download("test-plan.csv", designCsv(levers, plan))}>Download CSV</button>
            </div>
            <div className="scroll" tabIndex={0} role="region" aria-label="Test plan">
              <table>
                <thead><tr><th scope="col">Test</th>{levers.map((l, i) => <th scope="col" key={i}>{l.name}</th>)}</tr></thead>
                <tbody>{plan.design.rows.map((row, i) => <tr key={i}><th scope="row">{i + 1}</th>{row.map((level, f) => <td key={f}>{levers[f].levels[level]}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className="small under">{whole.format(plan.people.designed / plan.runs)} people see each one. Design efficiency {percent.format(plan.design.efficiency)}, where 100% is perfectly balanced.</p>
          </section>

          <section className="panel" id="simple">
            <h2>Just testing one change?</h2>
            <div className="card one">
              <Knob label="Smallest lift worth catching" value={lift} set={setLift} unit="%" />
              {simple ? (
                <>
                  <p><b className="num">{whole.format(simple)}</b><span>people see each version</span></p>
                  <p><b className="num">{wait(simple * 2, daily)}</b><span>at {whole.format(daily)} people a day</span></p>
                  <button type="button" className="ghost" onClick={() => setPerGroup(String(simple))}>Use {whole.format(simple)} above</button>
                </>
              ) : <p className="error" role="alert">Use a lift that keeps the rate between 0% and 100%.</p>}
            </div>
          </section>

          <AskPeople title="Cut levers before you spend" lede="Real buyers can tell you which parts of the offer they'd never notice. Drop those and the test gets smaller." prompt={askPrompt(levers)} />
        </>
      )}
      <Foot repo="ab-test-calculator">95% confidence, 80% power, two-sided. The credit card, page and email examples are made up.</Foot>
    </main>
  );
}

function LeverCard({ lever, onChange, onRemove }: { lever: Lever; onChange: (l: Lever) => void; onRemove?: () => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const levels = draft.split(",").map((s) => s.trim()).filter((s) => s && !lever.levels.some((l) => l.toLowerCase() === s.toLowerCase()));
    if (levels.length) onChange({ ...lever, levels: [...lever.levels, ...new Set(levels)].slice(0, LIMITS.levels) });
    setDraft("");
  };
  return (
    <div className={`card lever ${lever.kind}`}>
      <div className="lever-top">
        <input type="text" value={lever.name} aria-label="Lever name" onChange={(e) => onChange({ ...lever, name: e.target.value })} />
        <b className="num" aria-label={`${lever.levels.length} options`}>{lever.levels.length}</b>
      </div>
      <div className="chips">
        {lever.levels.map((level) => (
          <button key={level} type="button" disabled={lever.levels.length <= 2} aria-label={`Remove ${level}`} onClick={() => onChange({ ...lever, levels: lever.levels.filter((l) => l !== level) })}>{level}<span aria-hidden="true">×</span></button>
        ))}
        {lever.levels.length < LIMITS.levels && <input type="text" value={draft} placeholder="Add option" aria-label={`Add an option to ${lever.name}`} onChange={(e) => setDraft(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />}
      </div>
      {onRemove && <button type="button" className="remove" onClick={onRemove} aria-label={`Remove ${lever.name}`}>Remove</button>}
    </div>
  );
}

function Knob({ label, value, set, unit }: { label: string; value: string; set: (v: string) => void; unit?: string }) {
  return (
    <label className="knob"><span>{label}</span>
      <span className="field"><input inputMode="decimal" value={value} onChange={(e) => set(e.target.value.replace(/[^\d.]/g, ""))} />{unit}</span>
    </label>
  );
}

function Way({ name, tests, people, daily, note, best }: { name: string; tests: number; people: number; daily: number; note: string; best?: boolean }) {
  return (
    <div className={`card way${best ? " best" : ""}`}>
      <h3>{name}</h3>
      <p className="num">{big(people)}</p>
      <p className="unit">people</p>
      <dl><div><dt>Tests</dt><dd>{whole.format(tests)}</dd></div><div><dt>Time</dt><dd>{wait(people, daily)}</dd></div></dl>
      <p className="note">{note}</p>
    </div>
  );
}
