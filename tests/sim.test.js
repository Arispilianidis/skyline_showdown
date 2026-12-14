// Plays many complete games and checks after every action that the state is still a legal one.
// SIM=2000 node --test tests/sim.test.js plays more games than the default.
const { test } = require('node:test'), A = require('node:assert/strict');
const { page, game } = require('./harness.js');
const N = +process.env.SIM || 150, M = Math.ceil(N / 3);

// Small seeded random, separate from the game's own, so a failing game can be repeated.
const rng = s => n => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 13), 3266489917) >>> 0; return ((t ^ (t >>> 16)) >>> 0) % n };

// Every action the player `me` may take now, the same ones the page offers as buttons.
function moves(p, me) {
  const G = p.G, o = 1 - me, m = [], has = n => G.keep[me].includes(n);
  if (G.over != null) return m;
  if (G.scP) return G.scP.o === me ? [['scpUse', true], ['scpUse', false]] : [];
  if (G.cur !== me) return m;
  if (G.place) {
    const pl = G.place; for (const q of p.run('spots(G.place)')) m.push(['put', q.m, q.s, false], ['put', q.m, q.s, true]);
    if (pl.u && pl.card) m.push(['skipTok']); return m;
  }
  if (G.tsl) return G.keep[o].map((_, i) => ['tsl', i]);
  if (G.ph === 'hib') return [['hibDiscard', me], ['hibSleep', me]];
  if (G.ph === 'tdl') return [['tdlPick', 'g'], ['tdlPick', 'h']];
  if (G.ph === 'pick') { if (!G.tbU) m.push(['back']); return m.concat(G.spk.mode < 0 ? G.spk.modes.map((_, i) => ['spkMode', i]) : [0, 1, 2, 3, 4, 5].map(f => ['spkPick', f])) }
  if (p.run('dnaOffer(G.cur)') && (G.ph === 'buy' || !G.rolls)) G.keep[o].forEach((_, i) => m.push(['swp', me, i]));
  if (G.labA && !G.rolls || G.ph === 'buy') for (const i of [0, 1, 2]) { if (p.run(`canBuy(${i})`)) m.push(['buy', i], ['buy', i], ['buy', i]); if (has('Alien Metabolism') && !G.amU[me]) m.push(['amkt', i]) }
  if (has('Unchained') && G.bz.length) m.push(['unc', me]);
  if (G.ph === 'roll') {
    if (G.tbPick) { G.dice.forEach((_, i) => m.push(['tog', i])); if (G.hold.filter(x => x).length === 2) m.push(['tbSkip'], ['tbSkip'], ['tbSkip']); m.push(['tbCancel']); return m }
    if (!G.rolls) { m.push(['roll'], ['roll']); if (p.run('canSdt(G.cur)')) m.push(['sdt']); if (G.dom && G.dom[me]) G.keep[me].forEach((_, i) => m.push(['domDiscard', i])) }
    else {
      G.dice.forEach((_, i) => { if (p.run(`canTog(${i})`)) m.push(['tog', i]) }); if (G.rolls < p.run('maxR(G.cur)') && !G.hold.every(x => x)) m.push(['roll'], ['roll'], ['roll']);
      m.push(['resolve'], ['resolve']); if (has('Rebooting')) m.push(['reb', me]); if (has('In the Shadows') && G.dice.some((d, i) => d === 3 && !G.hold[i])) m.push(['shRoll', me]); if (has('Titanic Batteries') && !G.tbU && G.dt[me] < 2 && G.dice.length > 1) m.push(['tbStart'], ['tbStart']);
    }
  }
  if (G.ph === 'buy') {
    m.push(['end'], ['end']); if (G.en[me] >= 2) m.push(['refresh']);
    if (has('In Shape') && G.dmgT[me] - 3 > G.inU[me] && G.en[me] > 0) m.push(['inPay'], ['inPay']);
    if (G.kn) {
      if (G.kmv) for (const t of ['g', 'h']) for (let i = -G.W[t][1]; i <= G.W[t][0]; i++) { const c = p.run(`cellAt('${t}',${i})`); if (c.t && c.t.id === 'k' + me && G.pos[t] !== i) m.push(['kpick', t, i], ['kpick', t, i]) }
      if (p.run(`kc(${me})`) < 2) m.push(['kingPlace'], ['kingPlace']); if (p.run(`kc(${me})`)) m.push(['kingMove'])
    }
  }
  return m;
}

// Things that must be true in every position of every game.
function legal(p, why) {
  // The same list twice inside the state would change together here, but not after a reload or in the other window.
  const lists = new Set(), walk = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') { A.ok(!lists.has(v), 'shared list in the state after ' + why); lists.add(v); walk(v) } }; walk({ ...p.G, log: 0 });
  const G = p.G, f = (c, m) => A.ok(c, m + ' after ' + why), names = p.run('C').map(c => c[0]), int = Number.isInteger;
  for (const s of [0, 1]) {
    f(int(G.hp[s]) && G.hp[s] >= 0 && G.hp[s] <= G.mx[s], `life ${G.hp}`); f(int(G.en[s]) && G.en[s] >= 0, `energy ${G.en}`); f(int(G.dt[s]) && G.dt[s] >= 0 && G.dt[s] <= 2, `dice tokens ${G.dt}`);
    f(G.keep[s].every(n => p.run('C').find(c => c[0] === n)?.[2] === 1), 'only Keep cards are kept ' + G.keep[s]);
  }
  const cards = [...G.keep[0], ...G.keep[1], ...G.mkt.map(i => names[i]), ...G.deck.map(i => names[i])]; if (G.place?.card) cards.push(G.place.card);
  f(G.mkt.length === 3 && cards.every(x => x), 'market ' + G.mkt); f(new Set(cards).size === cards.length, 'every card exists once: ' + cards.filter((c, i) => cards.indexOf(c) !== i));
  f(G.dice.length <= 8 && G.dice.length === G.hold.length && G.dice.every(d => d >= 0 && d < 6), 'dice ' + G.dice); f(G.rolls <= 4, 'rolls');
  f(['roll', 'pick', 'tdl', 'buy', 'hib'].includes(G.ph), 'phase ' + G.ph);
  const kinds = G.bz.map(t => t.id); f(new Set(kinds.filter(k => k[0] !== 'k')).size === kinds.filter(k => k[0] !== 'k').length, 'each Buzz token once ' + kinds);
  for (const k of [0, 1]) f(kinds.filter(x => x === 'k' + k).length <= 2 && (G.t[k] === 3 || !kinds.includes('k' + k)), 'King tokens');
  for (const m of ['g', 'h']) {
    const L = p.run(`cells('${m}')`), seen = new Set(); f(G.W[m][0] + G.W[m][1] + 1 === L.length, 'track length'); f(G.pos[m] <= G.W[m][0] && G.pos[m] >= -G.W[m][1], 'marker on the track'); f(L[0].slot === -7 && L[L.length - 1].slot === 7, 'both Victory spaces exist');
    for (const t of G.bz.filter(t => t.m === m)) for (let s = t.s; s < t.s + p.run('BT')[t.id][0]; s++) { f(!seen.has(s) && s >= -7 && s <= 7, 'tokens overlap'); seen.add(s) }
  }
  const won = [0, 1].map(s => p.run(`posWin(${s})`) || G.hp[1 - s] <= 0);
  if (G.over == null) f(!won[0] && !won[1], 'the game should have ended'); else f(won[G.over], `seat ${G.over} won without a reason`);
  f(!/undefined|NaN|\[object|null/.test(G.log.slice(0, 6).join(' ')), 'log: ' + G.log.slice(0, 6)); f(!/You (goes|skips|takes|gains)\b/.test(G.log[0] || ''), 'grammar: ' + G.log[0]);
}

// Building the page text is most of the work, so only some games do it.
const quick = (p, g) => { if (g % 6) p.run('draw_=()=>{}') };

// Picks at random, but buys and uses cards often enough that they all come up.
function play(p, pick, seats, hook) {
  let n = 0; const used = {};
  while (p.G.over == null && n++ < 4000) {
    const me = seats(p), l = moves(p, me); A.ok(l.length, `stuck: phase ${p.G.ph}, player ${me}, ${JSON.stringify({ place: p.G.place, tsl: p.G.tsl, scP: p.G.scP, kn: p.G.kn })}`);
    const a = l[pick(l.length)]; used[a[0]] = 1 + (used[a[0]] || 0); hook(a, me);
  }
  A.ok(p.G.over != null, 'the game never ends'); return { n, used };
}

// Both seats are played through the same functions the buttons call, as in an online game.
test(`${N} random games between two people: every position is legal`, () => {
  const used = {}, bought = new Set(), wins = [0, 0], how = {};
  for (let g = 0; g < N; g++) {
    const p = page(), pick = rng(g + 1); p.run(`autoRoll=()=>{};NET={send(){},close(){}};RS=${g * 7919 + 1};startWith(${g % 6},${(g % 6 + 1 + pick(5)) % 6})`);
    quick(p, g); if (g % 3 === 0) p.G.en = [25, 25]; // rich games reach more cards and reshuffle the deck
    const r = play(p, pick, p => p.G.scP ? p.G.scP.o : p.G.cur, (a, me) => {
      p.run(`ME=LOC=${me}`); const b = p.G; p.act(...a); if (a[0] === 'buy') bought.add(b.log.find(l => l.includes(' bought ')).match(/bought (.*) \(/)[1]);
      legal(p, `${JSON.stringify(a)} in game ${g}`); A.ok(!/undefined|NaN/.test(p.html.replace(/data:[^"]+/g, '')), 'page text after ' + a);
    });
    for (const k in r.used) used[k] = (used[k] || 0) + r.used[k]; wins[p.G.over]++;
    const G = p.G, w = G.over ? -1 : 1, k = G.hp[1 - G.over] <= 0 ? 'life' : G.pos.g * w >= G.W.g[G.over] ? 'fame' : G.pos.h * w >= G.W.h[G.over] ? 'destruction' : 'spotlight'; how[k] = (how[k] || 0) + 1;
  }
  console.log('wins', wins, how, 'cards bought', bought.size, 'actions', JSON.stringify(used));
  if (N >= 150) { A.equal(bought.size, 50, 'every card was bought at least once'); const all = page().run('ACTS').filter(a => !used[a]); A.deepEqual([...all], [], 'every action was used'); A.equal(Object.keys(how).length, 4, 'all four ways to win') }
});

test(`${M} games against the computer: it always finishes its turn`, () => {
  const wins = [0, 0];
  for (let g = 0; g < M; g++) {
    const p = page(), pick = rng(g + 5000); p.run(`Math.random=(()=>{let s=${g + 1};return()=>(s=(s*16807)%2147483647)/2147483647})();autoRoll=()=>{};start(${g % 6})`); quick(p, g); let n = 0;
    while (p.G.over == null && n++ < 5000) {
      const l = moves(p, 0); if (l.length) { const a = l[pick(l.length)]; p.act(...a); legal(p, a + ' in game ' + g) } else { A.ok(p.step(), `the computer stopped in game ${g}: phase ${p.G.ph}, ${JSON.stringify([p.G.scP, p.G.place, p.G.tsl])}`); legal(p, 'a computer step in game ' + g) }
    }
    A.ok(p.G.over != null, 'no end'); wins[p.G.over]++;
  }
  console.log('random player vs computer', wins); A.ok(wins[1] > wins[0], 'the computer beats random play');
});

test('actions that are not allowed change nothing', () => {
  for (let g = 0; g < Math.ceil(N / 8); g++) {
    const p = page(), pick = rng(g + 900); p.run(`autoRoll=()=>{};NET={send(){},close(){}};RS=${g * 31 + 5};startWith(${g % 6},${(g + 2) % 6});G.en=[12,12]`); quick(p, g);
    const any = [...p.run('ACTS')], snap = () => p.run('hashG()');
    play(p, pick, p => p.G.scP ? p.G.scP.o : p.G.cur, (a, me) => {
      p.run(`ME=LOC=${me}`); const ok = new Set(moves(p, me).map(x => x[0]));
      for (let k = 0; k < 4; k++) { const n = any[pick(any.length)]; if (ok.has(n) || n === 'kingMove' || n === 'unc') continue; const b = snap(), args = n === 'put' || n === 'kpick' ? ['g', pick(15) - 7] : n === 'tdlPick' ? ['g'] : ['shRoll', 'reb', 'hibDiscard', 'hibSleep'].includes(n) ? [me] : n === 'swp' ? [me, pick(3)] : [pick(3)]; if (n === 'resolve' || n === 'end' || n === 'refresh') args.length = 0; p.act(n, ...args); A.equal(snap(), b, `${n}(${args}) should do nothing in phase ${p.G.ph} of game ${g}`) }
      p.act(...a); legal(p, a);
    });
  }
});

// Two windows joined by a fake connection that delivers every message as a copy, late and in order.
function pair(seed, t0, t1) {
  const A_ = page(), B = page(), q = [[], []], w = [A_, B], say = [];
  w.forEach((p, i) => { p.c.__send = m => { say.push(m.t); q[1 - i].push(JSON.stringify(m)) }; p.run(`autoRoll=()=>{};LB={host:${!i},code:'TEST',loc:${i},p:[${t0},${t1}],started:true};NET={send:__send,close(){}};NETCONN={};startNet(${seed},${t0},${t1},${i})`) });
  const pump = () => { while (q[0].length || q[1].length) w.forEach((p, i) => { if (q[i].length) { p.c.__m = JSON.parse(q[i].shift()); p.run('onRemote(__m)') } }) };
  return { w, q, pump, say };
}
test('online: both windows stay equal through whole games, with reloads in between', () => {
  for (let g = 0; g < Math.ceil(N / 5); g++) {
    const o = pair(g * 101 + 3, g % 6, (g + 1 + g % 5) % 6), pick = rng(g + 70), [a, b] = o.w; let n = 0; quick(a, g); quick(b, g);
    while (a.G.over == null && n++ < 4000) {
      const me = a.G.scP ? a.G.scP.o : a.G.cur, l = moves(o.w[me], me), x = l[pick(l.length)];
      if (a.G.scP) { const h = a.run('hashG()'); o.w[1 - me].act('end'); o.pump(); A.equal(a.run('hashG()'), h, 'the other player has to wait') }
      o.w[me].act(...x); o.pump(); A.equal(b.run('hashG()'), a.run('hashG()'), `${JSON.stringify(x)} in game ${g}`);
      if (a.G.over == null && pick(60) === 0) { // a reload: the saved copy replaces the state
        const r = o.w[pick(2)], m = JSON.parse(r.c.localStorage.getItem('ss_match')); A.equal(m.seq, r.run('SEQ')); r.c.__m = m; r.run('G=__m.g;RS=__m.rs;SEQ=__m.seq'); A.equal(a.run('hashG()'), b.run('hashG()'), 'after a reload');
      }
    }
    A.ok(a.G.over != null); A.ok(!o.say.includes('sync'), 'no repair was needed'); A.equal(a.c.localStorage.getItem('ss_match'), null, 'a finished match is not offered again');
  }
});
test('online: a difference between the windows repairs itself from the host', () => {
  for (const broken of [0, 1]) { const o = pair(77, 0, 1), [a, b] = o.w; o.w[broken].G.en[0] += 5; const cur = a.G.cur; o.w[cur].act('roll'); o.pump(); A.equal(a.run('hashG()'), b.run('hashG()')); A.equal(b.run('LOC'), 1); A.equal(a.run('DISC'), null); o.w[cur].act('resolve'); o.pump(); A.equal(a.run('hashG()'), b.run('hashG()')) }
});

// A second, separate calculation of what a Roll does, compared with the game for random rolls and card combinations.
test('random rolls give the result a separate calculation expects', () => {
  const pick = rng(4242), CARDS = ['Acid Attack', 'Adrenaline Augment', 'Antimatter Pellets', 'Signature Move', 'Utter Destruction', 'Natural Selection', 'Gentle Giant', 'Spiked Tail', 'Eye of the Storm', 'Regeneration', 'Giant Brain', 'Thunder Stomp'];
  for (let i = 0; i < N * 20; i++) {
    const t = [1, 2, 3, 4][pick(4)], keep = CARDS.filter(() => pick(4) === 0), has = n => keep.includes(n), n = 6 + pick(3), dice = Array.from({ length: n }, () => [pick(6), 5, pick(2) + 3, 0][pick(6)] ?? pick(6)), start = { g: pick(5) - 4, h: pick(5) - 4 }, rolls = 1 + pick(3);
    const p = quickGame(t, keep, dice, start, rolls), G = p.G; p.run('resolve()');
    const c = [0, 1, 2, 3, 4, 5].map(f => dice.filter(d => d === f).length), zone = x => Math.abs(x) >= 3 && Math.abs(x) <= 5; let hp = 60, riv = 60, en = 0; const pos = { ...start };
    if (has('Eye of the Storm')) en += 3 + has('Giant Brain') - rolls;
    if (has('Acid Attack')) c[0]++; if (has('Adrenaline Augment')) c[0] += zone(start.g) + zone(start.h);
    let destr = 0; if (c.some(x => x >= 5) && has('Antimatter Pellets')) { riv -= 4; destr += 2 } if (has('Signature Move')) pos.g += Math.floor(c[5] / 3);
    if (has('Utter Destruction') && Math.min(...c) > 0) { destr += 2; pos.g += 2; riv -= 2 } if (has('Natural Selection') && Math.max(...c) >= 4) hp -= 10;
    riv -= t === 2 && c[5] ? c[0] * c[5] : c[0]; if (c[1]) hp += c[1] + has('Regeneration'); en += c[2]; pos.g += Math.max(0, c[3] - 2); destr += Math.max(0, c[4] - 2);
    if (t === 1) en += [0, 0, 2, 4, 4, 6, 8, 8, 10][c[5]]; if (has('Gentle Giant') && !c[0]) pos.g++; pos.h += destr; if (has('Spiked Tail')) riv -= destr;
    if (G.over != null || pos.g >= 7 || pos.h >= 7) continue;
    A.deepEqual([G.hp[0], G.hp[1], G.en[0], G.pos.g, G.pos.h, G.dt[0], G.kn, !!(G.ts && G.ts[1])], [hp, riv, en, pos.g, pos.h, t === 4 ? Math.min(2, c[5]) : 0, t === 3 ? c[5] >> 1 : 0, has('Thunder Stomp') && destr > 0], JSON.stringify({ t, keep, dice, start, rolls }));
  }
});
let Q; function quickGame(t, keep, dice, pos, rolls) { // one window, reset for every roll
  if (!Q) { Q = game(); Q.run('draw_=()=>{}') } Q.run(`startWith(${t},0);G.cur=0;G.first=false;G.hp=[60,60];G.mx=[99,99];G.en=[0,0];beginTurn()`);
  Object.assign(Q.G, { keep: [keep, []], dice, hold: dice.map(() => false), rolls }); Object.assign(Q.G.pos, pos); return Q;
}
