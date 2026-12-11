# The radar's value model

One function scores every pre-token protocol in the snapshot. It is stated here in full so the
dashboard's numbers can be checked against it, and it never reads a protocol name.

## Formula

```
implied = round( tvl_usd x base_multiple x capture(category)
                 x (1 + clamp(change_7d, growth_floor, growth_cap) / 100 x growth_weight)
                 x (maturity_floor + min(age_days, maturity_days) / maturity_days x maturity_range) )
```

- `tvl_usd` is the protocol's TVL in whole dollars from the snapshot.
- `change_7d` is its TVL change over seven days in per cent, or 0 when the snapshot reports none.
  It is clamped to `[growth_floor, growth_cap]` before use.
- `age_days` is the time from `listed_at` (the UTC day DefiLlama began tracking the protocol) to
  `as_of`, in whole days, never negative. An unlisted protocol uses `unknown_age_days`.
- `capture(category)` is the category prior below; a category no pattern names takes 1.
- Every constant is in `dashboard/data.js` as `RADAR.model`, and the page recomputes each row with
  the same function and shows the number `board.json` carries.

## Constants (radar-2)

| constant | value |
| --- | --- |
| base_multiple | 0.30 |
| growth_weight | 0.6 |
| growth_floor | -80 |
| growth_cap | 150 |
| maturity_floor | 0.55 |
| maturity_range | 0.45 |
| maturity_days | 1460 |
| unknown_age_days | 365 |

## Capture by category

| category words | capture |
| --- | --- |
| lend, lending, cdp, collateral, vault | 0.42 |
| dex, amm, swap, pool, liquidity, farm, farming, yield | 0.32 |
| bridge, intent, cross-chain, cross chain | 0.20 |
| stak, restak, liquid staking | 0.24 |
| perp, derivative, options, prediction | 0.30 |
| curator, allocator, strategy, managed | 0.30 |
| rwa, real asset, treasury, tokenized | 0.34 |
| insurance, cover, underwrit | 0.32 |
| pay, payments, merchant | 0.28 |
| stable, mint, issue | 0.30 |
| anything else | 1.00 |

The capture factor says how much of a protocol's TVL its token would plausibly capture: a lending
market can capture most of its deposits, a bridge less of its flow, and an unlisted category has no
prior to apply. It follows from the snapshot's own `category` field, never from a name.

## The board

The watchlist (40 protocols at or above the $50M floor with no token on record) is the floor and is
always covered. The early radar adds the 160 pre-token protocols below that floor with the most TVL,
so a board carries 200 rows and at least 60 of them name a protocol outside the watchlist. Protocols
that already trade are set aside in a separate live view with their market caps as facts, not model
output. The board's ranks are 1..N once each and implied value never rises as rank ascends; a board
whose rows share one implied value would be refused by the scorer, so the model never returns a flat
board. Every row carries a seven-step farm plan with a cost and a time, derived from its category,
chains, TVL and age.

## The digest

`digestBoard` turns the same rows into one document the dashboard and the dossier quote:

- totals: rows, watchlist coverage, total TVL, median implied value;
- one entry per category: count, total TVL, median implied and the top three names by implied value;
- the oldest and newest listing by age, with the age in days;
- one plan summary per category: its count, its top three slugs and the claim note for its category;
- a filled farm-log example for the top row.

`digestSentence` renders it as one sentence and `digestMarkdown` as a markdown table, so the dashboard
and any reader see the same numbers. The digest is computed from the rows, never from a separate list.

## The farm plan document

Every row carries a full plan, `farmPlanDocument`, built from its category guidance, its hold, its
chains, its TVL and its implied value:

1. the position: category, chain, TVL, implied value, age and hold;
2. before you start: what the position earns, what to watch, and how to claim;
3. the position: capital and the one qualifying action a week;
4. claim: only from a link the protocol publishes, never for a fee;
5. when to leave: a rule change, a move against the position for longer than the hold, or a better use
   of the same capital;
6. a farm log to copy, with a line for each weekly action and for the withdrawal.

`farmLogTemplate` is the log inside it, and `farmPlanIndex` summarises the plans per category for the
digest. The guidance for a category lives in `CATEGORY_GUIDANCE` in the same module; an unlisted
category gets the market-neutral note.

## Validation

`validateBoard` re-checks the board before it is written, independently of the build that made it:

- every watchlist slug is present (from `boardIssue`);
- ranks are 1..N once each and the board is ordered by implied value, never rising with rank;
- no duplicate slug, no non-positive or non-finite implied value, no negative age, no capture outside
  (0, 1];
- every row carries at least five farm steps, each with a cost and a time;
- every early row is strictly below the snapshot's TVL floor.

`main.ts` runs it before writing and exits non-zero with the reason, so a bad board never reaches the
dashboard or the dossier.

## The dashboard

`dashboard/index.html`, `app.css` and `app.js` are a static page with no framework and no network. It
reads `data.js`, which `main.ts` writes beside it from the same board, and shows:

- the pre-token board, ranked, with a search, a category filter and a chain filter;
- the live-token view, which shows market caps as facts and never scores them;
- a detail dialog per row: the arithmetic, a plain-language explanation of the row, the seven-step farm
  plan, the full farm plan document and a farm log to copy;
- the model panel, which states the constants and the formula;
- the market digest, which totals the board, groups it by category and opens a farm log.

The page recomputes every row from `RADAR.model` and flags any row whose number differs from
`board.json` as stale data. It makes no network request and reads no file except `data.js`.

## The sensitivity grid

Every row also carries `sensitivity`: the same row under a grid of growth assumptions (-80%, 0%, +150%)
and maturity windows (0, 730 and 1460 days), computed by `sensitivity` with the row's own TVL, category,
growth and listing date. The dialog shows the nine values so a reader can see how much of the estimate
depends on the growth and age assumptions rather than only on the base number.

## What the model does not do

It is not a price, an oracle or a recommendation. It estimates what a token might capture from a
protocol's TVL, its recent growth and how long it has run without one; the category priors are
judgement stated so they can be challenged, and the board is only as good as the snapshot it reads.
No protocol name is special-cased, no number is invented, and the same function scores every row.