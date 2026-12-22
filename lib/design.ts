/**
 * Builds a short list of combinations to test that still lets you estimate the effect of every level.
 * It searches for a D-optimal main-effects design with coordinate exchange: start from random rows,
 * then keep swapping single levels while the design gets more informative.
 */
export interface Design {
  /** One row per experiment. Each number is an index into that lever's levels. */
  rows: number[][];
  /** 100% means perfectly balanced and independent levers. */
  efficiency: number;
  /** How much wider the least precise comparison is than in a perfect design of the same size. 1 is perfect. */
  inflation: number;
}

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Orthonormal contrasts, scaled so a balanced design gives X'X = N * I. */
export function contrasts(levels: number): number[][] {
  return Array.from({ length: levels }, (_, level) =>
    Array.from({ length: levels - 1 }, (_, k) => {
      const scale = Math.sqrt(levels / ((k + 1) * (k + 2)));
      return level <= k ? scale : level === k + 1 ? -(k + 1) * scale : 0;
    }),
  );
}

function cholesky(m: number[][]): number[][] | null {
  const n = m.length;
  const l = m.map((row) => row.map(() => 0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = m[i][j];
      for (let k = 0; k < j; k++) sum -= l[i][k] * l[j][k];
      if (i === j) {
        if (sum <= 1e-10) return null;
        l[i][i] = Math.sqrt(sum);
      } else l[i][j] = sum / l[j][j];
    }
  }
  return l;
}

function invert(m: number[][]): { inverse: Float64Array[]; logDet: number } | null {
  const l = cholesky(m);
  if (!l) return null;
  const n = m.length;
  const inverse = Array.from({ length: n }, () => new Float64Array(n));
  for (let col = 0; col < n; col++) {
    const x = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sum = i === col ? 1 : 0;
      for (let k = 0; k < i; k++) sum -= l[i][k] * x[k];
      x[i] = sum / l[i][i];
    }
    for (let i = n - 1; i >= 0; i--) {
      let sum = x[i];
      for (let k = i + 1; k < n; k++) sum -= l[k][i] * x[k];
      x[i] = sum / l[i][i];
    }
    for (let i = 0; i < n; i++) inverse[i][col] = x[i];
  }
  return { inverse, logDet: 2 * l.reduce((total, row, i) => total + Math.log(row[i]), 0) };
}

export function parameterCount(levels: number[]): number {
  return 1 + levels.reduce((total, n) => total + n - 1, 0);
}

export function buildDesign(levels: number[], runs: number, { seed = 7, starts = 3 } = {}): Design {
  if (levels.some((n) => n < 2)) throw new Error("Every lever needs at least 2 levels.");
  const p = parameterCount(levels);
  if (runs < p) throw new Error(`You need at least ${p} experiments to estimate ${p} effects.`);
  const codes = levels.map(contrasts);
  const offsets: number[] = [];
  levels.reduce((at, n) => (offsets.push(at), at + n - 1), 1);
  const encode = (row: number[]) => {
    const x = new Float64Array(p);
    x[0] = 1;
    row.forEach((level, f) => codes[f][level].forEach((v, k) => (x[offsets[f] + k] = v)));
    return x;
  };
  const information = (rows: number[][], ridge = 0) => {
    const m = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => (i === j ? ridge : 0)));
    for (const x of rows.map(encode)) for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) m[i][j] += x[i] * x[j];
    return m;
  };

  const next = random(seed);
  let best: { rows: number[][]; fit: { inverse: Float64Array[]; logDet: number } } | null = null;

  for (let start = 0; start < starts; start++) {
    // Each lever starts balanced: its levels appear as equally often as the row count allows.
    const columns = levels.map((n) => {
      const column = Array.from({ length: runs }, (_, i) => i % n);
      for (let i = runs - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [column[i], column[j]] = [column[j], column[i]];
      }
      return column;
    });
    const rows = Array.from({ length: runs }, (_, i) => columns.map((column) => column[i]));

    for (let pass = 0; pass < 30; pass++) {
      // The tiny ridge keeps an early, lopsided set of rows invertible. The final score doesn't use it.
      const inverse = invert(information(rows, 1e-6))!.inverse;
      let swaps = 0;
      for (const row of rows) {
        for (let f = 0; f < levels.length; f++) {
          const x = encode(row);
          const size = levels[f] - 1;
          const ax = new Float64Array(p);
          for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) ax[i] += inverse[i][j] * x[j];
          let xax = 0;
          for (let i = 0; i < p; i++) xax += x[i] * ax[i];
          let bestGain = 1 + 1e-9;
          let bestLevel = row[f];
          for (let level = 0; level < levels[f]; level++) {
            if (level === row[f]) continue;
            // Only this lever's columns change, so the new row is x plus a short difference.
            let dax = 0;
            let dad = 0;
            for (let i = 0; i < size; i++) {
              const di = codes[f][level][i] - codes[f][row[f]][i];
              dax += di * ax[offsets[f] + i];
              for (let j = 0; j < size; j++) dad += di * (codes[f][level][j] - codes[f][row[f]][j]) * inverse[offsets[f] + i][offsets[f] + j];
            }
            const yay = xax + 2 * dax + dad;
            const yax = xax + dax;
            const gain = (1 + yay) * (1 - xax) + yax * yax;
            if (gain > bestGain) {
              bestGain = gain;
              bestLevel = level;
            }
          }
          if (bestLevel !== row[f]) {
            row[f] = bestLevel;
            swaps++;
            rankOne(inverse, encode(row), 1);
            rankOne(inverse, x, -1);
          }
        }
      }
      if (!swaps) break;
    }
    const fit = invert(information(rows));
    if (fit && (!best || fit.logDet > best.fit.logDet)) best = { rows, fit };
  }
  if (!best) throw new Error("Couldn't find a design that size. Add a few experiments.");

  let inflation = 1;
  levels.forEach((n, f) => {
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const d = codes[f][a].map((v, k) => v - codes[f][b][k]);
        let variance = 0;
        d.forEach((di, i) => d.forEach((dj, j) => (variance += di * dj * best!.fit.inverse[offsets[f] + i][offsets[f] + j])));
        inflation = Math.max(inflation, (variance * runs) / (2 * n));
      }
    }
  });
  return { rows: best.rows, efficiency: Math.min(1, Math.exp(best.fit.logDet / p) / runs), inflation };
}

/** Sherman-Morrison: update the inverse after adding (sign 1) or removing (sign -1) a row. */
function rankOne(inverse: Float64Array[], x: Float64Array, sign: 1 | -1) {
  const p = x.length;
  const ax = new Float64Array(p);
  let xax = 0;
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) ax[i] += inverse[i][j] * x[j];
  for (let i = 0; i < p; i++) xax += x[i] * ax[i];
  const scale = sign / (1 + sign * xax);
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) inverse[i][j] -= scale * ax[i] * ax[j];
}

/**
 * People needed across the whole design so that comparing any two levels of any lever
 * is as precise as a plain A/B test with `perGroup` people on each side.
 */
export function peopleForDesign(levels: number[], design: Design, perGroup: number): number {
  const perRun = Math.ceil((perGroup * Math.max(...levels) * design.inflation) / design.rows.length);
  return perRun * design.rows.length;
}
