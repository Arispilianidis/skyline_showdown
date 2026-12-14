// Every rule in the rulebook and the effect of every Power card, checked against the real game code. Run: node --test tests/
// The expected values come from the rulebook and the printed cards, not from the code. "Ruling:" marks a choice where the text is open.
const { test, describe } = require('node:test'), A = require('node:assert/strict');
const { game, page } = require('./harness.js');
const GIGA = 0, KITTY = 1, MEKA = 2, KING = 3, PENGUIN = 4, ALIEN = 5;
const plain = x => JSON.parse(JSON.stringify(x)); // values from the game window have their own Array type
const eq = (a, b, m) => A.deepEqual(plain(a), b, m);

describe('setup', () => {
  test('life points per monster', () => eq(page().run('T.map(t=>t.n+t.hp)'), ['Gigazaur14', 'Cyber Kitty13', 'Meka Dragon12', 'The King15', 'Space Penguin13', 'Alienoid14']));
  test('50 different Power cards, each with art, 3 on the board', () => {
    const p = game(), C = p.run('C'); A.equal(C.length, 50); A.equal(new Set(C.map(c => c[0])).size, 50);
    A.equal(p.G.mkt.length, 3); A.equal(p.G.deck.length, 47);
    const fs = require('fs'), path = require('path');
    for (const c of C) A.ok(fs.existsSync(path.join(__dirname, '..', p.run('CARD_IMG')[c[0]] || 'missing')), c[0] + ' art');
  });
  test('costs and types as printed', () => {
    const K = { 'Acid Attack': 6, 'Adrenaline Augment': 5, 'Alien Metabolism': 2, 'Antimatter Pellets': 5, 'Armor Plating': 6, 'Breaking News': 6, Camouflage: 4, 'Electrical Aura': 4, 'Extra Head': 7, 'Eye of the Storm': 2, 'Gentle Giant': 5, 'Giant Brain': 4, Hibernation: 5, 'In Shape': 4, 'In the Shadows': 5, 'Lightning Speed': 4, 'Made in a Lab': 3, 'Natural Selection': 4, Rebooting: 3, Regeneration: 4, Scrappy: 2, 'Signature Move': 6, 'Spiked Tail': 4, Superconductor: 2, 'Thunder Stomp': 4, 'Titanic Batteries': 4, Trendsetter: 3, Unchained: 3, 'Unstable DNA': 3, Unstoppable: 3, 'Utter Destruction': 4 };
    const D = { 'Cannonball!': 7, Dominate: 3, Energize: 10, Frenzy: 6, "Hors D'Oeuvres": 3, 'Jets Scrambled': 5, Kaijutsu: 5, 'Moment of Respite': 4, 'Monster Coaster': 7, Monumental: 5, 'Operation Media': 6, Photoshoot: 2, 'Sack the Stadium': 8, 'Seismic Test': 5, 'Snack Time': 3, 'Tesla Impulse': 6, "The Party's Over!": 4, 'Thermonuclear Cooking': 7, 'Too Cute': 3 };
    const C = page().run('C'); A.equal(Object.keys(K).length + Object.keys(D).length, 50);
    for (const c of C) { A.equal(c[1], c[2] ? K[c[0]] : D[c[0]], c[0]) }
  });
  test('which card brings which Buzz token', () => {
    const want = { anubis: ['Alien Metabolism', 'Cannonball!', 'Operation Media'], cat: ['Armor Plating', "Hors D'Oeuvres", 'Rebooting'], croc: ['Breaking News', 'Eye of the Storm', 'Trendsetter'], witch: ['Dominate', 'Kaijutsu', 'Titanic Batteries'], dragon: ['Electrical Aura', 'Energize', 'Scrappy'], baby: ['Gentle Giant', 'Photoshoot', 'Too Cute'], alien: ['In the Shadows', 'Lightning Speed', 'Moment of Respite'], penguin: ['Jets Scrambled', 'Tesla Impulse', 'Unchained'], bot: ['Acid Attack', 'Made in a Lab', 'Unstable DNA'], panda: ['Monumental', 'Thermonuclear Cooking', 'Utter Destruction'], octopus: ['Sack the Stadium', 'Signature Move', "The Party's Over!"] };
    const BZ = page().run('BZ'), got = {}; for (const n in BZ) (got[BZ[n]] ??= []).push(n);
    for (const k in want) A.deepEqual(got[k].sort(), want[k].sort(), k); A.equal(Object.keys(BZ).length, 33);
  });
  test('first player rolls 5 dice on the first turn only, second player starts with 1 energy', () => {
    for (let i = 0; i < 6; i++) {
      const p = page(); p.run(`autoRoll=()=>{};ai=()=>{};RS=${i * 99991};startWith(0,2)`); const f = p.G.cur;
      eq(p.G.en, f ? [1, 0] : [0, 1]); p.run('doRoll()'); A.equal(p.G.dice.length, 5);
      p.run("G.ph='buy';end()"); A.equal(p.G.cur, 1 - f); p.run('doRoll()'); A.equal(p.G.dice.length, 6); p.run("G.ph='buy';end()"); p.run('doRoll()'); A.equal(p.G.dice.length, 6);
    }
  });
});

describe('roll dice', () => {
  test('3 rolls, held dice stay, nothing after the third', () => {
    const p = game(); p.act('roll'); p.act('tog', 0); p.act('tog', 3); const d = [...p.G.dice]; p.act('roll');
    A.equal(p.G.dice[0], d[0]); A.equal(p.G.dice[3], d[3]); p.act('tog', 0); A.equal(p.G.hold[0], false, 'a held die can be taken back');
    p.act('roll'); A.equal(p.G.rolls, 3); const e = [...p.G.dice]; p.act('roll'); eq(p.G.dice, e);
  });
  test('you may stop after one roll but not before rolling', () => {
    const p = game(); p.act('resolve'); A.equal(p.G.ph, 'roll'); p.act('roll'); p.act('resolve'); A.equal(p.G.ph, 'buy');
    const e = plain([p.G.en, p.G.hp, p.G.pos]); p.act('resolve'); eq([p.G.en, p.G.hp, p.G.pos], e, 'a Roll resolves once');
  });
  test('dice tokens: before the first roll, one extra die each', () => {
    const p = game({ dt: [2, 0] }); p.act('sdt'); p.act('sdt'); p.act('sdt'); A.equal(p.G.dt[0], 0); p.act('roll'); A.equal(p.G.dice.length, 8);
    const q = game({ dt: [2, 0] }); q.act('roll'); q.act('sdt'); A.equal(q.G.dt[0], 2);
  });
  test('never more than 8 dice, and no token is wasted above that', () => {
    const p = game({ dt: [2, 0], keep: [['Extra Head', 'Natural Selection'], []] }); p.act('sdt'); A.equal(p.G.dt[0], 2); p.act('roll'); A.equal(p.G.dice.length, 8);
    const q = game({ dt: [2, 0], keep: [['Extra Head'], []] }); q.act('sdt'); q.act('sdt'); A.equal(q.G.dt[0], 1); q.act('roll'); A.equal(q.G.dice.length, 8);
  });
  test('dice are fair', () => {
    const p = page(), n = p.run('RS=7;(()=>{const c=[0,0,0,0,0,0],q=Array.from({length:36},()=>0);let l=0;for(let i=0;i<60000;i++){const x=R(6);c[x]++;q[l*6+x]++;l=x}return [c,q]})()');
    for (const x of n[0]) A.ok(Math.abs(x - 10000) < 500, 'face ' + x); for (const x of n[1]) A.ok(Math.abs(x - 60000 / 36) < 250, 'pair ' + x);
  });
});

describe('resolve dice', () => {
  const r = (s, o = {}) => { const p = game(o); p.resolve(s); return p };
  test('smash, heal, energy', () => { const p = r('ssshhe', { hp: [5, 13] }); eq(p.G.hp, [7, 10]); eq(p.G.en, [1, 0]) });
  test('healing stops at the starting value', () => eq(r('hhhsee', { hp: [12, 13] }).G.hp, [13, 12]));
  test('2 fame: nothing; 3: one space; 5: three spaces', () => { eq(r('ffshhe').G.pos, { g: 0, h: 0 }); eq(r('fffhhe').G.pos, { g: 1, h: 0 }); const p = r('dddddh'); eq(p.G.pos, { g: 0, h: 3 }) });
  test('the rival pulls the other way', () => { const p = game(); p.G.cur = 1; p.run("pull(1,'g',2)"); A.equal(p.G.pos.g, -2) });
  test('dice may be resolved in any order: the order that wins is used', () => {
    // Fame is on the last Spotlight space and Destruction just before the zone. Destruction first puts both inside at once.
    const p = r('fffddd', { g: 5, h: 2 }); A.equal(p.G.over, 0);
    const q = r('fffddd', { g: 2, h: 5 }); A.equal(q.G.over, 0);
  });
});

describe('end of the game', () => {
  test('rival at 0 life', () => { const p = game({ hp: [13, 3] }); p.resolve('sssshe'); A.equal(p.G.over, 0); A.equal(p.G.hp[1], 0) });
  test('a marker on your Victory space', () => { const p = game({ g: 6 }); p.resolve('fffhhe'); A.equal(p.G.over, 0) });
  test('space 6 is not a win', () => { const p = game({ g: 5 }); p.resolve('fffhhe'); A.equal(p.G.over, null) });
  test('the Victory space ends the movement', () => { const p = game({ g: 6 }); p.resolve('ffffff'); A.equal(p.G.pos.g, 7) });
  test('both markers in your Spotlight Zone', () => { for (const z of [3, 4, 5]) { const p = game({ g: z, h: 2 }); p.resolve('dddhhe'); A.equal(p.G.over, 0, 'zone ' + z) } });
  test('one in, one beyond the zone is not a win', () => { const p = game({ g: 6, h: 2 }); p.resolve('dddhhe'); A.equal(p.G.over, null) });
  test('zones on different sides are not a win', () => { const p = game({ g: -4, h: 2 }); p.resolve('dddhhe'); A.equal(p.G.over, null) });
  test('the game ends at any time: also while a marker is passing through', () => {
    const p = game({ g: 4, h: 2 }); p.resolve('dddddd'); A.equal(p.G.over, 0); A.equal(p.G.pos.h, 3);
  });
  test('the rival can win on their side', () => { const p = game({ g: -4, h: -2 }); p.G.cur = 1; p.run("pull(1,'h',1)"); A.equal(p.G.over, 1) });
  test('Jets Scrambled: when both would fall, the buyer falls first', () => { const p = game({ hp: [5, 5] }); p.buy('Jets Scrambled'); A.equal(p.G.over, 1) });
  test('nothing changes after the end', () => {
    const p = game({ hp: [5, 2], mkt: ['Snack Time', 'Photoshoot', 'Too Cute'], en: [9, 0] }); p.resolve('sshhhe'); A.equal(p.G.over, 0); const s = JSON.stringify([p.G.hp, p.G.en, p.G.pos, p.G.keep, p.G.mkt]);
    for (const [n, ...a] of [['buy', 2], ['refresh'], ['end'], ['roll'], ['resolve'], ['amkt', 0], ['sdt']]) p.act(n, ...a); A.equal(JSON.stringify([p.G.hp, p.G.en, p.G.pos, p.G.keep, p.G.mkt]), s);
  });
  test('the loser does not heal after the final blow', () => { const p = game({ hp: [8, 13], keep: [['Natural Selection'], []] }); p.resolve('hhhhes'); A.equal(p.G.over, 1); A.equal(p.G.hp[0], 0) });
});

describe('monsters', () => {
  const special = (t, n, o = {}) => { const p = game({ t: [t, KITTY], ...o }); p.resolve('x'.repeat(n) + (o.rest ?? 'hheeff').slice(0, 6 - n)); return p };
  test('Gigazaur: each pair pulls Fame or Destruction', () => {
    const p = special(GIGA, 4); A.equal(p.G.ph, 'tdl'); p.act('tdlPick', 'g'); p.act('tdlPick', 'h'); eq(p.G.pos, { g: 1, h: 1 }); A.equal(p.G.ph, 'buy'); p.act('tdlPick', 'h'); eq(p.G.pos, { g: 1, h: 1 });
    A.equal(special(GIGA, 1).G.ph, 'buy');
  });
  test('Gigazaur: the power may be used before the dice', () => {
    // Fame 5, Destruction 2: pulling Destruction with the power first wins, resolving the Fame triple first would not.
    const p = game({ t: [GIGA, KITTY], g: 5, h: 2 }); p.resolve('xxfffe'); A.equal(p.G.over, 0);
  });
  test('Cyber Kitty: 2=2, 3=4, 4=4, 5=6, 6=8 energy', () => { for (const [n, e] of [[1, 0], [2, 2], [3, 4], [4, 4], [5, 6], [6, 8]]) A.equal(special(KITTY, n, { rest: 'hffddh' }).G.en[0], e, n + ' special') });
  test('Meka Dragon: smash times special', () => { for (const [s, d] of [['sssxxf', 6], ['sssxff', 3], ['sssfff', 3], ['ssxxxx', 8]]) { const p = game({ t: [MEKA, KITTY] }); p.resolve(s); A.equal(13 - p.G.hp[1], d, s) } });
  test('Meka Dragon: cards that add smash are multiplied too', () => { const p = game({ t: [MEKA, KITTY], keep: [['Acid Attack'], []] }); p.resolve('sxxhhe'); A.equal(13 - p.G.hp[1], 4) });
  test('Space Penguin: one dice token per special, at most 2', () => { A.equal(special(PENGUIN, 1).G.dt[0], 1); A.equal(special(PENGUIN, 3).G.dt[0], 2); A.equal(special(PENGUIN, 2, { dt: [1, 0] }).G.dt[0], 2) });
  test('Alienoid: a pair adds one symbol, a third special adds it again', () => {
    const p = game({ t: [ALIEN, KITTY] }); p.resolve('hddxxx'); A.equal(p.G.ph, 'pick'); p.act('spkPick', 4); eq(p.G.pos, { g: 0, h: 2 }, 'rulebook example');
    const q = game({ t: [ALIEN, KITTY] }); q.resolve('hhddxx'); q.act('spkPick', 4); eq(q.G.pos, { g: 0, h: 1 });
  });
  test('Alienoid: 6 specials as 3+3 or 2+2+2', () => {
    const p = game({ t: [ALIEN, KITTY] }); p.resolve('xxxxxx'); p.act('spkMode', 1); p.act('spkPick', 0); p.act('spkPick', 2); p.act('spkPick', 2); eq([p.G.hp[1], p.G.en[0]], [12, 2]);
    const q = game({ t: [ALIEN, KITTY] }); q.resolve('xxxxxx'); q.act('spkMode', 0); q.act('spkPick', 0); q.act('spkPick', 2); eq([q.G.hp[1], q.G.en[0]], [11, 2]);
  });
  test('Alienoid may go back to rolling, and the added symbol counts for cards', () => {
    const p = game({ t: [ALIEN, KITTY], keep: [['Antimatter Pellets'], []] }); p.resolve('eeeexx'); p.act('back'); A.equal(p.G.ph, 'roll'); p.act('resolve'); p.act('spkPick', 2); A.equal(p.G.hp[1], 9); A.equal(p.G.pos.h, 2); A.equal(p.G.en[0], 5);
  });
  test('Alienoid can add a special symbol for Signature Move', () => { const p = game({ t: [ALIEN, KITTY], keep: [['Signature Move'], []] }); p.resolve('eeehxx'); p.act('spkPick', 5); A.equal(p.G.pos.g, 1) });
  test('The King: one token action per pair, 2 tokens at most, then he moves one', () => {
    const p = game({ t: [KING, KITTY] }); p.resolve('xxxxhe'); A.equal(p.G.kn, 2); p.act('kingPlace'); p.act('put', 'g', -2); p.act('kingPlace'); p.act('put', 'h', -2); A.equal(p.G.kn, 0); p.act('kingPlace'); A.equal(p.G.place, null);
    p.G.kn = 1; p.act('kingPlace'); A.equal(p.G.place, null, 'no third token'); p.act('kingMove'); p.act('kpick', 'g', -2); p.act('put', 'g', -5); eq(p.G.bz.map(t => t.m + t.s).sort(), ['g-5', 'h-2']); A.equal(p.G.kn, 0);
  });
  test('The King: a token under a marker cannot be moved', () => { const p = game({ t: [KING, KITTY], tokens: [['k0', 'g', 1]], g: 1, ph: 'buy' }); p.G.kn = 1; p.act('kingMove'); p.act('kpick', 'g', 1); A.equal(p.G.bz.length, 1); A.equal(p.G.place, null) });
  test('The King stops only his Rival, and the rest of the pull is lost', () => {
    const p = game({ t: [KING, KITTY], tokens: [['k0', 'g', -2]] }); p.G.cur = 1; p.run("pull(1,'g',4)"); A.equal(p.G.pos.g, -2); p.run("pull(1,'g',2)"); A.equal(p.G.pos.g, -4, 'starting on the token is a normal move');
    const q = game({ t: [KING, KITTY], tokens: [['k0', 'g', 2]] }); q.run("pull(0,'g',4)"); A.equal(q.G.pos.g, 4);
  });
});

describe('buy phase', () => {
  const M = ['Extra Head', 'Giant Brain', 'Regeneration'];
  test('rightmost card costs 1 less, the others slide right', () => {
    const p = game({ mkt: M, en: [10, 0], ph: 'buy' }); const top = p.G.deck[p.G.deck.length - 1]; p.act('buy', 2); A.equal(p.G.en[0], 7); eq(p.G.keep[0], ['Regeneration']); eq(p.G.mkt, [top, p.id('Extra Head'), p.id('Giant Brain')]);
    p.act('buy', 2); A.equal(p.G.en[0], 4, 'the discount applies again');
  });
  test('full price elsewhere, and not without the energy', () => { const p = game({ mkt: M, en: [6, 0], ph: 'buy' }); p.act('buy', 0); eq(p.G.keep[0], []); p.act('buy', 1); A.equal(p.G.en[0], 2) });
  test('no buying while rolling', () => { const p = game({ mkt: M, en: [20, 0] }); p.act('buy', 2); eq(p.G.keep[0], []); p.act('roll'); p.act('buy', 2); p.act('refresh'); eq(p.G.keep[0], []); A.equal(p.G.en[0], 20) });
  test('2 energy replaces all three, as often as you can pay, and is not a purchase', () => { const p = game({ mkt: M, en: [4, 0], ph: 'buy' }); p.act('refresh'); A.equal(p.G.mkt.filter(i => M.map(p.id).includes(i)).length, 0); p.act('refresh'); A.equal(p.G.en[0], 0); p.act('refresh'); A.equal(p.G.en[0], 0); p.end(); A.equal(p.G.en[0], 1) });
  test('+1 energy only without a purchase', () => { const p = game({ mkt: M, en: [5, 0], ph: 'buy' }); p.act('buy', 2); p.end(); A.equal(p.G.en[0], 2); A.equal(p.G.cur, 1) });
  test('the deck reshuffles without copies of cards in play', () => {
    for (let left = 0; left < 4; left++) {
      const p = game({ ph: 'buy', en: [99, 0], mkt: M, keep: [['Scrappy', 'Camouflage'], ['Hibernation']] }); p.G.deck = p.G.deck.slice(0, left);
      p.act('refresh'); const all = () => [...p.G.mkt, ...p.G.deck, ...p.G.keep[0].map(p.id), ...p.G.keep[1].map(p.id)]; A.equal(new Set(all()).size, all().length, 'refresh with ' + left);
      p.G.deck = []; p.G.mkt = M.map(p.id); p.act('buy', 2); A.equal(new Set(all()).size, all().length, 'buy on an empty deck'); A.ok(!p.G.mkt.includes(p.id('Regeneration')));
    }
  });
});

describe('Buzz tokens', () => {
  test('bonuses: smash, heal, energy, dice token', () => {
    const on = (id, s, o = {}) => { const p = game({ tokens: [[id, 'g', s]], hp: [5, 13], ...o }); p.run("pull(0,'g',1)"); return p.G };
    A.equal(on('cat', 1).hp[1], 12); A.equal(on('baby', 1).hp[0], 6); A.equal(on('bot', 1).en[0], 1); A.equal(on('panda', 1).dt[0], 1); A.equal(on('panda', 1, { dt: [2, 0] }).dt[0], 2);
  });
  test('every space passed gives its bonus, for either player', () => {
    const p = game({ tokens: [['witch', 'h', 1]], hp: [5, 13] }); p.run("pull(0,'h',4)"); eq(p.G.hp, [7, 11]);
    const q = game({ tokens: [['cat', 'g', -1]] }); q.G.cur = 1; q.run("pull(1,'g',1)"); eq(q.G.hp, [12, 13]);
  });
  test('placing: free spaces only, not on a token or marker', () => {
    const p = game({ tokens: [['cat', 'g', 2]], h: 3 }); const ok = (id, m, s) => p.run(`canPut('${m}',${s},{id:'${id}'})`);
    A.ok(!ok('baby', 'g', 2)); A.ok(!ok('baby', 'g', 0)); A.ok(!ok('baby', 'h', 3)); A.ok(ok('baby', 'h', 0), 'the free start space is allowed'); A.ok(ok('baby', 'g', 7)); A.ok(!ok('baby', 'g', 8)); A.ok(!ok('dragon', 'g', 1)); A.ok(!ok('croc', 'h', 1)); A.ok(ok('croc', 'h', 4)); A.ok(!ok('croc', 'h', 6));
  });
  test('a token is placed before the card works', () => { const p = game({ hp: [5, 13] }); p.buy('Photoshoot', { m: 'g', s: 1 }); A.equal(p.G.pos.g, 1); A.equal(p.G.hp[0], 6) });
  test('no other action while a token waits to be placed', () => { const p = game({ mkt: ['Extra Head', 'Giant Brain', 'Photoshoot'], en: [20, 0], ph: 'buy' }); p.act('buy', 2); A.ok(p.G.place); const e = p.G.en[0]; p.act('buy', 2); p.act('refresh'); p.act('end'); A.equal(p.G.en[0], e); A.equal(p.G.cur, 0); A.ok(p.G.place) });
  test('a token already out can be moved or left, but not under a marker', () => {
    const o = { tokens: [['baby', 'g', 3]], mkt: ['Extra Head', 'Giant Brain', 'Too Cute'], en: [9, 0], ph: 'buy' };
    let p = game(o); p.act('buy', 2); A.ok(p.G.place.u); p.act('put', 'h', 4); eq(p.G.bz.map(t => t.m + t.s), ['h4']); A.equal(p.G.hp[1], 11);
    p = game(o); p.act('buy', 2); p.act('skipTok'); eq(p.G.bz.map(t => t.m + t.s), ['g3']); A.equal(p.G.hp[1], 11);
    p = game({ ...o, g: 3 }); p.act('buy', 2); A.equal(p.G.place, null); A.equal(p.G.hp[1], 11);
  });
  test('longer track: one more step, the middle space has the bonus', () => {
    const p = game({ tokens: [['octopus', 'g', 1]], hp: [5, 13] }); eq(p.G.W.g, [8, 7]); p.run("pull(0,'g',1)"); A.equal(p.G.hp[0], 5); p.run("pull(0,'g',1)"); A.equal(p.G.hp[0], 6); p.run("pull(0,'g',5)"); A.equal(p.G.over, null); p.run("pull(0,'g',1)"); A.equal(p.G.over, 0);
  });
  test('shorter track: the middle space is skipped', () => { const p = game({ tokens: [['alien', 'h', 1]] }); eq(p.G.W.h, [6, 7]); p.run("pull(0,'h',2)"); A.equal(p.cell('h').slot, 3) });
  test('length tokens may also cover the empty start space', () => {
    for (const [id, s, w] of [['alien', -1, 13], ['alien', 0, 13], ['alien', -2, 13], ['octopus', -1, 15], ['octopus', 0, 15], ['penguin', 0, 15]]) {
      const p = game({ g: 5 }); A.ok(p.run(`canPut('g',${s},{id:'${id}'})`), id + s); p.token(id, 'g', s); A.equal(p.G.W.g[0] + p.G.W.g[1], w); A.equal(p.cell('g').slot, 5);
      let n = 0; p.G.cur = 1; while (p.G.over == null && n++ < 30) p.run("pull(1,'g',1)"); A.equal(p.cell('g').slot, -7); A.equal(n, id == 'alien' ? 11 : 13);
    }
  });
  test('markers stay put when a token is placed', () => { for (const s of [-6, -3, 3, 5]) { const p = game({ g: 1, h: -1 }); for (const id of ['octopus', 'alien']) { p.token(id, 'g', s); A.equal(p.cell('g').slot, 1); A.equal(p.cell('h').slot, -1); p.run("retok(()=>{G.bz=[]})") } } });
  test('Spotlight Zone: only token spaces entirely inside count', () => {
    const z = (id, s) => game({ tokens: [[id, 'g', s]] }).run("cells('g').filter(c=>c.t).map(c=>c.z)");
    eq(z('octopus', 2), [false, false, true]); eq(z('octopus', 3), [true, true, true]); eq(z('octopus', 5), [true, false, false]); eq(z('alien', 3), [true, true]); eq(z('alien', 4), [true, false]); eq(z('witch', 2), [false, true, true]);
  });
  test('a token on the Victory space still wins', () => { for (const [id, s] of [['cat', 7], ['octopus', 6], ['alien', 5], ['croc', 5]]) { const p = game({ tokens: [[id, 'g', s]], g: 4 }); p.run("pull(0,'g',9)"); A.equal(p.G.over, 0, id); A.equal(p.cell('g').slot, 7) } });
  test('buying without any free space still gives the card', () => { const p = game({ ph: 'buy' }); p.run("spots=()=>[]"); p.G.mkt[2] = p.id('Too Cute'); p.G.en[0] = 9; p.act('buy', 2); A.equal(p.G.hp[1], 11) });
});

describe('Keep cards', () => {
  const g = (n, o = {}) => game({ ...o, keep: [[].concat(n), o.rival || []] });
  test('Acid Attack: +1 smash every turn', () => { const p = g('Acid Attack'); p.resolve('hheeff'); A.equal(p.G.hp[1], 12) });
  test('Adrenaline Augment: +1 smash per marker in any Spotlight Zone', () => { for (const [a, b, d] of [[0, 0, 0], [4, 0, 1], [-4, 0, 1], [3, -5, 2], [6, 2, 0]]) { const p = g('Adrenaline Augment', { g: a, h: b }); p.resolve('hheeff'); A.equal(13 - p.G.hp[1], d, a + ',' + b) } });
  test('Alien Metabolism: discard one market card per turn, free', () => { const p = g('Alien Metabolism', { ph: 'buy', mkt: ['Extra Head', 'Giant Brain', 'Regeneration'] }); p.act('amkt', 1); eq(p.G.mkt.slice(1), [p.id('Extra Head'), p.id('Regeneration')]); const m = [...p.G.mkt]; p.act('amkt', 1); eq(p.G.mkt, m); p.end(); A.equal(p.G.en[0], 1) });
  test('Antimatter Pellets: 5 of a kind', () => { const p = g('Antimatter Pellets'); p.resolve('hhhhhe'); A.equal(p.G.hp[1], 9); A.equal(p.G.pos.h, 2); const q = g('Antimatter Pellets'); q.resolve('hhhhee'); A.equal(q.G.hp[1], 13); const r = g('Antimatter Pellets'); r.resolve('dddddh'); A.equal(r.G.hp[1], 9); A.equal(r.G.pos.h, 5) });
  test("Armor Plating: first damage of each rival turn", () => {
    const p = g('Armor Plating'); p.run('hurt(0,3,0)'); A.equal(p.G.hp[0], 10, 'not on your own turn'); p.end(); p.run('hurt(0,1,0)'); A.equal(p.G.hp[0], 10); p.run('hurt(0,2,0)'); A.equal(p.G.hp[0], 8); p.end(); p.end(); p.run('hurt(0,2,0)'); A.equal(p.G.hp[0], 7);
  });
  test('Breaking News: 1 Fame per card bought afterwards', () => { const p = g([]); p.buy('Breaking News'); A.equal(p.G.pos.g, 0); p.buy('Snack Time'); A.equal(p.G.pos.g, 1); p.buy('Extra Head'); A.equal(p.G.pos.g, 2) });
  test('Camouflage: one die per damage, each heart ignores 1', () => { for (let s = 1; s < 30; s++) { const p = g('Camouflage'); p.run(`RS=${s * 7919}`); const want = p.run('(()=>{const r=RS,d=Array.from({length:5},()=>R(6)).filter(x=>x==1).length;RS=r;return d})()'); p.run('hurt(0,5,0)'); A.equal(p.G.hp[0], 8 + want) } });
  test('Electrical Aura: 1 Destruction per 7 energy at the end of the turn', () => { for (const [e, n] of [[5, 0], [6, 1], [13, 2]]) { const p = g('Electrical Aura', { en: [e, 0], ph: 'buy' }); p.end(); A.equal(p.G.pos.h, n, e + '+1 energy') } });
  test('Extra Head: 7 dice', () => { const p = g('Extra Head'); p.act('roll'); A.equal(p.G.dice.length, 7) });
  test('Eye of the Storm: 1 energy per unused roll, available right after rolling', () => { for (const [r, e] of [[1, 2], [2, 1], [3, 0]]) { const p = g('Eye of the Storm', { dice: 'hhffdd', rolls: r }); p.act('resolve'); A.equal(p.G.en[0], e); p.end(); A.equal(p.G.en[0], e + 1) } const p = g(['Eye of the Storm', 'Giant Brain'], { dice: 'hhffdd', rolls: 1 }); p.act('resolve'); A.equal(p.G.en[0], 3) });
  test('Gentle Giant: 1 Fame without smash in the Roll', () => { const p = g('Gentle Giant'); p.resolve('hheeff'); A.equal(p.G.pos.g, 1); const q = g('Gentle Giant'); q.resolve('sheeff'); A.equal(q.G.pos.g, 0); const r = g(['Gentle Giant', 'Acid Attack']); r.resolve('hheeff'); A.equal(r.G.pos.g, 0) });
  test('Giant Brain: 4 rolls', () => { const p = g('Giant Brain'); for (let i = 0; i < 6; i++) p.act('roll'); A.equal(p.G.rolls, 4) });
  test('Hibernation: no damage, sleep for 6 hearts or discard', () => {
    let p = g('Hibernation', { hp: [4, 13], begin: 1 }); A.equal(p.G.ph, 'hib'); p.run('hurt(0,5,0)'); A.equal(p.G.hp[0], 4); p.act('roll'); p.act('resolve'); p.act('end'); A.equal(p.G.cur, 0, 'a choice is needed first');
    p.act('hibSleep', 0); A.equal(p.G.hp[0], 10); A.equal(p.G.cur, 1); A.equal(p.G.en[0], 0, 'the turn ends immediately'); eq(p.G.keep[0], ['Hibernation']);
    p = g('Hibernation', { hp: [4, 13], begin: 1 }); p.act('hibDiscard', 0); A.equal(p.G.ph, 'roll'); p.run('hurt(0,1,0)'); A.equal(p.G.hp[0], 3); eq(p.G.keep[0], []);
    p = g(['Hibernation', 'Eye of the Storm', 'Electrical Aura'], { en: [7, 0], begin: 1 }); p.act('hibSleep', 0); A.equal(p.G.en[0], 7); A.equal(p.G.pos.h, 0);
  });
  test('In Shape: 1 energy per damage over 3 pulls 1 Fame', () => { const p = g('In Shape', { en: [9, 0] }); p.resolve('sssssf'); p.act('inPay'); p.act('inPay'); p.act('inPay'); A.equal(p.G.pos.g, 2); A.equal(p.G.en[0], 7); const q = g('In Shape', { en: [9, 0] }); q.resolve('sssfde'); q.act('inPay'); A.equal(q.G.pos.g, 0) });
  test('In Shape counts damage a surviving rival took before Unstoppable', () => { const p = g('In Shape', { en: [9, 0], hp: [13, 6], rival: ['Unstoppable'] }); p.resolve('ssssss'); A.equal(p.G.hp[1], 1); p.act('inPay'); A.equal(p.G.pos.g, 1) });
  test('In the Shadows: reroll Fame dice any time, held ones stay', () => {
    const p = g('In the Shadows', { dice: 'ffhhee' }); p.act('tog', 0); A.equal(p.G.hold[0], true, 'Fame dice can still be held after the last roll'); p.act('tog', 2); A.equal(p.G.hold[2], false, 'other dice cannot');
    p.run('RS=1'); p.act('shRoll', 0); A.equal(p.G.dice[0], 3); eq(p.G.dice.slice(2), [1, 1, 2, 2]); let n = 0; while (p.G.dice[1] == 3 && n++ < 50) p.act('shRoll', 0); A.notEqual(p.G.dice[1], 3); const d = [...p.G.dice]; p.act('shRoll', 0); eq(p.G.dice, d);
  });
  test('Lightning Speed: empty token spaces hit the rival', () => {
    const p = g('Lightning Speed', { tokens: [['octopus', 'g', 1]], hp: [5, 13] }); p.run("pull(0,'g',3)"); eq(p.G.hp, [6, 11]); const q = g('Lightning Speed', { tokens: [['alien', 'h', 1]] }); q.run("pull(0,'h',2)"); A.equal(q.G.hp[1], 11);
    const r = game({ tokens: [['octopus', 'g', 1]] }); r.run("pull(0,'g',3)"); A.equal(r.G.hp[1], 13); const k = g('Lightning Speed', { t: [KING, KITTY], tokens: [['k0', 'g', 1]] }); k.run("pull(0,'g',1)"); A.equal(k.G.hp[1], 13, "The King's token has no empty space");
  });
  test('Made in a Lab: one card at the start of the turn for 1 less, minimum 1', () => {
    const p = g('Made in a Lab', { mkt: ['Extra Head', 'Giant Brain', 'Scrappy'], en: [10, 0], begin: 1 }); A.equal(p.run('cost(2)'), 1, '2 -1 -1 is at least 1'); A.equal(p.run('cost(1)'), 3); p.act('buy', 1); A.equal(p.G.en[0], 7); const e = p.G.en[0]; p.act('buy', 1); A.equal(p.G.en[0], e); p.act('roll'); p.act('resolve'); p.G.en[0] = 0; p.end(); A.equal(p.G.en[0], 0, 'it was a purchase');
    const q = g('Made in a Lab', { en: [10, 0], mkt: ['Extra Head', 'Giant Brain', 'Frenzy'], begin: 1 }); q.act('roll'); q.act('resolve'); A.equal(q.run('cost(1)'), 4);
  });
  test('Natural Selection: +4 energy +4 hearts, 7 dice, 10 damage for 4 of a kind', () => { const p = game({ hp: [5, 13] }); p.buy('Natural Selection'); A.equal(p.G.hp[0], 9); A.equal(p.G.en[0], 21); const q = g('Natural Selection'); q.act('roll'); A.equal(q.G.dice.length, 7); q.resolve('hhhheef'); A.equal(q.G.hp[0], 7, '13-10+4'); const r = g('Natural Selection'); r.resolve('hhheeff'); A.equal(r.G.hp[0], 13) });
  test('Rebooting: skip Resolve for 2 dice tokens and 2 energy, then gone', () => { const p = g('Rebooting', { dice: 'ssssee' }); p.act('reb', 0); eq([p.G.hp[1], p.G.dt[0], p.G.en[0], p.G.ph], [13, 2, 2, 'buy']); eq(p.G.keep[0], []); p.act('resolve'); A.equal(p.G.hp[1], 13) });
  test('Regeneration: +1 heart once per turn', () => { const p = g('Regeneration', { hp: [5, 13] }); p.resolve('heffdd'); A.equal(p.G.hp[0], 7); p.run('heal(0,1)'); A.equal(p.G.hp[0], 8); const q = g('Regeneration'); q.run('heal(0,1)'); q.G.hp[0] = 5; q.run('heal(0,1)'); A.equal(q.G.hp[0], 7, 'healing at full life does not use it up') });
  test('Scrappy: dice token when a marker leaves a token', () => { const p = g('Scrappy', { tokens: [['dragon', 'g', 1]] }); p.run("pull(0,'g',2)"); A.equal(p.G.dt[0], 1, 'the dice bonus'); p.run("pull(0,'g',1)"); A.equal(p.G.dt[0], 2) });
  test('Signature Move: 1 Fame for each 3 specials', () => { for (const [s, n] of [['xxhhee', 0], ['xxxhee', 1], ['xxxxxe', 1], ['xxxxxx', 2]]) { const p = g('Signature Move'); p.resolve(s); A.equal(p.G.pos.g, n, s) } });
  test('Spiked Tail: 1 damage per space of Destruction', () => { const p = g('Spiked Tail'); p.resolve('ddddhh'); A.equal(p.G.hp[1], 11); p.buy('Seismic Test'); A.equal(p.G.hp[1], 9); p.buy('Photoshoot'); A.equal(p.G.hp[1], 9) });
  test('Superconductor: discard to copy the energy from the dice', () => {
    const mk = () => { const p = game({ keep: [[], ['Superconductor']] }); p.run('NET={send(){},close(){}}'); p.resolve('eeehhs'); return p }; let p = mk(); A.ok(p.G.scP); p.act('end'); A.equal(p.G.cur, 0, 'the active player waits for the answer'); p.run('ME=1'); p.act('scpUse', true); eq(p.G.en, [3, 3]); eq(p.G.keep[1], []);
    p = mk(); p.run('ME=1'); p.act('scpUse', false); eq(p.G.en, [3, 0]); eq(p.G.keep[1], ['Superconductor']);
    p = game({ keep: [[], ['Superconductor']], ph: 'buy' }); p.end(); A.ok(!p.G.scP, 'not for other energy');
  });
  test('Superconductor also copies Buzz energy that Gigazaur pulls with his power', () => { const p = game({ t: [GIGA, KITTY], keep: [[], ['Superconductor']], tokens: [['bot', 'g', 1]] }); p.resolve('xxhhsd'); p.act('tdlPick', 'g'); A.equal(p.G.en[0], 1); A.equal(p.G.en[1], 1, 'the computer rival takes it') });
  test('Thunder Stomp: rival rolls 1 less after Destruction in the Resolve phase', () => {
    const next = p => { p.end(); p.run('doRoll()'); const n = p.G.dice.length; p.end(); p.end(); p.run('doRoll()'); return [n, p.G.dice.length] };
    let p = g('Thunder Stomp'); p.resolve('dddhhe'); eq(next(p), [5, 6]); p = g('Thunder Stomp'); p.resolve('ddhhee'); eq(next(p), [6, 6]); p = g('Thunder Stomp'); p.G.ph = 'buy'; p.buy('Seismic Test'); eq(next(p), [6, 6], 'not for cards');
    p = g('Thunder Stomp', { t: [GIGA, KITTY] }); p.resolve('xxhhee'); p.act('tdlPick', 'h'); eq(next(p), [5, 6]); p = g(['Thunder Stomp', 'Antimatter Pellets']); p.resolve('hhhhhe'); eq(next(p), [5, 6]);
    p = game({ t: [KITTY, GIGA], keep: [[], ['Thunder Stomp']], h: -1, dice: 'xxhhee', cur: 1 }); p.run('resolve()'); A.equal(p.G.pos.h, -2); p.end(); p.run('doRoll()'); A.equal(p.G.dice.length, 5, 'computer Gigazaur');
  });
  test('Titanic Batteries: leave out 2 dice for a dice token, also after the last roll', () => {
    const p = g('Titanic Batteries', { dice: 'sshhee' }); p.act('tbStart'); p.act('tog', 0); p.act('tog', 1); p.act('tbSkip'); eq([p.G.hp[1], p.G.dt[0], p.G.en[0]], [13, 1, 2]); A.equal(p.G.ph, 'buy');
    const q = g('Titanic Batteries', { dice: 'sshhee' }); q.act('tbStart'); q.act('tog', 0); q.act('tbSkip'); A.equal(q.G.dt[0], 0); q.act('tbCancel'); q.act('resolve'); A.equal(q.G.hp[1], 11); const r = g('Titanic Batteries', { dice: 'sshhee', dt: [2, 0] }); r.act('tbStart'); A.ok(!r.G.tbPick, 'no room for a token');
  });
  test('Titanic Batteries: the dice are not resolved but stay in the Roll; no rolling afterwards', () => {
    const p = g(['Titanic Batteries', 'Antimatter Pellets'], { dice: 'hhhhhe' }); p.act('tbStart'); p.act('tog', 0); p.act('tog', 1); p.act('tbSkip'); A.equal(p.G.hp[1], 9);
    const q = g('Titanic Batteries', { t: [ALIEN, KITTY], dice: 'sshhxx', rolls: 1 }); q.act('tbStart'); q.act('tog', 0); q.act('tog', 1); q.act('tbSkip'); A.equal(q.G.ph, 'pick'); q.act('back'); A.equal(q.G.ph, 'pick'); q.act('spkPick', 2); A.equal(q.G.ph, 'buy'); A.equal(q.G.hp[1], 13);
  });
  test('Trendsetter: first damage ignored while Fame is on a Buzz token', () => { const p = g('Trendsetter', { tokens: [['cat', 'g', 2]], g: 2 }); p.run('hurt(0,1,0)'); A.equal(p.G.hp[0], 12, 'own turn'); p.end(); p.run('hurt(0,3,0)'); A.equal(p.G.hp[0], 10); p.run('hurt(0,1,0)'); A.equal(p.G.hp[0], 9); const q = g('Trendsetter'); q.end(); q.run('hurt(0,3,0)'); A.equal(q.G.hp[0], 10) });
  test('Unchained: bonuses as damage, or as printed if you prefer', () => { const o = { tokens: [['croc', 'g', 1]], hp: [5, 13] }; const p = g('Unchained', o); p.run("pull(0,'g',3)"); eq([p.G.hp, p.G.en[0]], [[5, 10], 0]); const q = g('Unchained', o); q.act('unc', 0); q.run("pull(0,'g',3)"); eq([q.G.hp, q.G.en[0]], [[6, 12], 1]) });
  test('Unstable DNA: swap with a rival Keep card after 3 damage', () => {
    const p = g('Unstable DNA', { rival: ['Extra Head', 'Scrappy'] }); p.run('hurt(0,2,0)'); p.act('swp', 0, 0); eq(p.G.keep[0], ['Unstable DNA']); p.end(); p.run('hurt(0,3,0)'); p.end(); A.equal(p.G.cur, 0); p.act('swp', 0, 1); eq(p.G.keep, [['Scrappy'], ['Extra Head', 'Unstable DNA']]);
    const q = g('Unstable DNA', { rival: ['Extra Head'] }); q.end(); q.run('hurt(0,2,0)'); q.end(); q.act('swp', 0, 0); eq(q.G.keep[0], ['Unstable DNA']);
  });
  test('Unstoppable: stay at 1, no more damage this turn, then gone', () => { const p = g('Unstoppable', { hp: [3, 13] }); p.end(); p.run('hurt(0,9,0)'); A.equal(p.G.hp[0], 1); eq(p.G.keep[0], []); p.run('hurt(0,9,0)'); A.equal(p.G.hp[0], 1); A.equal(p.G.over, null); p.end(); p.run('hurt(0,1,0)'); A.equal(p.G.over, 1) });
  test('Utter Destruction: all six symbols', () => { const p = g('Utter Destruction'); p.resolve('shefdx'); eq([p.G.pos, p.G.hp[1]], [{ g: 2, h: 2 }, 10]); const q = g(['Utter Destruction', 'Acid Attack']); q.resolve('hhefdx'); A.equal(q.G.pos.g, 2, 'added symbols count'); const r = g('Utter Destruction'); r.resolve('sshefd'); A.equal(r.G.pos.g, 0) });
});

describe('Discard cards', () => {
  const b = (n, o = {}) => { const p = game({ hp: [6, 13], ...o }); const e = p.buy(n, { m: 'g', s: -7 }) - p.run(`C[${p.id(n)}][1]`) + 1; return { p, G: p.G, e: p.G.en[0] - e } };
  const t = (n, f) => test(n, () => { const x = b(n); f(x); A.ok(!x.G.keep[0].includes(n), 'discarded') });
  t('Cannonball!', x => eq([x.G.pos.g, x.G.hp[1], x.e], [1, 12, 4]));
  t('Energize', x => eq([x.e, x.G.dt[0]], [8, 2]));
  t("Hors D'Oeuvres", x => eq([x.G.hp, x.G.pos.h], [[3, 13], 2]));
  t('Jets Scrambled', x => eq(x.G.hp, [1, 8]));
  t('Kaijutsu', x => eq([x.G.pos.h, x.G.hp[1]], [1, 11]));
  t('Moment of Respite', x => eq([x.G.hp[0], x.G.dt[0]], [8, 1]));
  t('Monster Coaster', x => A.equal(x.G.pos.h, 3));
  t('Monumental', x => eq(x.G.pos, { g: 1, h: 1 }));
  t('Photoshoot', x => A.equal(x.G.pos.g, 1));
  t('Sack the Stadium', x => eq(x.G.pos, { g: 2, h: 2 }));
  t('Seismic Test', x => A.equal(x.G.pos.h, 2));
  t('Snack Time', x => A.equal(x.G.hp[0], 9));
  t('Thermonuclear Cooking', x => eq([x.G.pos.h, x.G.hp[0], x.e], [1, 8, 2]));
  t('Too Cute', x => A.equal(x.G.hp[1], 11));
  test('Frenzy: one more turn for you', () => { const p = game(); p.buy('Frenzy'); p.end(); A.equal(p.G.cur, 0); A.equal(p.G.ph, 'roll'); p.end(); A.equal(p.G.cur, 1, 'only one') });
  test('Operation Media: 1 Fame per resolved smash', () => { const p = game(); p.resolve('ssshee'); p.buy('Operation Media', { m: 'h', s: 4 }); A.equal(p.G.pos.g, 3); const q = game({ keep: [['Titanic Batteries'], []], dice: 'ssshee' }); q.act('tbStart'); q.act('tog', 0); q.act('tog', 1); q.act('tbSkip'); q.buy('Operation Media', { m: 'h', s: 4 }); A.equal(q.G.pos.g, 1, 'left out dice were not resolved') });
  test("The Party's Over!: 4 damage to whoever has a marker in their zone", () => { let { G } = b("The Party's Over!", { g: 4, h: -4, hp: [9, 13] }); eq(G.hp, [5, 9]); ({ G } = b("The Party's Over!", { g: 6, h: 2 })); eq(G.hp, [6, 13]) });
  test('Tesla Impulse: you choose the Keep card, +2 energy', () => { const p = game({ keep: [[], ['Extra Head', 'Scrappy']] }); p.buy('Tesla Impulse', { m: 'h', s: 4 }); A.equal(p.G.en[0], 17); p.act('end'); A.equal(p.G.cur, 0, 'choose first'); p.act('tsl', 1); eq(p.G.keep[1], ['Extra Head']); p.act('tsl', 0); eq(p.G.keep[1], ['Extra Head'], 'only one') });
  test('Dominate: 1 die less per Keep card, next turn only; cards may be discarded first', () => {
    const p = game({ keep: [[], ['Scrappy', 'Camouflage', 'Regeneration']] }); p.buy('Dominate', { m: 'h', s: 4 }); p.end(); p.run('ME=1'); p.act('domDiscard', 0); eq(p.G.keep[1], ['Camouflage', 'Regeneration']); p.run('doRoll()'); A.equal(p.G.dice.length, 4); p.end(); p.run('ME=0'); p.end(); p.run('doRoll()'); A.equal(p.G.dice.length, 6);
    const q = game({ keep: [[], ['Scrappy', 'Camouflage', 'Regeneration', 'Unchained', 'Superconductor', 'Trendsetter']] }); q.buy('Dominate', { m: 'h', s: 4 }); q.end(); q.run('doRoll()'); A.equal(q.G.dice.length, 0, '6 cards: no dice');
  });
});

describe('computer player', () => {
  const shop = (card, o = {}) => { const p = game({ keep: o.keep || [[], []], hp: o.hp, g: o.g, en: [0, 8] }); p.run("G.cur=1;G.ph='buy';Math.random=()=>0"); p.G.mkt = [card, 'Energize', 'Energize'].map(p.id); p.run('shop()'); return p.G.en[1] < 8 };
  test('does not buy a card that finishes it off or does nothing', () => { A.ok(!shop('Jets Scrambled', { hp: [5, 5] })); A.ok(shop('Jets Scrambled', { hp: [5, 9] })); A.ok(!shop("Hors D'Oeuvres", { hp: [9, 3] })); A.ok(!shop('Tesla Impulse')); A.ok(shop('Tesla Impulse', { keep: [['Scrappy'], []] })); A.ok(!shop("The Party's Over!", { g: -4 })); A.ok(shop("The Party's Over!", { g: 4 })) });
});
