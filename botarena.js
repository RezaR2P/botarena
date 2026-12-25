// BotArena core — deterministic, no network. Browser + Node.
(function (root) {
  function rng(seed) { let s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function orders(seed) {
    const r = rng(seed), out = [];
    for (let i = 0; i < 30; i++) {
      const size = 1 + Math.floor(r() * 5);
      const ceiling = Math.max(8, Math.min(28, size * 3 + 2 + Math.floor(r() * 14)));
      out.push({ id: i + 1, size, ceiling });
    }
    return out;
  }
  // Bot interface: ({order, capacity, ordersLeft, seat}) => integer bid or null (pass)
  const bots = {
    Sprint: ({ order, capacity }) => capacity >= order.size ? order.size * 3 + 1 : null,
    Marge: ({ order, capacity }) => capacity >= order.size ? Math.min(order.ceiling, order.size * 3 + 6) : null,
    Taktik: ({ order, capacity, ordersLeft }) => {
      if (capacity < order.size) return null;
      const scarce = capacity / Math.max(1, ordersLeft) < 1.2;
      return Math.min(order.ceiling, order.size * 3 + (scarce ? 7 : 3));
    },
    "Zufall-fix": (() => { let r = rng(42); return ({ order, capacity }) => capacity >= order.size ? Math.min(order.ceiling, order.size * 3 + 1 + Math.floor(r() * 8)) : null; })(),
    // Version-comparison variants
    "Taktik-v1": ({ order, capacity }) => capacity >= order.size ? Math.min(order.ceiling, order.size * 3 + 4) : null,
    "Taktik-v2": ({ order, capacity, ordersLeft }) => {
      if (capacity < order.size) return null;
      return Math.min(order.ceiling, order.size * 3 + (ordersLeft <= 8 ? 2 : 6));
    },
  };
  function valid(bid, order, capacity) {
    return Number.isInteger(bid) && bid > order.size * 3 && bid <= order.ceiling && capacity >= order.size;
  }
  function playHalf(seed, nameA, nameB, swap) {
    // Reset seeded bot determinism per half by reseeding Zufall-fix via fresh closure is handled by fixed sequence reset below.
    const list = orders(seed);
    let cap = { A: 24, B: 24 }, score = { A: 0, B: 0 }, log = [];
    // seat priority: A in first half, B after swap
    const priority = swap ? "B" : "A";
    list.forEach((order, i) => {
      const ctx = (seat) => ({ order, capacity: cap[seat], ordersLeft: 30 - i, seat });
      let bidA = bots[nameA](ctx("A")), bidB = bots[nameB](ctx("B"));
      if (!valid(bidA, order, cap.A)) bidA = null;
      if (!valid(bidB, order, cap.B)) bidB = null;
      let winner = null, why = "both passed / invalid";
      if (bidA !== null && bidB !== null) {
        if (bidA < bidB) { winner = "A"; why = "lowest valid bid"; }
        else if (bidB < bidA) { winner = "B"; why = "lowest valid bid"; }
        else { winner = priority; why = "tie, seat priority " + priority; }
      } else if (bidA !== null) { winner = "A"; why = "only valid bid"; }
      else if (bidB !== null) { winner = "B"; why = "only valid bid"; }
      let profit = 0;
      if (winner) { profit = (winner === "A" ? bidA : bidB) - order.size * 3; cap[winner] -= order.size; score[winner] += profit; }
      log.push({ order: order.id, size: order.size, ceiling: order.ceiling, bidA, bidB, winner, why, profit, capA: cap.A, capB: cap.B, scoreA: score.A, scoreB: score.B, half: swap ? 2 : 1 });
    });
    return { log, score };
  }
  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; return h.toString(16).padStart(8, "0"); }
  function duel(seed, nameA, nameB) {
    // Zufall-fix must be deterministic per duel: rebuild it seeded by duel seed+names
    const saved = bots["Zufall-fix"];
    let r = rng(seed * 7919 + nameA.length * 31 + nameB.length);
    bots["Zufall-fix"] = ({ order, capacity }) => capacity >= order.size ? Math.min(order.ceiling, order.size * 3 + 1 + Math.floor(r() * 8)) : null;
    const h1 = playHalf(seed, nameA, nameB, false);
    const h2 = playHalf(seed, nameA, nameB, true);
    bots["Zufall-fix"] = saved;
    const totalA = h1.score.A + h2.score.A, totalB = h1.score.B + h2.score.B;
    const log = h1.log.concat(h2.log);
    return { seed, botA: nameA, botB: nameB, log, totalA, totalB, winner: totalA === totalB ? "draw" : totalA > totalB ? nameA : nameB, hash: hash(JSON.stringify(log)) };
  }
  function leaderboard(seed) {
    const names = ["Sprint", "Marge", "Taktik", "Zufall-fix"], table = {};
    names.forEach(n => table[n] = { name: n, w: 0, d: 0, l: 0, pts: 0, score: 0, games: 0 });
    for (let i = 0; i < names.length; i++) for (let j = 0; j < names.length; j++) {
      if (i === j) continue;
      const d = duel(seed + i * 100 + j, names[i], names[j]);
      const a = table[names[i]], b = table[names[j]];
      a.games++; b.games++; a.score += d.totalA; b.score += d.totalB;
      if (d.winner === "draw") { a.d++; b.d++; a.pts++; b.pts++; }
      else if (d.winner === names[i]) { a.w++; b.l++; a.pts += 3; } else { b.w++; a.l++; b.pts += 3; }
    }
    return Object.values(table).map(r => ({ ...r, avg: +(r.score / r.games).toFixed(1) })).sort((x, y) => y.pts - x.pts || y.avg - x.avg);
  }
  function compare(seed) {
    const opponents = ["Sprint", "Marge", "Zufall-fix"], rows = [];
    opponents.forEach((opp, k) => {
      const v1 = duel(seed + k, "Taktik-v1", opp), v2 = duel(seed + k, "Taktik-v2", opp);
      const changed = v1.log.filter((e, i) => e.winner !== v2.log[i].winner).map(e => e.order + " (half " + e.half + ")");
      rows.push({ opponent: opp, v1: v1.totalA, v2: v2.totalA, diff: v2.totalA - v1.totalA, changed });
    });
    return rows;
  }
  const api = { bots, orders, duel, leaderboard, compare, hash };
  if (typeof module !== "undefined") module.exports = api;
  root.BotArena = api;
})(typeof window !== "undefined" ? window : globalThis);
