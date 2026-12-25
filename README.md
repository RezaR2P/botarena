[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/RezaR2P/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/RezaR2P/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

# BotArena

A complete, playable browser app where two autonomous bot strategies bid on delivery
orders, with deterministic replays, a leaderboard and a version comparison. Built for the
[make.fun](https://make.fun) bounty
[*"Build BotArena: a replayable duel arena for autonomous bots"*](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b).

## How to open the app

Open **`game/index.html`** in desktop Chrome (double-click it, or `File → Open`).
That is all: the app is one self-contained static file, it needs no build step, no
server, and it makes no network request. The engine source also lives at
`botarena.js` in this repository root (the same code, inlined into `game/index.html`).

## The discipline: sealed-bid delivery orders

- A duel has exactly **30 delivery orders**. Each needs **1–5 capacity units** and pays
  at most **8–28 points** (its price ceiling).
- Each bot starts with **24 capacity units**.
- On every order both bots see the order size, the price ceiling and their own remaining
  capacity. Each submits one hidden integer bid, or passes.
- A bid is valid only if it is **above the bot's cost (3 points per capacity unit)**,
  **not above the ceiling**, and the bot has enough capacity left.
- The **lowest valid bid wins**; on equal bids a fixed seat priority decides
  (seat A in the first half, seat B in the second).
- The winner spends the capacity and earns **its own bid minus its cost**.
- The whole order sequence is played **twice with the seats swapped**. Higher total
  score wins the duel; equal totals are a draw.

## Screens

1. **Arena / live duel** — choose bot A, bot B and a seed; play order by order with both
   bids, the winner, capacity left and running score visible; play, pause, step forward
   and back.
2. **Replay** — open any finished duel from its seed and step through every order; each
   order shows why it was won or lost, and the seed plus a short hash of the duel log are
   always on screen.
3. **Leaderboard** — round-robin of all built-in bots (each pair, both seat orders),
   with wins, draws, losses, league points (3 per win, 1 per draw) and average score.
4. **Version comparison** — Taktik-v1 and Taktik-v2 against the same three opponents on
   the same seeds, with the score difference and the orders where the result changed.
5. **Developer page** — the bot interface (below), plus JSON export and import of a
   full duel log.

## Built-in bots (deterministic)

- **Sprint** — bids the minimum profitable price to win volume.
- **Marge** — bids for margin.
- **Taktik** — adapts to remaining capacity and orders left.
- **Zufall-fix** — seeded pseudo-random (same seed, same bids; never `Math.random`).
- **Taktik-v1 / Taktik-v2** — the two versions used by the version-comparison screen.

## Determinism

The same seed and the same two bots always produce exactly the same duel log. The replay
screen shows the seed and a short (8-hex-digit) hash of the log, and the exported JSON
carries both, so any duel can be verified or reopened. Tests proving this:

```sh
node --test        # Node 22+
```

## Bot interface

A bot is a JavaScript function that receives the visible state and returns an integer
bid, or `null` to pass:

```js
({ order, capacity, ordersLeft, seat }) => bid | null
// order = { id, size (1–5), ceiling (8–28) }
// valid bid: integer, > 3 × size, ≤ ceiling, capacity ≥ size
```

## How to add a bot

Add one entry to the `bots` object in `botarena.js`, for example:

```js
const bots = {
  // …built-ins…
  MyBot: ({ order, capacity, ordersLeft }) =>
    capacity >= order.size ? Math.min(order.ceiling, order.size * 3 + 2) : null,
};
```

Then inline the updated `botarena.js` into `game/index.html` in place of the engine
`<script>` block (or simply open a page that loads `botarena.js` first — the engine
exposes `window.BotArena` in the browser and `module.exports` in Node). The new bot
appears in every picker automatically. Keep it deterministic: seed any randomness from
the duel, never use `Math.random`, `Date.now`, or network calls.

## Repository layout

```
game/index.html     the app (self-contained, opens directly, no build step)
botarena.js         engine source (same code as inlined in game/index.html)
main.ts             Node 22 entry: writes game/, screenshots/, dossier.json to /output
vendor/             the make.fun kit library main.ts hands the entry in with (unmodified)
screenshots/        1-live-duel, 2-replay, 3-leaderboard, 4-version-comparison
test/               determinism and rules tests (node --test)
README.md, LICENSE  this file, MIT license
```

## License

MIT — see `LICENSE`.
