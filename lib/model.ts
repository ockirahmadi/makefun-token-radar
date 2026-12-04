// Token Radar's model: one snapshot of the protocol universe in, one ranked board out.
//
// The board ranks every protocol that records no token and is not a wrapped, staked or bridged
// product of a token that already trades. The snapshot's watchlist (40 protocols at or above the
// $50,000,000 floor) is the floor, never the ceiling: the board also carries the 158 rankable
// pre-token protocols below it, so the radar finds launches early. Live-token protocols are kept
// apart and shown by the market's own market cap, never mixed into the ranked board.
//
// Implied value follows only from the snapshot's own figures. No protocol name is special-cased;
// the same function scores every row. The base multiple is FITTED, not guessed: it is the median
// market-cap-to-TVL ratio of the snapshot's own live-token peers, with a per-category multiple
// where a category has enough live peers, and a token-odds factor from the peers' own record
// (the share of protocols in the category that already trade a token). Two held-out tests
// (deterministic splits of the live peers) check the fit, and the dashboard shows the evidence.
//
//   base      = tvl_usd x fittedMultiple                     (median live mcap/TVL)
//   catFactor = clamp(categoryMultiple / fittedMultiple, 0.5, 2.0)
//   odds      = 0.70 + 0.30 x categoryTokenRate              (peers' own token rate)
//   growth    = clamp(change_7d, -50, +100) per cent       (null change counts as 0)
//   growthMul = 1 + (growth / 100) x GROWTH_WEIGHT         (0.60)
//   age       = days from listed_at to as_of              (unknown: 180 days)
//   matMul    = 0.70 + min(age, 730) / 730 x 0.30
//   breadth   = 1 + min(chains - 1, 4) x 0.02              (multi-chain presence)
//   implied   = max(1, round(base x catFactor x odds x growthMul x matMul x breadth))
//
// Why these factors: TVL is the size of the value already locked in the protocol; the fitted
// multiple is what the market actually pays per TVL dollar for live tokens like it, so the
// implied value is calibrated to the snapshot's own market, not to a round guess; the category
// factor says a category's tokens are worth more or less per TVL dollar than the field's;
// token-odds says a category where tokens are the norm is more likely to issue one than a
// category where they are rare; growth is the direction it is moving, age is how long it has
// run without issuing a token (a longer run with no token means a larger pent-up launch), and
// chain breadth is how widely its launch would land. The constants are the model's, stated in
// the dashboard and changeable in its sandbox; the fitted multiples are the snapshot's own.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  breadth_per_chain: number;
  breadth_max_chains: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.3,
  growth_weight: 0.6,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 730,
  unknown_age_days: 180,
  breadth_per_chain: 0.02,
  breadth_max_chains: 4,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3';

/** One held-out test of the fit: a deterministic split of the live peers, the multiple fitted
 * on the training split, and how it did on the held-out split. */
export interface HeldOutTest {
  split: string;
  train_count: number;
  test_count: number;
  fit_multiple: number;
  median_ape: number;
  spearman: number;
}

/** The fitted model: everything the snapshot's own live-token peers say, computed at runtime
 * from the snapshot the program reads. No fitted number is a guess; every one is derived. */
export interface FittedModel {
  /** The median market-cap-to-TVL ratio over all comparable live-token peers. */
  global_multiple: number;
  /** How many comparable live-token peers the fit used. */
  live_peer_count: number;
  /** Per-category median market-cap-to-TVL, where the category has at least 5 live peers;
   * categories with fewer peers use the global multiple. */
  category_multiple: Record<string, number>;
  /** The category factor applied to a row: the category multiple over the global multiple,
   * clamped to [0.5, 2.0]. Categories with fewer than 5 live peers have factor 1. */
  category_factor: Record<string, number>;
  /** The token-odds multiplier per category: 0.70 + 0.30 x the share of protocols in the
   * category that already trade a token. */
  token_odds: Record<string, number>;
  /** The two held-out tests of the fit. */
  held_out: HeldOutTest[];
}

/** How many live-token protocols the Live tokens view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    category_factor: number;
    token_odds: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the farm plan derived in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  category_factor: number;
  token_odds: number;
  on_watchlist: boolean;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  fitted: FittedModel;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a non-empty list of numbers (the average of the two middle values when even). */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Spearman rank correlation between two lists of the same length. */
function spearman(xs: number[], ys: number[]): number {
  const ranks = (vals: number[]): number[] => {
    const order = vals.map((_, i) => i).sort((a, b) => vals[a]! - vals[b]!);
    const r = new Array<number>(vals.length).fill(0);
    let i = 0;
    while (i < order.length) {
      let j = i;
      while (j + 1 < order.length && vals[order[j + 1]!] === vals[order[i]!]) j++;
      const avg = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) r[order[k]!] = avg;
      i = j + 1;
    }
    return r;
  };
  const rx = ranks(xs);
  const ry = ranks(ys);
  const n = xs.length;
  const mx = rx.reduce((a, b) => a + b, 0) / n;
  const my = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (rx[i]! - mx) * (ry[i]! - my);
    dx += (rx[i]! - mx) ** 2;
    dy += (ry[i]! - my) ** 2;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : num / den;
}

/** Whether a protocol is a comparable live-token peer for fitting: it trades a token with a
 * positive market cap and a positive TVL, and it is not a wrapped, staked or bridged product,
 * not an exchange product and not a versioned pool — the same exclusions the board applies,
 * so the peers are the protocols a pre-token launch would actually be compared with. */
function isFittingPeer(p: SnapshotProtocol): boolean {
  if (p.mcap_usd === null || p.mcap_usd <= 0) return false;
  if (p.tvl_usd <= 0) return false;
  if (p.category !== null && WRAPPED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGES.some((e) => p.name.startsWith(e))) return false;
  return true;
}

/** The minimum live peers a category needs for its own multiple; fewer fall back to global. */
const CATEGORY_PEER_MIN = 5;

/** The bounds of a category factor, so a small sample cannot dominate the board. */
const CATEGORY_FACTOR_MIN = 0.5;
const CATEGORY_FACTOR_MAX = 2.0;

/** The bounds of the token-odds multiplier. */
const ODDS_FLOOR = 0.7;
const ODDS_RANGE = 0.3;

/**
 * Fit the model from the snapshot's own live-token peers. The global multiple is the median
 * market-cap-to-TVL ratio over all comparable live peers; a category with at least five live
 * peers gets its own median (as a factor over the global, clamped); token-odds is the share
 * of protocols in the category that already trade a token. Two deterministic held-out splits
 * (every fifth peer by slug order, residues 4 and 1) test the fit: each fits the multiple on
 * its training split and reports the median absolute percentage error and the Spearman rank
 * correlation on the held-out split. Deterministic: the same snapshot always fits the same
 * numbers, in the same order.
 */
export function fitModel(snapshot: Snapshot): FittedModel {
  const peers = snapshot.protocols.filter(isFittingPeer).sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const globalMultiple = peers.length > 0 ? median(peers.map((p) => p.mcap_usd! / p.tvl_usd)) : MODEL.base_multiple;

  const byCategory = new Map<string, number[]>();
  for (const p of peers) {
    const key = p.category ?? '';
    const list = byCategory.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    byCategory.set(key, list);
  }
  const categoryMultiple: Record<string, number> = {};
  const categoryFactor: Record<string, number> = {};
  for (const [cat, ratios] of byCategory) {
    const mult = ratios.length >= CATEGORY_PEER_MIN ? median(ratios) : globalMultiple;
    categoryMultiple[cat] = Math.round(mult * 1e4) / 1e4;
    categoryFactor[cat] = Math.round(Math.min(CATEGORY_FACTOR_MAX, Math.max(CATEGORY_FACTOR_MIN, mult / globalMultiple)) * 1e4) / 1e4;
  }

  const totalByCat = new Map<string, number>();
  const liveByCat = new Map<string, number>();
  for (const p of snapshot.protocols) {
    const key = p.category ?? '';
    totalByCat.set(key, (totalByCat.get(key) ?? 0) + 1);
    if (p.mcap_usd !== null) liveByCat.set(key, (liveByCat.get(key) ?? 0) + 1);
  }
  const tokenOdds: Record<string, number> = {};
  for (const [cat, total] of totalByCat) {
    const rate = total > 0 ? (liveByCat.get(cat) ?? 0) / total : 0;
    tokenOdds[cat] = Math.round((ODDS_FLOOR + ODDS_RANGE * rate) * 1e4) / 1e4;
  }

  const heldOut: HeldOutTest[] = [];
  for (const residue of [4, 1]) {
    const test = peers.filter((_, i) => i % 5 === residue);
    const train = peers.filter((_, i) => i % 5 !== residue);
    if (train.length === 0 || test.length === 0) continue;
    const fit = median(train.map((p) => p.mcap_usd! / p.tvl_usd));
    const apes = test.map((p) => Math.abs(p.tvl_usd * fit - p.mcap_usd!) / p.mcap_usd!);
    heldOut.push({
      split: `every 5th by slug, residue ${residue}`,
      train_count: train.length,
      test_count: test.length,
      fit_multiple: Math.round(fit * 1e4) / 1e4,
      median_ape: Math.round(median(apes) * 1e3) / 1e3,
      spearman: Math.round(spearman(test.map((p) => p.tvl_usd), test.map((p) => p.mcap_usd!)) * 1e3) / 1e3,
    });
  }

  return {
    global_multiple: Math.round(globalMultiple * 1e4) / 1e4,
    live_peer_count: peers.length,
    category_multiple: categoryMultiple,
    category_factor: categoryFactor,
    token_odds: tokenOdds,
    held_out: heldOut,
  };
}

/** The multipliers and the implied value one protocol gets under `model` and the fitted model. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  fitted: FittedModel,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; breadthMult: number; catFactor: number; oddsMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor +
    (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const extraChains = Math.min(Math.max(protocol.chains.length - 1, 0), model.breadth_max_chains);
  const breadthMult = 1 + extraChains * model.breadth_per_chain;
  const catKey = protocol.category ?? '';
  const catFactor = fitted.category_factor[catKey] ?? 1;
  const oddsMult = fitted.token_odds[catKey] ?? 1;
  const base = protocol.tvl_usd * fitted.global_multiple * catFactor * oddsMult;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * breadthMult));
  return { implied, growthPct, growthMult, maturityMult, breadthMult, catFactor, oddsMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const WRAPPED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Exchanges whose name at the start of a protocol name marks an exchange product. */
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** A whole word wrapped, staked or staking anywhere in a name. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and not a wrapped, staked or bridged
 * product of a token that already trades, not an exchange, not a versioned pool. This is the
 * watchlist's own rule, applied to every row alike — the watchlist is the floor, not a special case.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && WRAPPED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGES.some((e) => p.name.startsWith(e))) return false;
  return true;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL, fitted: FittedModel = fitModel(snapshot)): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names, whatever its TVL.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other rankable pre-token protocol, at any TVL. The floor is never the
  // whole board: these are the launches the radar exists to find before anyone else lists them.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const { implied, growthPct, growthMult, maturityMult, breadthMult, catFactor, oddsMult, age } = impliedValue(p, snapshot.as_of, model, fitted);
    return { p, implied, growthPct, growthMult, maturityMult, breadthMult, catFactor, oddsMult, age };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: fitted.global_multiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      breadth_multiplier: round4(s.breadthMult),
      category_factor: round4(s.catFactor),
      token_odds: round4(s.oddsMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age, s.implied).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Keep a note of the date and the transaction hash.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 300;
  if (p.tvl_usd >= 500_000_000) return 200;
  if (p.tvl_usd >= 50_000_000) return 150;
  return 75;
}

/** How long to stay active, from the protocol's age: younger protocols need a longer record. */
function activeDaysFor(age: number | null): number {
  if (age === null) return 60;
  if (age < 120) return 90;
  if (age < 365) return 60;
  return 30;
}

/** The category's one core action, in words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `Lend $${capital} of USDC on ${name} (${chain}) and leave the loan open so interest accrues.`;
  }
  if (c.includes('dex') || c.includes('leveraged farm')) {
    return `Add $${capital} of liquidity to the main pool of ${name} on ${chain} and hold the LP position.`;
  }
  if (c.includes('yield') || c.includes('aggregator')) {
    return `Deposit $${capital} of USDC into the highest-yield vault on ${name} (${chain}) and stay deposited.`;
  }
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) {
    return `Fund a ${name} account on ${chain} with $${capital} of USDC and open a small hedged trade.`;
  }
  if (c.includes('rwa') || c.includes('real world')) {
    return `Buy $${capital} of the tokenised asset offered by ${name} on ${chain} and hold it.`;
  }
  if (c.includes('stable')) {
    return `Mint $${capital} of the stable asset issued by ${name} on ${chain} and keep it minted.`;
  }
  if (c.includes('prediction')) {
    return `Back one outcome with $${capital} on ${name} (${chain}) and leave the position to settle.`;
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('onchain capital')) {
    return `Allocate $${capital} to a ${name} vault on ${chain} and keep the vault shares.`;
  }
  if (c.includes('liquid restaking') || c.includes('restak')) {
    return `Restake $${capital} of the liquid staking token through ${name} on ${chain} and keep the receipt.`;
  }
  if (c.includes('insurance')) {
    return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  }
  if (c.includes('bridge')) {
    return `Move $${capital} of USDC to ${chain} through ${name} and put the bridged funds to work in its app.`;
  }
  return `Open a $${capital} position on ${name} (${chain}) and keep it open.`;
}

/** Format a dollar amount compactly, as the verdict step shows it. */
function fmtVerdictUsd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return `$${Math.round(n)}`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is
 * derived from the protocol's own record (category, chains, TVL, age) and from the model's own
 * implied value, never from a hand-written list. Step six is the costed verdict: what the
 * farm costs in gas and active time, set against the implied value, so a reader can see
 * whether the farm is worth their hours — and the honest caveat that a farmer only ever
 * gets a small share of a launch, never the whole implied value.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, implied: number): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const days = activeDaysFor(age);
  const action = actionFor(p, capital, chain);
  const openGas = capital >= 200 ? 10 : 5;
  const weeks = Math.max(1, Math.ceil(days / 7));
  const totalGas = 3 + openGas + 2 * weeks;
  const activeMinutes = 10 + 20 + 10 * weeks + 10 + 5;
  const activeHours = Math.round((activeMinutes / 60) * 10) / 10;
  const perHour = Math.round(implied / (activeMinutes / 60));
  const gasPct = implied > 0 ? (totalGas / implied) * 100 : 0;
  const gasPctText = gasPct < 0.01 ? 'under 0.01%' : `${gasPct.toFixed(2)}%`;
  return [
    {
      text: `Set aside one wallet for this farm only, fund it with $${capital} plus gas, and store its seed phrase offline where nobody else can reach it.`,
      cost: 'about $3 of gas for the first transfer',
      time: '10 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${openGas} of gas`,
      time: '20 minutes to open',
    },
    {
      text: `Do one real action every week on the protocol — a deposit, a swap, a borrow, a vote — and keep each receipt.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Stay active for at least ${days} days, so the activity spans more than one snapshot window.`,
      cost: `the $${capital} stays in the position`,
      time: `${days} days`,
    },
    {
      text: `When a points page or a claim opens, use only the link the protocol itself publishes, and never pay anyone to claim for you.`,
      cost: 'nothing to check; never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Verdict: about $${totalGas} of gas and ${activeHours} hours of active time over ${days} days to farm a launch the model prices at ${fmtVerdictUsd(implied)}. The gas is ${gasPctText} of the implied value, about ${fmtVerdictUsd(perHour)} of implied value for each hour you spend — but that is the whole launch, never your share. Farm it only if you would use the protocol anyway.`,
      cost: `about $${totalGas} of gas in all`,
      time: `about ${activeHours} hours over ${days} days`,
    },
    {
      text: `Log the wallet, the dates and every transaction hash, so you can repeat the farm or unwind it cleanly.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live tokens view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan derived in the page. */
export function radarRow(row: BoardRow, onWatchlist: boolean): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    category_factor: row.model.category_factor,
    token_odds: row.model.token_odds,
    on_watchlist: onWatchlist,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const fitted = fitModel(snapshot);
  const effectiveModel: ModelConstants = { ...model, base_multiple: fitted.global_multiple };
  const board = buildBoard(snapshot, effectiveModel, fitted);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: effectiveModel,
    model_version: MODEL_VERSION,
    fitted,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, snapshot.watchlist.includes(r.slug))),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
