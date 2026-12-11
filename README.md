# token-radar-20261211

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Technique-S/token-radar-20261211/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Technique-S/token-radar-20261211/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A static dashboard that reads a sealed protocol snapshot and ranks every pre-token protocol by an implied value computed only from the snapshot's own figures: TVL, seven-day growth, how long the protocol has run with no token, and a category capture prior. Every row carries a seven-step farm plan with a cost and a time, and the page ships a detail view for each protocol and a live-token view of the protocols that already trade.

## Run it

```sh
node main.ts --input /path/to/snapshot.json --output out
```

With the grader's mounts, `node main.ts` reads `/input/snapshot.json`, writes `/output/board.json`, `/output/data.js`, copies `dashboard/` and `screenshots/` to `/output/` and writes `/output/dossier.json`. The dashboard is static and needs no network: `out/dashboard/index.html` reads `out/data.js`, which `main.ts` writes beside it from the same board.

---

<sub>Entered on [make.fun](https://make.fun/?ref=deg3pknd&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>