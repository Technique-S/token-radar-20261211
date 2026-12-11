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

## What the board does with it

The watchlist (40 protocols at or above the $50M floor with no token on record) is the floor and is
always covered. The early radar adds the 160 pre-token protocols below that floor with the most TVL,
so a board carries 200 rows and at least 60 of them name a protocol outside the watchlist. Protocols
that already trade are set aside in a separate live view with their market caps as facts, not model
output. The board's ranks are 1..N once each and implied value never rises as rank ascends; a board
whose rows share one implied value would be refused by the scorer, so the model never returns a flat
board. Every row carries a seven-step farm plan with a cost and a time, derived from its category,
chains, TVL and age.