// Tokyo Bay rules, one check per rule. Expected values come from the tutorial text, the card art and NOTES.md rulings, not from the code.
const { test, describe } = require('node:test'), A = require('node:assert/strict');
const { page, tbgame } = require('./harness.js');
const plain = x => JSON.parse(JSON.stringify(x));
const tiles = p => plain(p.G.tl);

describe('setup', () => {
  test('12 monsters (6 base + 6 new) and 50 cards with art', () => {
    const p = page(); A.equal(p.run('TBM').length, 12); A.deepEqual(plain(p.run('TBM.slice(0,6).map(m=>m.n)')), ['H.A.D.E.S.', 'Gigarex', 'Pagura', 'Iron Back', 'Kraken', 'Cyber Bunny']);
    const CB = p.run('CB'); A.equal(CB.length, 50); A.equal(new Set(CB.map(c => c[0])).size, 50);
  });
  test('start: 24 base tiles, 4 King tiles each, 6 support tokens each, 3 cards on the board, no edition mark in Classic', () => {
    const p = tbgame(), G = p.G; A.equal(G.ed, 'b'); A.equal(G.ds.length, 24); A.deepEqual(plain(G.kt), [[101, 102, 103, 104], [101, 102, 103, 104]]); A.deepEqual(plain(G.sup), [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]]); A.equal(G.mkt.length, 3);
    A.equal(page().run('(startWith(0,1),G.ed)'), undefined);
  });
});

describe('dice and tracks', () => {
  test('three smashes hurt the Rival for 3', () => { const p = tbgame(); const h = p.G.hp[1]; p.resolve('sssehh'); p.pass(); A.equal(p.G.hp[1], h - 3 + 0) });
  test('three Fame pull the Fame marker 1 space and place a tile there', () => {
    const p = tbgame(); p.resolve('fffeee'); p.pass(); A.equal(p.G.pos.g, 1); A.ok(tiles(p).g[1] > 0, 'tile on space 1');
  });
  test('the start space never gets a tile', () => { const p = tbgame({ pos: { g: 1 } }); p.run('tbPull(1,"g",1)'); A.equal(p.G.pos.g, 0); A.equal(tiles(p).g[0], undefined) });
  test('pulling past the last space captures a tile', () => {
    const p = tbgame({ pos: { g: 4 }, tl: { g: { 4: 1 } } }); p.resolve('fffeee'); p.pass(); A.equal(p.G.pos.g, 4); A.equal(p.G.cap[0].length, 1);
  });
});

describe('winning', () => {
  test('3 captured tiles win', () => { const p = tbgame({ pos: { g: 4 }, tl: { g: { 4: 1 } }, cap: [[1, 1], []] }); p.resolve('fffeee'); p.pass(); A.equal(p.G.over, 0) });
  test('a Rival at 0 life loses', () => { const p = tbgame({ hp: [10, 2] }); p.resolve('sssehh'); p.pass(); A.equal(p.G.over, 0) });
  test('the Colossal condition: 20 hearts wins', () => { const p = tbgame({ hp: [20, 10], mx: [30, 10], keep: [['Colossal'], []] }); p.resolve('eeeeee'); p.pass(); A.equal(p.G.over, 0) });
});

describe('support tokens', () => {
  test('rolling Fame only once offers a token after resolving, and the token becomes a fixed extra die next turn', () => {
    const p = tbgame(); p.G.dice = [3, 2, 2, 2, 2, 2]; p.G.hold = p.G.dice.map(() => false); p.G.rolls = 1; p.act('resolve'); A.equal(p.G.q.k, 'sup');
    const before = p.G.sup[0].length; p.pass(0); A.equal(p.G.sup[0].length, before - 1, 'a token is used up'); A.equal(p.G.sa[0].length, 1);
  });
});

describe('edition handling', () => {
  test('the edition is part of the hash input', () => { const p = tbgame(), h = p.run('hashG()'); p.G.ed = undefined; A.notEqual(p.run('hashG()'), h) });
  test('Classic-only actions do nothing in a Tokyo Bay game', () => { const p = tbgame(), h = p.run('hashG()'); p.act('amkt'); A.equal(p.run('hashG()'), h) });
});
