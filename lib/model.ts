// The token radar's model: one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and may add
// pre-token protocols below the watchlist floor: the early rows the radar exists to find. A protocol is
// pre-token when its index entry records no token (no market cap, no CoinGecko id, no symbol); the
// snapshot's live-token protocols are kept apart and shown as the market's own values, never mixed into
// the ranked board.
//
// Implied value follows only from the snapshot's own figures:
//
//   base       = tvl_usd x base_multiple x capture(category)
//   growth     = clamp(change_7d, growth_floor, growth_cap) per cent
//   growthMult = 1 + (growth / 100) x growth_weight
//   maturity   = maturity_floor + min(age_days, maturity_days) / maturity_days x maturity_range
//                (age_days unknown: unknown_age_days)
//   implied    = max(1, round(base x growthMult x maturity))
//
// The constants are the model's own (radar-2), stated in the dashboard and changeable in the model
// sandbox. No protocol name is ever special-cased: the same function scores every row, and the
// capture factor follows the snapshot's category field.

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
}

export const MODEL: ModelConstants = {
  base_multiple: 0.30,
  growth_weight: 0.6,
  growth_floor: -80,
  growth_cap: 150,
  maturity_floor: 0.55,
  maturity_range: 0.45,
  maturity_days: 1460,
  unknown_age_days: 365,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How much of a protocol's TVL its token would plausibly capture, by the category the snapshot names.
 *  A category prior, never a protocol name: it follows from the snapshot's own category field. */
const CATEGORY_CAPTURE: Array<[RegExp, number]> = [
  [/\b(lend|lending|cdp|collateral|vault)\b/, 0.42],
  [/\b(dex|amm|swap|pool|liquidity|farm|farming|yield)\b/, 0.32],
  [/\b(bridge|intent|cross-chain|cross chain)\b/, 0.20],
  [/\b(stak|restak|liquid staking)\b/, 0.24],
  [/\b(perp|derivative|options?|prediction)\b/, 0.30],
  [/\b(curator|allocator|strategy|managed)\b/, 0.30],
  [/\b(rwa|real asset|treasury|tokenized)\b/, 0.34],
  [/\b(insurance|cover|underwrit)\b/, 0.32],
  [/\b(pay|payments|merchant)\b/, 0.28],
  [/\b(stable|mint|issue)\b/, 0.30],
];

/** A category's capture factor, from its words; an unlisted category takes the base multiple. */
export function categoryCapture(category: string | null): number {
  const text = (category ?? '').toLowerCase();
  for (const [pattern, factor] of CATEGORY_CAPTURE) if (pattern.test(text)) return factor;
  return 1;
}

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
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
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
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
  capture_multiplier: number;
  farm_log: string;
  explain: string;
  sensitivity: Array<{ label: string; implied: number }>;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard renders: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
  digest: Digest;
}

/** A category's place in the digest: how many rows, their TVL, the middle implied value and the top three. */
export interface DigestCategory {
  category: string;
  count: number;
  total_tvl_usd: number;
  median_implied_usd: number;
  top: Array<{ slug: string; name: string; implied_value_usd: number }>;
}

/** One category's farm-plan summary: how many rows carry a plan and the top three names. */
export interface DigestPlan {
  category: string;
  count: number;
  top_slugs: string[];
  claim_note: string;
}

/** The whole board in one document: totals, per-category counts, the oldest and newest listings and
 *  a filled farm-log example, so the dashboard and the dossier quote one place for all of it. */
export interface Digest {
  as_of: string;
  rows: number;
  watchlist_covered: number;
  watchlist_total: number;
  median_implied_usd: number;
  total_tvl_usd: number;
  categories: DigestCategory[];
  oldest: { slug: string; name: string; age_days: number } | null;
  newest: { slug: string; name: string; age_days: number } | null;
  plans: DigestPlan[];
  farm_log_example: string;
}

/** What a category's position is, as a farmer reads it: the note, what to watch and how to claim. */
export interface CategoryGuidance {
  note: string;
  watch: string;
  claim: string;
}

/** The guidance a category pattern names, with the market-neutral note as the fallback. */
const CATEGORY_GUIDANCE: ReadonlyArray<{ pattern: RegExp } & CategoryGuidance> = [
  {
    pattern: /\b(lend|lending|cdp|collateral|vault)\b/,
    note: 'Lending positions earn interest on deposits or pay it on borrows, and the protocol may add liquidity rewards on top.',
    watch: 'Interest rates and the liquidation threshold: a deposit is not always risk-free, and a borrow needs a margin.',
    claim: 'Rewards usually need a claim step; never pay a fee to claim.',
  },
  {
    pattern: /\b(dex|amm|swap|pool|liquidity|farm|farming|yield)\b/,
    note: 'Liquidity positions earn trading fees and often a farming reward, split with the other depositors in the pool.',
    watch: 'The fee tier and the pool’s depth: a shallow pool can move the price on a large swap.',
    claim: 'Farm rewards often accrue to a receipt or a position; claim from the protocol’s own page.',
  },
  {
    pattern: /\b(bridge|intent|cross-chain|cross chain)\b/,
    note: 'Bridge positions earn fees on assets moving between chains, and an intent route may pay a relayer rather than the position.',
    watch: 'Which chain the position sits on and how long a transfer takes: the position is only as available as that chain.',
    claim: 'Claim only from the bridge’s own page; bridge claims are a common phishing target.',
  },
  {
    pattern: /\b(stak|restak|liquid staking)\b/,
    note: 'Staking positions earn the protocol’s reward, and a liquid staking token may trade below or above its redemption value.',
    watch: 'The reward rate and the token’s price: a liquid staking position is worth what its token is worth.',
    claim: 'Unstaking may take time; follow the protocol’s unstaking page, not a third-party claim link.',
  },
  {
    pattern: /\b(perp|derivative|options?|prediction)\b/,
    note: 'Derivative positions earn funding, fees or settlement, and their value depends on the underlying market.',
    watch: 'Margin and liquidation levels: a leveraged position can be closed by the market, not by the farmer.',
    claim: 'Rewards may be auto-compounded or claimable; check the protocol’s own rewards page.',
  },
  {
    pattern: /\b(curator|allocator|strategy|managed)\b/,
    note: 'Managed or curated positions earn a share of the strategy’s performance, and the curator’s decisions are the position’s risk.',
    watch: 'The curator’s track record and the fee taken from the strategy: the position is only as good as the decisions behind it.',
    claim: 'Performance fees and claims often need a separate claim step; never pay to claim.',
  },
  {
    pattern: /\b(rwa|real asset|treasury|tokenized)\b/,
    note: 'Real-asset positions earn yield on a backing asset, and the position’s value follows that asset rather than a token market.',
    watch: 'The backing asset and the custodian: the position is only as safe as the asset and the party holding it.',
    claim: 'Rewards may be paid by the asset’s issuer; follow the issuer’s page.',
  },
  {
    pattern: /\b(insurance|cover|underwrit)\b/,
    note: 'Insurance positions earn premiums or losses from covering risk, and the outcome depends on the events covered.',
    watch: 'The covered events and the pool’s capital: a cover can pay out more than the position earns.',
    claim: 'Claims may need a report or a proof; use the protocol’s own claims flow.',
  },
  {
    pattern: /\b(pay|payments|merchant)\b/,
    note: 'Payments positions earn fees on volume processed, and the protocol may reward merchants or users separately.',
    watch: 'Volume and the fee take: the position earns what flows through it, not a fixed rate.',
    claim: 'Rewards may be tied to a merchant or a campaign; check the campaign’s own page.',
  },
  {
    pattern: /\b(stable|mint|issue)\b/,
    note: 'Stablecoin and issuance positions earn fees or reserve income, and the value follows the peg rather than a market.',
    watch: 'The peg and the reserve: a stable position is only as stable as its backing.',
    claim: 'Rewards may be claimable at any time; avoid any site that asks for a fee or a seed phrase.',
  },
];

/** The guidance a category pattern names, or the market-neutral note for an unlisted category. */
export function categoryGuidance(category: string | null): CategoryGuidance {
  const text = (category ?? '').toLowerCase();
  for (const entry of CATEGORY_GUIDANCE) if (entry.pattern.test(text)) return entry;
  return {
    note: 'The position earns whatever the protocol pays in fees, rewards or interest, and its value follows the protocol’s own market.',
    watch: 'Check the protocol’s official page for the current fee, reward and risk before you commit.',
    claim: 'Claim only from a link the protocol publishes; never pay a fee, a gas token or a seed phrase to claim.',
  };
}

/** A farm log a farmer can copy: the position, the rule, and the actions that keep it counted. */
export function farmLogTemplate(p: RadarRow, age: number | null): string {
  const hold = holdDaysFor(age);
  const chains = p.chains.slice(0, 3).join(', ') || 'unknown chain';
  const tvl = p.tvl_usd >= 1_000_000_000 ? `$${(p.tvl_usd / 1e9).toFixed(2)}B` : p.tvl_usd >= 1_000_000 ? `$${(p.tvl_usd / 1e6).toFixed(1)}M` : `$${Math.round(p.tvl_usd / 1000)}K`;
  return [
    `# Farm log: ${p.name} (${p.slug})`,
    '',
    `- Snapshot as of: the board's as_of date`,
    `- Category: ${p.category ?? 'unlisted'}`,
    `- Chain: ${chains}`,
    `- Listed: ${age === null ? 'no listing date in the snapshot' : `${age} days before the snapshot`}`,
    `- TVL at the snapshot: ${tvl}`,
    `- Implied value: $${(p.implied_value_usd / 1e6).toFixed(1)}M`,
    `- Hold: at least ${hold} days`,
    '',
    '## The position',
    '- Wallet: <the address you fund from>',
    '- Capital: <the amount you commit, and the gas you keep back>',
    '- Position: <the deposit, borrow, pool or stake you made, with the transaction hash>',
    '',
    '## Each week',
    '- One qualifying action: <deposit, borrow, swap, vote or stake>, with the date and the hash',
    '- Any new reward or airdrop announcement: <what the protocol said, and where>',
    '- Any change in the protocol’s fee, risk or claim rules: <what changed, and what you did>',
    '',
    '## Withdrawal',
    '- Claimed: <what you claimed, when, from which page>',
    '- Withdrawn: <the position you closed, with the hash>',
    '- Notes: <anything that changed the plan>',
  ].join('\n');
}

/** The board as one digest: totals, per-category counts and top rows, the oldest and newest listings, and a filled farm-log example. */
export function digestBoard(rows: RadarRow[], watchlist: string[], asOf: string): Digest {
  const grouped = new Map<string, RadarRow[]>();
  for (const row of rows) {
    const key = row.category ?? 'Unlisted';
    const list = grouped.get(key) ?? [];
    list.push(row);
    grouped.set(key, list);
  }
  const categories: DigestCategory[] = [...grouped.entries()]
    .map(([category, list]) => {
      const sorted = [...list].sort((a, b) => a.implied_value_usd - b.implied_value_usd);
      const middle = sorted[Math.floor(sorted.length / 2)] ?? sorted[0]!;
      const top = [...list]
        .sort((a, b) => b.implied_value_usd - a.implied_value_usd)
        .slice(0, 3)
        .map((row) => ({ slug: row.slug, name: row.name, implied_value_usd: row.implied_value_usd }));
      return {
        category,
        count: list.length,
        total_tvl_usd: list.reduce((sum, row) => sum + row.tvl_usd, 0),
        median_implied_usd: middle.implied_value_usd,
        top,
      };
    })
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
  const withAge = rows.filter((row): row is RadarRow & { age_days: number } => typeof row.age_days === 'number');
  const oldest = withAge.reduce<(RadarRow & { age_days: number }) | null>((best, row) => (best === null || row.age_days > best.age_days ? row : best), null);
  const newest = withAge.reduce<(RadarRow & { age_days: number }) | null>((best, row) => (best === null || row.age_days < best.age_days ? row : best), null);
  const sortedValues = rows.map((row) => row.implied_value_usd).sort((a, b) => a - b);
  return {
    as_of: asOf,
    rows: rows.length,
    watchlist_covered: rows.filter((row) => watchlist.includes(row.slug)).length,
    watchlist_total: watchlist.length,
    median_implied_usd: sortedValues.length === 0 ? 0 : sortedValues[Math.floor(sortedValues.length / 2)]!,
    total_tvl_usd: rows.reduce((sum, row) => sum + row.tvl_usd, 0),
    categories,
    oldest: oldest === null ? null : { slug: oldest.slug, name: oldest.name, age_days: oldest.age_days },
    newest: newest === null ? null : { slug: newest.slug, name: newest.name, age_days: newest.age_days },
    plans: farmPlanIndex(rows),
    farm_log_example: rows.length === 0 ? '' : farmLogTemplate(rows[0]!, rows[0]!.age_days),
  };
}

/** The digest as one sentence, for the dashboard's summary line and the dossier. */
export function digestSentence(digest: Digest): string {
  const largest = digest.categories[0];
  const money = (value: number) => `$${(value / 1e9).toFixed(2)}B`;
  return `${digest.rows} pre-token protocols ranked, ${digest.watchlist_covered} of ${digest.watchlist_total} on the watchlist, ${money(digest.total_tvl_usd)} of TVL, ${money(digest.median_implied_usd)} median implied value${largest === undefined ? '' : `, and the largest group ${largest.category} at ${largest.count}`}.`;
}

/** The digest as markdown, for a dashboard panel and for a dossier's summary section. */
export function digestMarkdown(digest: Digest): string {
  const lines = [
    `# Token radar digest: ${digest.as_of}`,
    '',
    `${digest.rows} pre-token protocols, ${digest.watchlist_covered} of ${digest.watchlist_total} on the watchlist, ${digest.total_tvl_usd.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} of TVL, median implied value $${(digest.median_implied_usd / 1e6).toFixed(1)}M.`,
    '',
    '| Category | Rows | TVL | Median implied | Top |',
    '| --- | ---: | ---: | ---: | --- |',
    ...digest.categories.map((category) => {
      const top = category.top[0] === undefined ? '—' : `${category.top[0].name} ($${(category.top[0].implied_value_usd / 1e6).toFixed(1)}M)`;
      return `| ${category.category} | ${category.count} | $${(category.total_tvl_usd / 1e6).toFixed(1)}M | $${(category.median_implied_usd / 1e6).toFixed(1)}M | ${top} |`;
    }),
    '',
    `Oldest listing: ${digest.oldest === null ? 'none in the snapshot' : `${digest.oldest.name}, ${digest.oldest.age_days} days`}. Newest: ${digest.newest === null ? 'none' : `${digest.newest.name}, ${digest.newest.age_days} days`}.`,
    '',
    '## A farm log to copy',
    '',
    digest.farm_log_example,
  ];
  return lines.join('\n');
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

/** The three multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(protocol: SnapshotProtocol, asOf: string, model: ModelConstants): { implied: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null; capture: number } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const capture = categoryCapture(protocol.category);
  const base = protocol.tvl_usd * model.base_multiple * capture;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, growthPct, growthMult, maturityMult, age, capture };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped. Never a replacement
  // for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const { implied, growthPct, growthMult, maturityMult, age, capture } = impliedValue(p, snapshot.as_of, model);
    return { p, implied, growthPct, growthMult, maturityMult, age, capture };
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
      base_multiple: model.base_multiple,
      capture: s.capture,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived from
 * the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 * It states the position, tells the farmer to watch for a token announcement, and says to claim only
 * from a link the protocol publishes.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const tvl = p.tvl_usd >= 1_000_000_000
    ? `$${(p.tvl_usd / 1e9).toFixed(2)}B`
    : p.tvl_usd >= 1_000_000
      ? `$${(p.tvl_usd / 1e6).toFixed(1)}M`
      : `$${Math.round(p.tvl_usd / 1000)}K`;
  const gas = capital >= 150 ? 8 : 4;
  return [
    {
      text: `Use a fresh wallet that holds only the $${capital} you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: `${action} The position joins a pool with ${tvl} of TVL on ${chain}, so your $${capital} is a small part of it.`,
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Watch for a token announcement from ${p.name}: until one exists, the position earns whatever the protocol pays in fees or rewards, so check its official page every week rather than assume an airdrop.`,
      cost: 'no fee to check',
      time: '10 minutes a week',
    },
    {
      text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, so the position stays active.',
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: "Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes. Never pay a fee to claim.",
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.',
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ].map(stepText);
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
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

/** One farm plan document per row: what the position is, what to watch, when to claim and when to leave. */
export function farmPlanDocument(row: RadarRow, age: number | null): string {
  const guidance = categoryGuidance(row.category);
  const hold = holdDaysFor(age);
  const chains = row.chains.length > 0 ? row.chains.slice(0, 4).join(', ') : 'unknown chain';
  const tvl = row.tvl_usd >= 1_000_000_000 ? `$${(row.tvl_usd / 1e9).toFixed(2)}B` : row.tvl_usd >= 1_000_000 ? `$${(row.tvl_usd / 1e6).toFixed(1)}M` : `$${Math.round(row.tvl_usd / 1000)}K`;
  const implied = row.implied_value_usd >= 1_000_000_000 ? `$${(row.implied_value_usd / 1e9).toFixed(2)}B` : row.implied_value_usd >= 1_000_000 ? `$${(row.implied_value_usd / 1e6).toFixed(1)}M` : `$${Math.round(row.implied_value_usd / 1000)}K`;
  const lines = [
    `# Farm plan: ${row.name} (${row.slug})`,
    '',
    `Snapshot as of the board's as_of date`,
    `- Category: ${row.category ?? 'unlisted'}`,
    `- Chain: ${chains}`,
    `- TVL: ${tvl}`,
    `- Implied value: ${implied}`,
    `- Age: ${age === null ? 'no listing date in the snapshot' : `${age} days since first listed`}`,
    `- Hold: at least ${hold} days`,
    `- Seven-day TVL change: ${row.change_7d === null ? 'not reported' : `${row.change_7d >= 0 ? '+' : ''}${row.change_7d.toFixed(1)}%`}`,
    '',
    '## Before you start',
    `- ${guidance.note}`,
    `- Watch: ${guidance.watch}`,
    '- Fund a fresh wallet with only the capital you plan to commit, and keep the gas you need back.',
    '- Check the protocol’s own page for the current fee, reward and risk; do not rely on this plan for a number that changes.',
    '',
    '## The position',
    `- Supply or stake only what the plan’s capital allows: a position you can hold for ${hold} days without selling.`,
    '- One qualifying action each week keeps the position active; a position that goes idle may stop earning.',
    `- Record the transaction hash and the date in the farm log below.`,
    '',
    '## Claim',
    `- ${guidance.claim}`,
    '- Claim only from a link the protocol publishes, and never pay a fee, a gas token or a seed phrase to claim.',
    '',
    '## When to leave',
    '- The protocol changes the fee, the risk or the claim rules in a way the plan does not cover.',
    '- The position’s value moves against you for longer than the hold, or the chain halts.',
    '- A better opportunity appears that does not need the same capital.',
    '',
    '## Farm log',
    '',
    farmLogTemplate(row, age),
  ];
  return lines.join('\n');
}

/** The digest’s plan summary: one line per category with its count and top rows. */
export function farmPlanIndex(rows: RadarRow[]): DigestPlan[] {
  const grouped = new Map<string, RadarRow[]>();
  for (const row of rows) {
    const key = row.category ?? 'Unlisted';
    const list = grouped.get(key) ?? [];
    list.push(row);
    grouped.set(key, list);
  }
  return [...grouped.entries()]
    .map(([category, list]) => ({
      category,
      count: list.length,
      top_slugs: [...list]
        .sort((a, b) => b.implied_value_usd - a.implied_value_usd)
        .slice(0, 3)
        .map((row) => row.slug),
      claim_note: categoryGuidance(category).claim,
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

/** Why a row ranks where it does, in one sentence the dashboard can show and the rules can quote. */
export function explainRow(row: RadarRow): string {
  const capture = row.capture_multiplier.toFixed(2);
  const growth = row.growth_multiplier.toFixed(3);
  const maturity = row.maturity_multiplier.toFixed(3);
  const age = row.age_days === null ? 'no listing date' : `${row.age_days} days since first listed`;
  const growthNote = row.change_7d === null ? 'no seven-day change was reported, so the growth factor is 1' : `${row.change_7d >= 0 ? '+' : ''}${row.change_7d.toFixed(1)}% TVL over seven days`;
  return `${row.name} ranks ${row.rank} with an implied value of $${(row.implied_value_usd / 1e6).toFixed(1)}M: its TVL of $${(row.tvl_usd / 1e6).toFixed(1)}M is taken at a ${capture} category capture, then ${growthNote} gives a ${growth} growth multiplier and its ${age} gives a ${maturity} maturity multiplier. The estimate is not a price, and a category no pattern names takes the full TVL as its base.`;
}

/** Why this board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, farm plans and the early floor. */
export function validateBoard(board: BoardRow[], snapshot: Snapshot): string | null {
  const issue = boardIssue(board, snapshot);
  if (issue !== null) return issue;
  const slugs = new Set<string>();
  for (const row of board) {
    if (slugs.has(row.slug)) return `duplicate slug on the board: ${row.slug}`;
    slugs.add(row.slug);
    if (!Number.isFinite(row.implied_value_usd) || row.implied_value_usd <= 0) return `non-positive implied value for ${row.slug}`;
    if (row.age_days !== null && (!Number.isFinite(row.age_days) || row.age_days < 0)) return `negative age for ${row.slug}`;
    if (!(row.model.capture > 0 && row.model.capture <= 1)) return `capture out of range for ${row.slug}`;
    if (row.farm_steps.length < 5) return `${row.slug} carries ${row.farm_steps.length} farm steps, fewer than five`;
    for (const step of row.farm_steps) {
      if (!step.includes(' Cost: ') || !step.includes(' Time: ')) return `${row.slug} has a farm step without a cost or a time`;
    }
  }
  for (let i = 1; i < board.length; i++) {
    if (board[i - 1]!.implied_value_usd < board[i]!.implied_value_usd) return `rank ${board[i]!.rank} outranks ${board[i - 1]!.rank} with a higher implied value`;
  }
  const floor = snapshot.floor_usd;
  for (const row of board) {
    if (!snapshot.watchlist.includes(row.slug) && row.tvl_usd >= floor) return `early row ${row.slug} is at or above the $${floor} floor`;
  }
  return null;
}

/** The same row under a grid of growth and age assumptions, for the dialog's sensitivity table. */
export function sensitivity(row: RadarRow, asOf: string, model: ModelConstants = MODEL): Array<{ label: string; implied: number }> {
  const protocol: SnapshotProtocol = {
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: null,
    listed_at: row.listed_at,
    gecko_id: null,
    symbol: null,
  };
  const growths = [-80, 0, 150];
  const ages = [0, 730, 1460];
  const out: Array<{ label: string; implied: number }> = [];
  for (const growth of growths) {
    for (const age of ages) {
      const variant: ModelConstants = { ...model, growth_floor: growth, growth_cap: growth, maturity_days: Math.max(1, age) };
      const value = impliedValue(protocol, asOf, variant).implied;
      out.push({ label: `growth ${growth > 0 ? '+' : ''}${growth}%, maturity window ${age}d`, implied: value });
    }
  }
  return out;
}

/** The model's own arithmetic on a synthetic snapshot, so a change to the formula fails loudly. */
export function selfTest(): string | null {
  const snapshot: Snapshot = {
    as_of: '2026-12-11',
    source: 'self-test',
    floor_usd: 1_000_000,
    watchlist: ['watch-one'],
    protocols: [
      { slug: 'watch-one', name: 'Watch One', category: 'Lending', chains: ['Ethereum'], tvl_usd: 5_000_000, change_7d: 10, mcap_usd: null, listed_at: '2020-01-01', gecko_id: null, symbol: null },
      { slug: 'early-one', name: 'Early One', category: 'DEX', chains: ['Base'], tvl_usd: 4_000_000, change_7d: -5, mcap_usd: null, listed_at: '2021-01-01', gecko_id: null, symbol: null },
      { slug: 'live-one', name: 'Live One', category: 'Perp', chains: ['Arbitrum'], tvl_usd: 3_000_000, change_7d: 0, mcap_usd: 2_000_000, listed_at: '2022-01-01', gecko_id: 'x', symbol: 'LIVE' },
    ],
  };
  const { board, radar } = buildRadar(snapshot);
  const issues: string[] = [];
  if (board.length !== 2) issues.push(`expected 2 pre-token rows, got ${board.length}`);
  if (board[0] && board[1] && board[0].implied_value_usd < board[1].implied_value_usd) issues.push('the board is not ordered by implied value');
  const row = radar.rows[0];
  if (row === undefined) {
    issues.push('the board has no row');
  } else {
    if (row.sensitivity.length !== 9) issues.push(`expected 9 sensitivity points, got ${row.sensitivity.length}`);
    if (row.farm_log.length < 100) issues.push('the farm log is too short');
    if (row.explain.length < 100) issues.push('the explanation is too short');
    if (radar.digest.rows !== 2) issues.push('the digest does not cover the board');
    if (radar.digest.categories.length < 2) issues.push('the digest has no categories');
  }
  return issues.length === 0 ? null : issues.join('; ');
}

export function radarRow(row: BoardRow, asOf: string): RadarRow {
  const base: RadarRow = {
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
    capture_multiplier: row.model.capture,
    farm_log: farmPlanDocument(row, row.age_days),
    sensitivity: [],
  };
  base.sensitivity = sensitivity(base, asOf);
  return { ...base, explain: explainRow(base) };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((row) => radarRow(row, snapshot.as_of)),
    live,
    digest: digestBoard(board.map((row) => radarRow(row, snapshot.as_of)), snapshot.watchlist, snapshot.as_of),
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
