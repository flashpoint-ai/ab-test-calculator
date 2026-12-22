/** Standard normal quantile (Acklam's approximation, relative error under 1.2e-9). */
export function zFor(p: number): number {
  if (!(p > 0 && p < 1)) throw new Error("p must be between 0 and 1");
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - 0.02425) return -zFor(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export interface TestOptions {
  /** Two-sided significance level. Default 0.05. */
  alpha?: number;
  /** Chance of catching a real lift of this size. Default 0.8. */
  power?: number;
}

/**
 * People needed in each group to tell two conversion rates apart
 * (two-sided z-test for two proportions, equal groups).
 */
export function peoplePerGroup(baseline: number, relativeLift: number, { alpha = 0.05, power = 0.8 }: TestOptions = {}): number {
  const p1 = baseline;
  const p2 = baseline * (1 + relativeLift);
  if (!(p1 > 0 && p1 < 1)) throw new Error("The baseline rate must be between 0% and 100%.");
  if (!(p2 > 0 && p2 < 1) || p1 === p2) throw new Error("That lift takes the rate outside 0% to 100%.");
  const mean = (p1 + p2) / 2;
  const top = zFor(1 - alpha / 2) * Math.sqrt(2 * mean * (1 - mean)) + zFor(power) * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return Math.ceil((top * top) / ((p2 - p1) ** 2));
}

/** The smallest relative lift a group of this size can reliably catch. Null if even doubling to 100% is too small to see. */
export function smallestLift(baseline: number, perGroup: number, options: TestOptions = {}): number | null {
  let low = 1e-6;
  let high = (1 - baseline) / baseline - 1e-9;
  if (high <= low || peoplePerGroup(baseline, high, options) > perGroup) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    if (peoplePerGroup(baseline, mid, options) > perGroup) low = mid;
    else high = mid;
  }
  return high;
}
