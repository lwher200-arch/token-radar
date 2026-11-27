# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/lwher200-arch/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/lwher200-arch/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a frozen snapshot of the protocol universe
(DefiLlama data, 758 protocols), ranks every pre-token protocol by an implied
value, and hands in a dashboard a reader can use — a board, a detail view for
each protocol, filters, and a farm plan per protocol.

Entered on [make.fun](https://make.fun/?ref=75k23xv8&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) as
`token-radar-01`.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22+, standard library only. `main.ts` reads the snapshot, writes
`board.json` (the ranked board), `data.js` (the dashboard's dataset),
`dashboard/` and `screenshots/`, and `dossier.json` (the judge's dossier).

## The model (radar-2)

```
implied = TVL × category multiple × growth × maturity × breadth
```

- **Category multiple**: the median market-cap-to-TVL ratio of the live-token
  protocols in that category, computed from the snapshot itself. A category
  the market already values richly earns a richer multiple; a category with
  fewer than three live comparables takes the global median.
- **Growth**: the 7-day TVL change, clamped to −50%…+100%.
- **Maturity**: rises with the days since DefiLlama first listed the protocol.
- **Breadth**: rewards running on more chains.

No protocol name is ever special-cased; the same function scores every row.
The dashboard's model sandbox re-ranks the board from the same components,
so a reader can move the dials and see the ranking move.

## The board

198 rows: the snapshot's 40 watchlist protocols plus every other rankable
pre-token protocol below the floor. Live-token protocols are kept apart and
shown with the market's own values. Each row carries a six-step farm plan
derived from its category, chains, TVL and age, with a cost and a time per
step.

“Records no token” means the DefiLlama record carries none, not that the
protocol has none. Nothing here predicts whether or when a token is issued,
and nothing here is financial advice.
