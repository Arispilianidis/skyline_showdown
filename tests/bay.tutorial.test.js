// The Tokyo Bay tutorial, step by step: each test replays a situation the tutorial describes and checks its claim (step numbers are indexes in source/tutorial-comments.json of the capture).
const { test, describe } = require('node:test'), A = require('node:assert/strict');
const { tbgame } = require('./harness.js');
const plain = x => JSON.parse(JSON.stringify(x));

describe('tutorial replay', () => {
  test('step 9: 3 smashes deal 3 damage and an Energy die gives 1 Energy', () => {
    const p = tbgame(), h = p.G.hp[1]; p.resolve('sssexx'); A.equal(p.G.hp[1], h - 3); A.equal(p.G.en[0], 1);
  });
  test('step 10: hearts heal but never above the monster maximum', () => {
    const p = tbgame({ hp: [5, 5] }); const mx = p.G.mx[0]; p.G.hp[0] = mx - 1; p.resolve('hhhxxx'); A.equal(p.G.hp[0], mx);
  });
  test('step 14: 2 Energy renews all three cards', () => {
    const p = tbgame({ en: [2, 0] }); const before = plain(p.G.mkt); p.G.ph = 'buy'; p.act('refresh'); A.equal(p.G.en[0], 0); A.equal(p.G.mkt.length, 3); A.notDeepEqual(plain(p.G.mkt), before);
  });
  test('step 17-18: 4 Fame move the Fame marker 2 spaces, 2 tiles are drawn and both bonuses apply', () => {
    const p = tbgame({ ds: [1, 1, 1, 1], hp: [8, 12] }); p.resolve('ffffee'); A.equal(p.G.pos.g, 2); A.equal(Object.keys(p.G.tl.g).length, 2);
    A.equal(p.G.dt[0], 2, 'two dice-token tiles give 2 tokens');
  });
  test('step 17: matching works like Stars on its own track', () => {
    const p = tbgame({ ds: [1, 1, 1] }); p.resolve('dddddx'); A.equal(p.G.pos.h, 3); A.equal(p.G.pos.g, 0);
  });
  test('step 18: a heart tile heals and a smash tile hurts the Rival when stepped on', () => {
    const p = tbgame({ ds: [2, 4], hp: [5, 12] }); const o = p.G.hp[1]; p.resolve('fffeee'); A.equal(p.G.pos.g, 1);
    A.equal(p.G.hp[1], o - 1, 'tile 4: smash on the Rival');
  });
  test('step 25: past the end of your side the marker stays and you capture a tile', () => {
    const p = tbgame({ pos: { g: 4 }, tl: { g: { 4: 3 } }, ds: [2, 2] }); p.resolve('fffeee'); A.equal(p.G.pos.g, 4); A.equal(p.G.cap[0].length, 1);
  });
  test('step 26: both tracks complete and both markers on your last space wins', () => {
    const p = tbgame({ pos: { g: 3, h: 4 }, tl: { g: { 1: 1, 2: 1, 3: 1, 4: 1 }, h: { 1: 1, 2: 1, 3: 1, 4: 1 } } }); p.resolve('fffeee'); A.equal(p.G.over, 0);
  });
  test('step 11: you can take several support tokens at once', () => {
    const p = tbgame(); p.G.dice = [3, 4, 2, 2, 2, 2]; p.G.hold = p.G.dice.map(() => false); p.G.rolls = 1; p.act('resolve'); A.equal(p.G.supN, 2);
  });
});
