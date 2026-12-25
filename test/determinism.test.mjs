// Determinism and rules tests. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const BotArena = require('../botarena.js');

test('same seed and bots always produce the identical duel log and hash', () => {
  for (const [seed, a, b] of [[7, 'Sprint', 'Taktik'], [42, 'Marge', 'Zufall-fix'], [123, 'Zufall-fix', 'Sprint']]) {
    const d1 = BotArena.duel(seed, a, b);
    const d2 = BotArena.duel(seed, a, b);
    assert.deepEqual(d1.log, d2.log);
    assert.equal(d1.hash, d2.hash);
    assert.match(d1.hash, /^[0-9a-f]{8}$/);
  }
});

test('different seeds produce different order sequences', () => {
  assert.notDeepEqual(BotArena.orders(7), BotArena.orders(8));
});

test('orders obey the brief: 30 orders, size 1-5, ceiling 8-28', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const list = BotArena.orders(seed);
    assert.equal(list.length, 30);
    for (const o of list) {
      assert.ok(o.size >= 1 && o.size <= 5, `size ${o.size}`);
      assert.ok(o.ceiling >= 8 && o.ceiling <= 28, `ceiling ${o.ceiling}`);
    }
  }
});

test('duel plays the sequence twice with seats swapped, 60 log entries', () => {
  const d = BotArena.duel(7, 'Sprint', 'Taktik');
  assert.equal(d.log.length, 60);
  assert.equal(d.log.filter(e => e.half === 1).length, 30);
  assert.equal(d.log.filter(e => e.half === 2).length, 30);
  for (let i = 0; i < 30; i++) {
    assert.equal(d.log[i].size, d.log[i + 30].size);
    assert.equal(d.log[i].ceiling, d.log[i + 30].ceiling);
  }
});

test('every logged bid is valid, capacity never goes negative, profit is bid minus cost', () => {
  for (const name of Object.keys(BotArena.bots)) {
    const d = BotArena.duel(99, name, 'Taktik');
    for (const e of d.log) {
      for (const bid of [e.bidA, e.bidB]) {
        if (bid !== null) assert.ok(Number.isInteger(bid) && bid > e.size * 3 && bid <= e.ceiling);
      }
      assert.ok(e.capA >= 0 && e.capB >= 0 && e.capA <= 24 && e.capB <= 24);
      if (e.winner) {
        const bid = e.winner === 'A' ? e.bidA : e.bidB;
        assert.equal(e.profit, bid - e.size * 3);
        const other = e.winner === 'A' ? e.bidB : e.bidA;
        if (other !== null) assert.ok(bid <= other, 'lowest valid bid wins');
      } else assert.equal(e.profit, 0);
    }
    assert.equal(d.totalA, d.log[29].scoreA + d.log[59].scoreA);
    assert.equal(d.totalB, d.log[29].scoreB + d.log[59].scoreB);
  }
});

test('leaderboard is a full round-robin with 3/1/0 league points', () => {
  const board = BotArena.leaderboard(7);
  assert.equal(board.length, 4);
  for (const r of board) {
    assert.equal(r.w + r.d + r.l, 6, 'each pair, both seat orders');
    assert.equal(r.pts, r.w * 3 + r.d);
    assert.ok(Number.isFinite(r.avg));
  }
  assert.deepEqual(board, BotArena.leaderboard(7), 'leaderboard is deterministic');
});

test('version comparison runs both versions against the same three opponents', () => {
  const rows = BotArena.compare(7);
  assert.equal(rows.length, 3);
  for (const r of rows) assert.equal(r.diff, r.v2 - r.v1);
  assert.deepEqual(rows, BotArena.compare(7));
});

test('game/index.html is self-contained and makes no network request', () => {
  const html = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8');
  assert.ok(!/https?:\/\//.test(html), 'no external URL');
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket/.test(html), 'no network API');
  for (const name of ['Sprint', 'Marge', 'Taktik', 'Zufall-fix']) assert.ok(html.includes(name), name);
});
